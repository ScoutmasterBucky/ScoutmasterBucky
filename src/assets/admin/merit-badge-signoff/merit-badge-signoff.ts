import { component, html } from 'fudgel';
import type { BridgeStatus } from './bridge-client';
import { bridge } from './scoutbook-api';

component(
    'merit-badge-signoff',
    {
        template: html`
            <h1>Merit Badge Sign-Off</h1>

            <p>
                For merit badge counselors: link a whole class of Scouts to you
                in Scoutbook and sign off the requirements each one finished, in
                one pass.
            </p>
            <p>
                Your Scoutbook password never comes to this site. You sign in on
                the official Scoutbook site, and a bookmark there passes this
                page's requests through your own signed-in tab.
            </p>

            <mbs-connect @status="onStatus($event.detail)"></mbs-connect>

            <p *if="connected">
                Coming next: choose your registration, merit badge and
                requirements version, then build the class grid.
            </p>
        `,
    },
    class {
        connected = false;

        onInit() {
            bridge.start();
        }

        onStatus(status: BridgeStatus) {
            this.connected = status.state === 'connected' && status.signedIn;
        }
    }
);
