import { component, css, html } from 'fudgel';
import type { BridgeStatus, Claims } from './bridge-client';
import { api, bridge } from './scoutbook-api';

interface Tool {
    id: string;
    name: string;
    about: string;
}

const TOOLS: Tool[] = [
    {
        id: 'merit-badge-signoff',
        name: 'Merit Badge Sign-Off',
        about: 'For counselors: link a class of Scouts to you and sign off the requirements each one finished, all at once.',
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

            <div *if="claims">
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
            </div>

            <details class="shapes" *if="shapesText">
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
        demo = false;
        shapesText = '';
        tabs: (Tool & { cls: string })[] = [];
        toolId = '';
        private unsubscribe: (() => void) | null = null;

        onInit() {
            const fromHash = location.hash.slice(1);

            this.pick(
                TOOLS.some(tool => tool.id === fromHash) ? fromHash : TOOLS[0].id,
                false
            );
            this.unsubscribe = api.onCall(() => this.updateShapes());

            if (new URLSearchParams(location.search).has('demo')) {
                this.startDemo();
            } else {
                bridge.start();
            }
        }

        onDestroy() {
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
            }
        }

        private async startDemo() {
            const { DemoTransport, DEMO_CLAIMS } = await import(
                './demo/demo-transport'
            );

            this.demo = true;
            api.useTransport(new DemoTransport());
            this.claims = DEMO_CLAIMS;
        }

        pick(id: string, updateUrl = true) {
            const tool = TOOLS.find(item => item.id === id) || TOOLS[0];

            this.toolId = tool.id;
            this.about = tool.about;
            this.tabs = TOOLS.map(item => ({
                ...item,
                cls: item.id === tool.id ? 'selected' : '',
            }));

            if (updateUrl) {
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
