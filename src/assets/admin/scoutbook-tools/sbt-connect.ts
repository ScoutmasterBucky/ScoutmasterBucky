import { component, css, emit, html } from 'fudgel';
import relaySource from './bucky-relay.js?raw';
import { buildBookmarklet } from './bookmarklet';
import { bookmarksBarHelp } from './bookmarks-bar';
import type { BridgeStatus } from './bridge-client';
import { api, bridge } from './scoutbook-api';

component(
    'sbt-connect',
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

            .bar-help {
                margin: 0.4em 0;
            }

            .bar-help summary {
                cursor: pointer;
            }

            .bar-help table {
                margin: 0.4em 0;
                border-collapse: collapse;
            }

            .bar-help th,
            .bar-help td {
                padding: 0.2em 0.8em 0.2em 0;
                text-align: left;
                vertical-align: top;
            }

            kbd {
                padding: 0 0.3em;
                border: 1px solid var(--palette-light);
                border-radius: 0.3em;
                background: var(--palette-white);
                font: inherit;
                white-space: nowrap;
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
                                it on this page does nothing.
                            </p>
                            <p class="bar-help">
                                <strong>Don't see a bookmarks bar</strong> under
                                the address bar? {{ barHelp }}
                            </p>
                            <details class="bar-help">
                                <summary>{{ otherBrowsers }}</summary>
                                <table>
                                    <tr>
                                        <th>Browser</th>
                                        <th>Windows, Linux, Chromebook</th>
                                        <th>Mac</th>
                                    </tr>
                                    <tr>
                                        <td>Chrome, Edge, Brave</td>
                                        <td><kbd>Ctrl + Shift + B</kbd></td>
                                        <td><kbd>⌘ Command + Shift + B</kbd></td>
                                    </tr>
                                    <tr>
                                        <td>Firefox</td>
                                        <td><kbd>Ctrl + Shift + B</kbd></td>
                                        <td><kbd>⌘ Command + Shift + B</kbd></td>
                                    </tr>
                                    <tr>
                                        <td>Safari</td>
                                        <td></td>
                                        <td>
                                            View → Show Favorites Bar
                                            (<kbd>⌘ Command + Shift + B</kbd>)
                                        </td>
                                    </tr>
                                </table>
                                <p>The same keys hide the bar again.</p>
                            </details>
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
            </section>
        `,
    },
    class {
        bookmarkHref = '';
        barHelp = '';
        otherBrowsers = '';
        connected = false;
        name = '';
        showDragHint = false;
        statusClass = '';
        statusText = '';
        private status: BridgeStatus | null = null;
        private unsubscribe: (() => void) | null = null;

        onInit() {
            const help = bookmarksBarHelp(navigator.userAgent, navigator.platform);

            this.barHelp = help.text;
            this.otherBrowsers = help.browser
                ? 'Not using ' + help.browser + '? The keys for every browser'
                : 'The keys for every browser';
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

        private async onBridgeStatus(status: BridgeStatus) {
            const wasReady = this.connected && !!this.status?.signedIn;

            this.status = status;
            this.connected = status.state === 'connected';
            const ready = this.connected && status.signedIn;

            if (!ready) {
                this.name = '';
            }

            this.describe();
            emit(this, 'status', status);

            // Connected and signed in again, after a sign-in or a dropped connection
            if (ready && !wasReady) {
                await this.loadName();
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
                    "Lost the connection to the Scoutbook tab. This page keeps trying while that tab is open. If it was closed or reloaded, open Scoutbook again and click the bookmark.";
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
