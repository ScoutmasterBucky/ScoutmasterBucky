/**
 * Tool-page side of the bookmarklet bridge. See bucky-relay.js for the other
 * half, which runs inside a signed-in Scoutbook Plus tab.
 *
 * api.scouting.org only answers browser calls from advancements.scouting.org,
 * so this page sends each request to that tab with postMessage and waits for
 * the answer. The Scoutbook token stays in that tab.
 */
export const SCOUTBOOK_ORIGIN = 'https://advancements.scouting.org';
export const TOOL_WINDOW_NAME = 'bucky-tool';
export const SCOUTBOOK_WINDOW_NAME = 'bucky-scoutbook';

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface ApiResponse<T = any> {
    ok: boolean;
    status: number;
    body: T | null;
    error?: string;
}

export interface Transport {
    request<T = any>(
        method: Method,
        path: string,
        body?: unknown
    ): Promise<ApiResponse<T>>;
}

export interface Claims {
    uid?: number;
    mid?: string;
    pgu?: string;
    exp?: number;
}

/**
 * idle: never connected. waiting: Scoutbook was opened from here, waiting for
 * the bookmark. connected: the relay answered. lost: the relay stopped
 * answering; while the Scoutbook tab is still open this page keeps knocking,
 * and a relay still running there reconnects on its own.
 */
export type BridgeState = 'idle' | 'waiting' | 'connected' | 'lost';

export interface BridgeStatus {
    state: BridgeState;
    signedIn: boolean;
    claims: Claims | null;
}

interface Pending {
    resolve: (response: ApiResponse) => void;
    timer: ReturnType<typeof setTimeout>;
}

const HEARTBEAT_MS = 5000;

/**
 * How long a ping may go unanswered, counted from when it was sent. Not from
 * the last answer: Chrome slows the timers of a tab hidden for five minutes
 * to once a minute, so answers can be a minute apart while the relay is fine.
 */
const ANSWER_WITHIN_MS = 15000;

export class BridgeClient implements Transport {
    status: BridgeStatus = { state: 'idle', signedIn: false, claims: null };
    private relay: Window | null = null;
    private nextId = 1;
    private pending = new Map<number, Pending>();
    private listeners = new Set<(status: BridgeStatus) => void>();
    private heartbeat: number | null = null;
    /** The relay's tab, kept after a lost connection to try it again. */
    private lastRelay: Window | null = null;
    /** When the oldest unanswered ping went out; 0 when all were answered. */
    private waitingSince = 0;
    private started = false;

    constructor(
        private win: Window = window,
        private timeoutMs = 60000
    ) {}

    /** Start listening. Safe to call more than once. */
    start() {
        if (this.started) {
            return;
        }

        this.started = true;

        // Lets the bookmark find this tab by name when it wasn't opened from here.
        this.win.name = TOOL_WINDOW_NAME;
        this.win.addEventListener('message', this.onMessage);
        // Coming back to this tab: check now instead of at the next slow tick.
        this.win.document?.addEventListener?.('visibilitychange', () => {
            if (this.win.document.visibilityState === 'visible' && this.heartbeat) {
                this.tick();
            }
        });

        // Opened by the bookmark: tell the relay this page has loaded.
        if (this.win.opener) {
            this.postTo(this.win.opener, { type: 'ready' });
        }
    }

    onStatus(listener: (status: BridgeStatus) => void): () => void {
        this.listeners.add(listener);
        listener(this.status);

        return () => this.listeners.delete(listener);
    }

    /** Open (or reuse) the Scoutbook tab. Must run from a click. */
    openScoutbook(): boolean {
        const opened = this.win.open(
            SCOUTBOOK_ORIGIN + '/',
            SCOUTBOOK_WINDOW_NAME
        );

        if (opened && this.status.state !== 'connected') {
            this.setStatus({ state: 'waiting' });
        }

        return !!opened;
    }

    request<T = any>(
        method: Method,
        path: string,
        body?: unknown
    ): Promise<ApiResponse<T>> {
        const relay = this.relay;

        if (!relay || this.status.state !== 'connected') {
            return Promise.resolve({
                ok: false,
                status: 0,
                body: null,
                error: 'Not connected to Scoutbook',
            });
        }

        const id = this.nextId++;

        return new Promise(resolve => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                resolve({
                    ok: false,
                    status: 0,
                    body: null,
                    error: 'Scoutbook did not answer in time',
                });
            }, this.timeoutMs);

