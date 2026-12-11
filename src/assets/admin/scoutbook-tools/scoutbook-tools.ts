import { component, css, html } from 'fudgel';
import type { BridgeStatus, Claims } from './bridge-client';
import { debugMode } from './debug';
import { api, bridge } from './scoutbook-api';
import { counselorRegistrations, today } from './merit-badge-signoff/setup-data';

interface Tool {
    id: string;
    name: string;
    about: string;
    /** Only for Merit Badge Counselors; hidden from anyone Scoutbook says isn't one. */
    counselor: boolean;
}

/**
 * checking: reading the person's registrations.
 * counselor: they have a Merit Badge Counselor registration.
 * not: Scoutbook lists none, so the counselor tools are hidden.
 * unknown: the registrations couldn't be read, so every tool shows.
 */
type Access = 'checking' | 'counselor' | 'not' | 'unknown';

const TOOLS: Tool[] = [
    {
        id: 'merit-badge-signoff',
        name: 'Merit Badge Class',
        about: 'For counselors: link a class of Scouts to you and sign off the requirements each one finished, all at once.',
        counselor: true,
    },
    {
        id: 'scout-progress',
        name: 'Single Merit Badge',
        about: "For counselors: see where one Scout stands on a merit badge, who signed off each requirement, and why Scoutbook may not count it as earned.",
        counselor: true,
    },
    {
        id: 'scout-badges',
        name: 'Merit Badges by Scout',
        about: 'For counselors: every Scout linked to you and their merit badges. Open a badge to see its requirements, or link a Scout to more of the badges you counsel.',
        counselor: true,
    },
    {
        id: 'unlink-scouts',
        name: 'Unlink Scouts',
        about: 'For counselors: unlink many Scouts at once. Narrow the list by merit badge or name, select the Scouts, and unlink them.',
        counselor: true,
    },
];

