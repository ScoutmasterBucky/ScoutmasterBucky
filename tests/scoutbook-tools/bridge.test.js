import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { BridgeClient } from '../../src/assets/admin/scoutbook-tools/bridge-client.ts';

const SCOUTBOOK = 'https://advancements.scouting.org';

/** A Scoutbook tab whose relay answers pings and ready messages, unless asleep. */
function fakeRelay(client) {
    const relay = {
        closed: false,
        asleep: false,
        sent: [],
        postMessage(message) {
            relay.sent.push(message.type);

            if (relay.asleep) {
                return;
            }

            if (message.type === 'ping') {
                client.onMessage({
                    origin: SCOUTBOOK,
                    source: relay,
                    data: { bucky: 1, type: 'pong', signedIn: true, claims: { mid: '1' } },
                });
            } else if (message.type === 'ready') {
                relay.hello();
            }
        },
        hello() {
            client.onMessage({
                origin: SCOUTBOOK,
                source: relay,
                data: { bucky: 1, type: 'hello', signedIn: true, claims: { mid: '1' } },
            });
        },
    };

    return relay;
}

/** The tool page's window, with a heartbeat timer the test fires by hand. */
function fakeWindow() {
    return {
        name: '',
        opener: null,
        addEventListener() {},
        setInterval: () => 1,
        clearInterval() {},
    };
}

let now = 0;
let clock;

beforeEach(() => {
    now = 1_000_000;
    clock = spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
    clock.mockRestore();
});

function connected() {
    const client = new BridgeClient(fakeWindow());
    const relay = fakeRelay(client);

    client.start();
    relay.hello();

    return { client, relay };
}

describe('the bridge heartbeat', () => {
    test('stays connected when Chrome slows the timer to once a minute', () => {
        const { client } = connected();

        for (let minute = 0; minute < 10; minute += 1) {
            now += 60_000;
            client.tick();
        }

        expect(client.status.state).toBe('connected');
    });

    test('a ping unanswered for 15 seconds loses the connection', () => {
        const { client, relay } = connected();

        relay.asleep = true;
        client.tick();
        now += 10_000;
        client.tick();
        expect(client.status.state).toBe('connected');

        now += 10_000;
        client.tick();
        expect(client.status.state).toBe('lost');
    });

    test('reconnects by itself when the Scoutbook tab answers again', () => {
        const { client, relay } = connected();

        relay.asleep = true;
        client.tick();
        now += 60_000;
        client.tick();
        expect(client.status.state).toBe('lost');

        relay.asleep = false;
        now += 60_000;
        client.tick();
        expect(client.status.state).toBe('connected');
        expect(relay.sent.at(-1)).toBe('ready');
    });

    test('stops knocking once the Scoutbook tab is closed', () => {
        const { client, relay } = connected();

        relay.closed = true;
        client.tick();
        expect(client.status.state).toBe('lost');

        const sent = relay.sent.length;

        client.tick();
        expect(relay.sent.length).toBe(sent);
    });

    test('Disconnect in the Scoutbook tab is final', () => {
        const { client, relay } = connected();

        client.onMessage({ origin: SCOUTBOOK, source: relay, data: { bucky: 1, type: 'bye' } });
        expect(client.status.state).toBe('lost');

        const sent = relay.sent.length;

        now += 60_000;
        client.tick();
        expect(relay.sent.length).toBe(sent);
        expect(client.status.state).toBe('lost');
    });

    test('a request in flight when the connection drops gets an answer', async () => {
        const { client, relay } = connected();

        relay.asleep = true;
        const answer = client.request('GET', '/lookups/advancements/ranks');

        client.tick();
        now += 20_000;
        client.tick();

        expect(await answer).toMatchObject({ ok: false, error: 'Lost the connection to Scoutbook' });
    });
});

describe('requests in parallel', () => {
    test('each answer reaches the request it belongs to, in any order', async () => {
        const { client, relay } = connected();
        const requests = [];
        const post = relay.postMessage;

        relay.postMessage = message => {
            if (message.type === 'request') {
                requests.push(message);
            } else {
                post(message);
            }
        };

        const calls = ['/a', '/b', '/c', '/d', '/e'].map(path => client.request('POST', path, { path }));

        expect(new Set(requests.map(request => request.id)).size).toBe(5);

        // Scoutbook answers the slowest write last, whatever order they went in
        for (const request of [...requests].reverse()) {
            client.onMessage({
                origin: SCOUTBOOK,
                source: relay,
                data: { bucky: 1, type: 'response', id: request.id, ok: true, status: 200, body: { echo: request.path } },
            });
        }

        const answers = await Promise.all(calls);

        expect(answers.map(answer => answer.body.echo)).toEqual(['/a', '/b', '/c', '/d', '/e']);
    });
});