            this.pending.set(id, { resolve, timer });
            this.postTo(relay, { type: 'request', id, method, path, body });
        }).then(response => {
            const answer = response as ApiResponse<T>;

            if (answer.status === 401 && this.status.signedIn) {
                this.setStatus({ signedIn: false });
            }

            return answer;
        });
    }

    private onMessage = (event: MessageEvent) => {
        const data = event.data;

        if (event.origin !== SCOUTBOOK_ORIGIN || !data || data.bucky !== 1) {
            return;
        }

        if (data.type === 'hello') {
            this.relay = event.source as Window;
            this.lastRelay = this.relay;
            this.waitingSince = 0;
            this.setStatus({
                state: 'connected',
                signedIn: !!data.signedIn,
                claims: data.claims || null,
            });
            this.startHeartbeat();

            return;
        }

        if (event.source !== this.relay) {
            return;
        }

        this.waitingSince = 0;

        if (data.type === 'pong') {
            if (
                data.signedIn !== this.status.signedIn ||
                data.claims?.exp !== this.status.claims?.exp
            ) {
                this.setStatus({
                    signedIn: !!data.signedIn,
                    claims: data.claims || null,
                });
            }
        } else if (data.type === 'response') {
            const pending = this.pending.get(data.id);

            if (pending) {
                clearTimeout(pending.timer);
                this.pending.delete(data.id);
                pending.resolve({
                    ok: !!data.ok,
                    status: data.status,
                    body: data.body ?? null,
                    error: data.error,
                });
            }
        } else if (data.type === 'bye') {
            // Disconnected on purpose in the Scoutbook tab: don't knock again
            this.lose(false);
        }
    };

    private startHeartbeat() {
        if (this.heartbeat) {
            return;
        }

        this.heartbeat = this.win.setInterval(this.tick, HEARTBEAT_MS);
    }

    private stopHeartbeat() {
        if (this.heartbeat) {
            this.win.clearInterval(this.heartbeat);
            this.heartbeat = null;
        }
    }

    private tick = () => {
        if (this.status.state === 'connected') {
            this.checkRelay();
        } else {
            this.knock();
        }
    };

    private checkRelay() {
        const relay = this.relay;

        if (!relay || relay.closed) {
            this.lose();

            return;
        }

        const now = Date.now();

        if (this.waitingSince && now - this.waitingSince > ANSWER_WITHIN_MS) {
            // The Scoutbook tab reloaded, navigated away or is frozen.
            this.lose();

            return;
        }

        if (!this.waitingSince) {
            this.waitingSince = now;
        }

        this.postTo(relay, { type: 'ping' });
    }

    /**
     * Asks the Scoutbook tab to say hello again. A relay still running there
     * (the tab was only slow or frozen) answers and the connection is back.
     * After a reload there is no relay, and the bookmark has to be clicked.
     */
    private knock() {
        const relay = this.lastRelay;

        if (!relay || relay.closed) {
            this.lastRelay = null;
            this.stopHeartbeat();

            return;
        }

        this.postTo(relay, { type: 'ready' });
    }

    private lose(tryAgain = true) {
        this.relay = null;
        this.waitingSince = 0;

        for (const [id, pending] of this.pending) {
            clearTimeout(pending.timer);
            pending.resolve({
                ok: false,
                status: 0,
                body: null,
                error: 'Lost the connection to Scoutbook',
            });
            this.pending.delete(id);
        }

        this.setStatus({ state: 'lost' });

        if (tryAgain) {
            this.knock();
        } else {
            this.lastRelay = null;
            this.stopHeartbeat();
        }
    }

    private postTo(target: Window, message: object) {
        try {
            target.postMessage({ bucky: 1, ...message }, SCOUTBOOK_ORIGIN);
        } catch (e) {
            // The window is gone; the heartbeat notices.
        }
    }

    private setStatus(change: Partial<BridgeStatus>) {
        this.status = { ...this.status, ...change };

        for (const listener of this.listeners) {
            listener(this.status);
        }
    }
}