component(
    'scoutbook-tools',
    {
        style: css`
            .tabs {
                display: flex;
                flex-wrap: wrap;
                gap: 0.4em;
                margin-top: 1.5em;
                border-bottom: 2px solid var(--palette-dark);
            }

            .tabs button {
                padding: 0.4em 1em;
                border: 1px solid var(--palette-dark);
                border-bottom: none;
                border-radius: 0.5em 0.5em 0 0;
                background: var(--palette-very-light);
                font-size: 1em;
                cursor: pointer;
            }

            .tabs button.selected {
                background: var(--palette-dark);
                color: var(--palette-white);
            }

            .demo {
                padding: 0.6em 0.9em;
                border-left: 4px solid var(--palette-attention);
                background: var(--palette-soft-background);
            }

            .shapes {
                margin-top: 2em;
            }

            .shapes pre {
                max-height: 30em;
                overflow: auto;
                padding: 0.6em;
                background: var(--palette-soft-background);
                font-size: 0.85em;
            }
        `,
        template: html`
            <h1>Scoutbook Tools</h1>

            <p>
                Helpers that do bulk work in Scoutbook Plus for you. Your
                Scoutbook password never comes to this site: you sign in on the
                official Scoutbook site, and a bookmark there passes this page's
                requests through your own signed-in tab.
            </p>

            <p class="demo" *if="demo">
                <strong>Demo mode.</strong> The counselor and Scouts are made up,
                and nothing is sent to Scoutbook.
                <a href="./">Leave the demo</a>
            </p>
            <sbt-connect
                *if="!demo"
                @status="onStatus($event.detail)"
            ></sbt-connect>

            <p *if="claims && access === 'checking'">
                Checking your Scoutbook registrations…
            </p>
            <p class="status bad" *if="claims && access === 'not'">
                These tools are for merit badge counselors, and Scoutbook lists no
                Merit Badge Counselor registration for you, so they're hidden. If
                you are a counselor, check your registration with your council.
            </p>
            <div *if="claims && access !== 'checking' && tabs.length">
                <nav class="tabs">
                    <button
                        *for="tool of tabs"
                        type="button"
                        class="{{ tool.cls }}"
                        @click="pick(tool.id)"
                    >
                        {{ tool.name }}
                    </button>
                </nav>
                <p>{{ about }}</p>
                <mbs-signoff
                    *if="toolId === 'merit-badge-signoff'"
                    .claims="claims"
                ></mbs-signoff>
                <sbt-scout-progress
                    *if="toolId === 'scout-progress'"
                    .claims="claims"
                ></sbt-scout-progress>
                <sbt-scout-badges
                    *if="toolId === 'scout-badges'"
                    .claims="claims"
                ></sbt-scout-badges>
                <sbt-unlink-scouts
                    *if="toolId === 'unlink-scouts'"
                    .claims="claims"
                ></sbt-unlink-scouts>
            </div>

            <details class="shapes" *if="debug && shapesText">
                <summary>Response shapes, for troubleshooting</summary>
                <p>
                    The field names and types of each Scoutbook answer this page
                    used, with no names, IDs or other values. If something looks
                    wrong, copy this and send it to whoever maintains this page.
                </p>
                <button type="button" @click="copyShapes()">{{ copyLabel }}</button>
                <pre>{{ shapesText }}</pre>
            </details>
        `,
    },
    class {
        about = '';
        claims: Claims | null = null;
        copyLabel = 'Copy';
        /** Shows the response shapes; see debug.ts. */
        debug = debugMode();
        access: Access = 'checking';
        demo = false;
        shapesText = '';
        tabs: (Tool & { cls: string })[] = [];
        toolId = '';
        private unsubscribe: (() => void) | null = null;

        /** A link or the address bar changed the #tool part. */
        private onHash = () => {
            if (location.hash.slice(1) !== this.toolId) {
                this.pick(location.hash.slice(1), false);
            }
        };

        onInit() {
            window.addEventListener('hashchange', this.onHash);
            this.pick(location.hash.slice(1), false);
            this.unsubscribe = api.onCall(() => this.updateShapes());

            if (new URLSearchParams(location.search).has('demo')) {
                this.startDemo();
            } else {
                bridge.start();
            }
        }

        onDestroy() {
            window.removeEventListener('hashchange', this.onHash);
            this.unsubscribe?.();
        }

        /**
         * Keeps the tools on screen when the connection drops, so work isn't
         * lost; they come back to life when the bookmark is clicked again.
         * A different person signing in replaces the claims.
         */
        onStatus(status: BridgeStatus) {
            const claims = status.claims;

            if (
                status.state === 'connected' &&
                status.signedIn &&
                claims &&
                (claims.mid !== this.claims?.mid || claims.uid !== this.claims?.uid)
            ) {
                this.claims = { ...claims };
                this.checkAccess();
            }
        }

        /**
         * Hides the counselor tools from someone Scoutbook lists no Merit
         * Badge Counselor registration for. The same registrations feed the
         * tools' first step, and the answer is cached, so this costs nothing.
         */
        private async checkAccess() {
            const claims = this.claims;

            this.access = 'checking';
            this.pick(this.toolId, false);

            if (!claims?.pgu) {
                this.access = 'unknown';
                this.pick(this.toolId, false);

                return;
            }

            const roles = await api.roleTypes(claims.pgu);

            if (claims !== this.claims) {
                return;
            }

            if (!roles.ok) {
                this.access = 'unknown';
            } else {
                this.access = counselorRegistrations(roles.body, today()).length
                    ? 'counselor'
                    : 'not';
            }

            this.pick(this.toolId, false);
        }

        private async startDemo() {
            const { DemoTransport, DEMO_CLAIMS } = await import(
                './demo/demo-transport'
            );

            this.demo = true;
            // ?demo=leader: someone with no Merit Badge Counselor registration
            api.useTransport(
                new DemoTransport({
                    counselor: new URLSearchParams(location.search).get('demo') !== 'leader',
                })
            );
            this.claims = DEMO_CLAIMS;
            this.checkAccess();
        }

        pick(id: string, updateUrl = true) {
            const shown = TOOLS.filter(
                item => !item.counselor || this.access !== 'not'
            );
            const tool = shown.find(item => item.id === id) || shown[0];

            this.toolId = tool?.id || '';
            this.about = tool?.about || '';
            this.tabs = shown.map(item => ({
                ...item,
                cls: item.id === this.toolId ? 'selected' : '',
            }));

            if (updateUrl && tool) {
                history.replaceState(null, '', `#${tool.id}`);
            }
        }

        async copyShapes() {
            try {
                await navigator.clipboard.writeText(this.shapesText);
                this.copyLabel = 'Copied';
            } catch (e) {
                this.copyLabel = 'Copy failed; select the text instead';
            }

            setTimeout(() => {
                this.copyLabel = 'Copy';
            }, 3000);
        }

        private updateShapes() {
            this.shapesText = [...api.calls.values()]
                .map(call => {
                    const result = call.status
                        ? `HTTP ${call.status}`
                        : `failed: ${call.error}`;

                    return `${call.method} ${call.template}\n${result}\n${call.shape}`;
                })
                .join('\n\n');
        }
    }
);
