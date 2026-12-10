import { component, css, emit, html } from 'fudgel';
import relaySource from './bucky-relay.js?raw';
import { buildBookmarklet } from './bookmarklet';
import type { ApiResponse, BridgeStatus } from './bridge-client';
import { api, bridge, describeBody } from './scoutbook-api';

interface TestRow {
    name: string;
    status: string;
    result: string;
    ms: number;
    ok: boolean;
    cls: string;
}

component(
    'mbs-connect',
    {
        style: css`
            .bookmarklet {
                display: inline-block;
                margin: 0.3em 0.5em;
                padding: 0.4em 0.9em;
                border-radius: 1em;
                background: var(--palette-dark);
                color: var(--palette-white);
                font-weight: bold;
                text-decoration: none;
                cursor: grab;
            }

            .steps li {
                margin-bottom: 0.8em;
            }

            .hint {
                margin: 0.3em 0;
                color: var(--palette-severe);
            }

            .status {
                padding: 0.6em 0.9em;
                border-left: 4px solid var(--palette-dark);
                background: var(--palette-soft-background);
            }

            .status.good {
                border-left-color: green;
            }

            .status.bad {
                border-left-color: var(--palette-severe);
            }

            table {
                border-collapse: collapse;
                margin-top: 0.8em;
            }

            th,
            td {
                border: 1px solid var(--tile-border);
                padding: 0.3em 0.6em;
                text-align: left;
            }

            td.bad {
                color: var(--palette-severe);
            }
        `,
        template: html`
            <section>
                <div *if="!connected">
                    <h2>Connect to Scoutbook</h2>
                    <ol class="steps">
                        <li>
                            <strong>One time only:</strong> drag this button to
                            your bookmarks bar.
                            <a
                                class="bookmarklet"
                                href="{{ bookmarkHref }}"
                                title="Drag me to your bookmarks bar"
                                @click.prevent="bookmarkClicked()"
                                >Bucky ↔ Scoutbook</a
                            >
                            <p class="hint" *if="showDragHint">
                                Drag it to your bookmarks bar instead. Clicking
                                it on this page does nothing. Can't see the
                                bar? Press Ctrl+Shift+B (Cmd+Shift+B on a Mac).
                            </p>
                        </li>
                        <li>
                            <button type="button" @click="openScoutbook()">
                                Open Scoutbook
                            </button>
                            and sign in.
                        </li>
                        <li>
                            In the Scoutbook tab, click the
                            <strong>Bucky ↔ Scoutbook</strong> bookmark. This
                            page connects by itself. Leave the Scoutbook tab
                            open while you work.
                        </li>
                    </ol>
                </div>
                <p class="status {{ statusClass }}">{{ statusText }}</p>
                <div *if="connected">
                    <button
                        type="button"
                        disabled="{{ testing }}"
                        @click="runTests()"
                    >
                        Test connection
                    </button>
                    <table *if="tests.length">
                        <tr>
                            <th>Call</th>
                            <th>Status</th>
                            <th>Result</th>
                            <th>Time</th>
                        </tr>
                        <tr *for="row of tests">
                            <td>{{ row.name }}</td>
                            <td class="{{ row.cls }}">
                                {{ row.status }}
                            </td>
                            <td>{{ row.result }}</td>
                            <td>{{ row.ms }} ms</td>
                        </tr>
                    </table>
                </div>
            </section>
        `,
    },
    class {
        bookmarkHref = '';
        connected = false;
        name = '';
        showDragHint = false;
        statusClass = '';
        statusText = '';
        testing = false;
        tests: TestRow[] = [];
        private status: BridgeStatus | null = null;
        private unsubscribe: (() => void) | null = null;

        onInit() {
            this.bookmarkHref = buildBookmarklet(
                relaySource,
                location.origin + location.pathname
            );
            this.unsubscribe = bridge.onStatus(status =>
                this.onBridgeStatus(status)
            );
        }

        onDestroy() {
            this.unsubscribe?.();
        }

        bookmarkClicked() {
            this.showDragHint = true;
        }

        openScoutbook() {
            if (!bridge.openScoutbook()) {
                this.statusClass = 'bad';
                this.statusText =
                    'Your browser blocked the new tab. Open advancements.scouting.org yourself, sign in, and click the bookmark there.';
            }
        }

        async runTests() {
            const claims = this.status?.claims;

            this.testing = true;
            this.tests = [];
            await this.runTest('Public list (ranks)', () => api.ranks());

            if (claims?.uid) {
                await this.runTest('Your profile', () =>
                    api.personProfile(claims.uid!)
                );
            }

            if (claims?.mid) {
                await this.runTest('Your counselor profile', () =>
                    api.counselorProfile(claims.mid!)
                );
            }

            this.testing = false;
        }

        private async runTest(
            name: string,
            call: () => Promise<ApiResponse>
        ) {
            const start = performance.now();
            const response = await call();
            const row: TestRow = {
                name,
                ok: response.ok,
                cls: response.ok ? '' : 'bad',
                status: response.status
                    ? String(response.status)
                    : 'no answer',
                result: response.ok
                    ? describeBody(response.body)
                    : response.error ||
                      response.body?.errorDesc ||
                      response.body?.message ||
                      describeBody(response.body),
                ms: Math.round(performance.now() - start),
            };

            this.tests = [...this.tests, row];
        }

        private async onBridgeStatus(status: BridgeStatus) {
            const wasSignedIn = !!this.status?.signedIn;

            this.status = status;
            this.connected = status.state === 'connected';
            this.describe();
            emit(this, 'status', status);

            if (this.connected && status.signedIn && !wasSignedIn) {
                await this.loadName();
            }

            if (!this.connected || !status.signedIn) {
                this.name = '';
            }
        }

        private async loadName() {
            const uid = this.status?.claims?.uid;

            if (!uid) {
                return;
            }

            const response = await api.personProfile(uid);
            const profile = response.body?.profile;

            if (response.ok && profile) {
                this.name = [profile.nickName || profile.firstName, profile.lastName]
                    .filter(Boolean)
                    .join(' ');
                this.describe();
            }
        }

        private describe() {
            const status = this.status;

            if (!status || status.state === 'idle') {
                this.statusClass = '';
                this.statusText = 'Not connected yet.';
            } else if (status.state === 'waiting') {
                this.statusClass = '';
                this.statusText =
                    'Waiting for you to sign in and click the bookmark in the Scoutbook tab…';
            } else if (status.state === 'lost') {
                this.statusClass = 'bad';
                this.statusText =
                    'Lost the connection: the Scoutbook tab was closed, reloaded or disconnected. Open Scoutbook again and click the bookmark.';
            } else if (!status.signedIn) {
                this.statusClass = 'bad';
                this.statusText =
                    "Connected, but Scoutbook says you're signed out. Sign in in the Scoutbook tab; this page notices by itself.";
            } else {
                const who = this.name ? ` as ${this.name}` : '';
                const member = status.claims?.mid
                    ? ` (member ID ${status.claims.mid})`
                    : '';
                const exp = status.claims?.exp
                    ? ` Your Scoutbook sign-in lasts until ${new Date(
                          status.claims.exp * 1000
                      ).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                      })}.`
                    : '';

                this.statusClass = 'good';
                this.statusText = `Connected to Scoutbook${who}${member}.${exp}`;
            }
        }
    }
);
