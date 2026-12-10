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
 * the bookmark. connected: the relay answered. lost: the Scoutbook tab closed,
 * reloaded or was disconnected.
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
const LOST_AFTER_MS = 15000;

export class BridgeClient implements Transport {
    status: BridgeStatus = { state: 'idle', signedIn: false, claims: null };
    private relay: Window | null = null;
    private nextId = 1;
    private pending = new Map<number, Pending>();
    private listeners = new Set<(status: BridgeStatus) => void>();
    private heartbeat: ReturnType<typeof setInterval> | null = null;
    private lastHeard = 0;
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
            this.lastHeard = Date.now();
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

        this.lastHeard = Date.now();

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
            this.lose();
        }
    };

    private startHeartbeat() {
        if (this.heartbeat) {
            return;
        }

        this.heartbeat = setInterval(() => {
            const relay = this.relay;

            if (!relay || relay.closed) {
                this.lose();

                return;
            }

            if (Date.now() - this.lastHeard > LOST_AFTER_MS) {
                // The Scoutbook tab reloaded or navigated away; the relay is gone.
                this.lose();

                return;
            }

            this.postTo(relay, { type: 'ping' });
        }, HEARTBEAT_MS);
    }

    private lose() {
        if (this.heartbeat) {
            clearInterval(this.heartbeat);
            this.heartbeat = null;
        }

        this.relay = null;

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
