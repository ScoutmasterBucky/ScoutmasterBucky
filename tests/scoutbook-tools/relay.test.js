import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
    buildBookmarklet,
    squashRelay,
} from '../../src/assets/admin/scoutbook-tools/bookmarklet.ts';

const SOURCE = readFileSync(
    new URL(
        '../../src/assets/admin/scoutbook-tools/bucky-relay.js',
        import.meta.url
    ),
    'utf8'
);
const SCOUTBOOK = 'https://advancements.scouting.org';
const TOOL_ORIGIN = 'https://scoutmasterbucky.com';
const TOOL_URL = TOOL_ORIGIN + '/admin/scoutbook-tools/';

const base64url = obj =>
    Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
const TOKEN = [
    base64url({ alg: 'none' }),
    base64url({ uid: 111, mid: '222333444', pgu: 'P-GUID', exp: 1999999999 }),
    'signature',
].join('.');

const loadRelay = source => new Function(`return (${source});`)();

const fakeTool = () => {
    const tool = {
        closed: false,
        messages: [],
        postMessage(message, origin) {
            // Like a real browser, only deliver when the target origin matches.
            if (origin === TOOL_ORIGIN) {
                tool.messages.push(structuredClone(message));
            }
        },
    };

    return tool;
};

const fakeWindow = ({ origin = SCOUTBOOK, token = TOKEN, opener } = {}) => {
    const w = {
        alerts: [],
        fetches: [],
        intervals: [],
        cleared: null,
        dispatched: [],
        listeners: {},
        location: { origin, href: origin + '/dashboard' },
        localStorage: {
            getItem: key =>
                key === 'LOGIN_DATA' && token
                    ? JSON.stringify({ token, sessionExpires: 1 })
                    : null,
        },
        opener,
        alert: message => w.alerts.push(message),
        atob: s => Buffer.from(s, 'base64').toString('binary'),
        btoa: s => Buffer.from(s, 'binary').toString('base64'),
        addEventListener: (type, fn) => {
            w.listeners[type] = fn;
        },
        removeEventListener: type => {
            delete w.listeners[type];
        },
        open: () => null,
        setInterval: (fn, ms) => {
            w.intervals.push({ fn, ms });

            return w.intervals.length;
        },
        clearInterval: id => {
            w.cleared = id;
        },
        Event: class {
            constructor(type) {
                this.type = type;
            }
        },
        dispatchEvent: event => {
            w.dispatched.push(event.type);

            return true;
        },
        fetch: async (url, init) => {
            w.fetches.push({ url, init });

            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify({ rows: [1, 2, 3] }),
            };
        },
    };

    return w;
};

const install = (options = {}) => {
    const tool = options.opener || fakeTool();
    const w = fakeWindow({ ...options, opener: tool });
    const relay = loadRelay(SOURCE)(w, TOOL_URL);

    return { relay, tool, w };
};

const send = (w, source, data, origin = TOOL_ORIGIN) =>
    w.listeners.message({ data: { bucky: 1, ...data }, origin, source });

describe('relay setup', () => {
    test('refuses to run outside Scoutbook Plus', () => {
        const w = fakeWindow({ origin: 'https://example.com' });

        expect(loadRelay(SOURCE)(w, TOOL_URL)).toBeNull();
        expect(w.alerts.length).toBe(1);
        expect(w.listeners.message).toBeUndefined();
    });

    test('says hello to the tool with the claims and never the token', () => {
        const { tool } = install();
        const hello = tool.messages.find(m => m.type === 'hello');

        expect(hello).toEqual({
            bucky: 1,
            type: 'hello',
            signedIn: true,
            claims: { uid: 111, mid: '222333444', pgu: 'P-GUID', exp: 1999999999 },
        });
        expect(JSON.stringify(tool.messages)).not.toContain(TOKEN);
    });

    test('reports signed out when Scoutbook has no token', () => {
        const { tool } = install({ token: null });

        expect(tool.messages[0]).toMatchObject({
            type: 'hello',
            signedIn: false,
            claims: null,
        });
    });

    test('a second click reconnects instead of installing twice', () => {
        const { tool, w } = install();
        const first = w.__buckyRelay;
        const again = loadRelay(SOURCE)(w, TOOL_URL);

        expect(again).toBe(first);
        expect(tool.messages.filter(m => m.type === 'hello').length).toBe(2);
    });

    test('disconnect says bye and stops listening', () => {
        const { relay, tool, w } = install();

        relay.disconnect();
        expect(tool.messages.at(-1).type).toBe('bye');
        expect(w.listeners.message).toBeUndefined();
        expect(w.__buckyRelay).toBeNull();
    });
});

describe('relay requests', () => {
    test('forwards a GET to api.scouting.org with the token', async () => {
        const { tool, w } = install();

        await send(w, tool, {
            type: 'request',
            id: 7,
            method: 'GET',
            path: '/lookups/advancements/ranks',
        });

        expect(w.fetches.length).toBe(1);
        expect(w.fetches[0].url).toBe(
            'https://api.scouting.org/lookups/advancements/ranks'
        );
        expect(w.fetches[0].init.method).toBe('GET');
        expect(w.fetches[0].init.body).toBeUndefined();
        expect(w.fetches[0].init.headers.Authorization).toBe('bearer ' + TOKEN);
        expect(w.fetches[0].init.headers['x-esb-url']).toBe(
            w.btoa(w.location.href)
        );
        expect(tool.messages.at(-1)).toEqual({
            bucky: 1,
            type: 'response',
            id: 7,
            ok: true,
            status: 200,
            body: { rows: [1, 2, 3] },
        });
    });

    test('sends a JSON body on POST', async () => {
        const { tool, w } = install();

        await send(w, tool, {
            type: 'request',
            id: 'a',
            method: 'POST',
            path: '/advancements/v2/x',
            body: [{ userId: 1 }],
        });

        expect(w.fetches[0].init.body).toBe('[{"userId":1}]');
    });

    test('ignores messages from other origins', async () => {
        const { tool, w } = install();
        const before = tool.messages.length;

        await send(
            w,
            tool,
            { type: 'request', id: 1, method: 'GET', path: '/x' },
            'https://evil.example'
        );

        expect(w.fetches.length).toBe(0);
        expect(tool.messages.length).toBe(before);
    });

    test('ignores requests from a window it is not connected to', async () => {
        const { w } = install();
        const stranger = fakeTool();

        await send(w, stranger, {
            type: 'request',
            id: 1,
            method: 'GET',
            path: '/x',
        });

        expect(w.fetches.length).toBe(0);
        expect(stranger.messages.length).toBe(0);
    });

    for (const [label, method, path] of [
        ['an absolute URL', 'GET', 'https://evil.example/x'],
        ['a protocol-relative URL', 'GET', '//evil.example/x'],
        ['a backslash', 'GET', '/\\evil.example'],
        ['whitespace', 'GET', '/x y'],
        ['an unknown method', 'PATCH', '/x'],
    ]) {
        test(`rejects ${label}`, async () => {
            const { tool, w } = install();

            await send(w, tool, { type: 'request', id: 3, method, path });

            expect(w.fetches.length).toBe(0);
            expect(tool.messages.at(-1)).toMatchObject({
                type: 'response',
                id: 3,
                ok: false,
                status: 0,
            });
        });
    }

    test('answers 401 without calling the API when signed out', async () => {
        const { tool, w } = install({ token: null });

        await send(w, tool, {
            type: 'request',
            id: 4,
            method: 'GET',
            path: '/x',
        });

        expect(w.fetches.length).toBe(0);
        expect(tool.messages.at(-1)).toMatchObject({ id: 4, status: 401 });
    });

    test('a production bookmark ignores the local dev server', async () => {
        const { w } = install();
        const devTab = fakeTool();

        await send(w, devTab, { type: 'ready' }, 'http://localhost:4321');
        await send(
            w,
            devTab,
            { type: 'request', id: 6, method: 'GET', path: '/x' },
            'http://localhost:4321'
        );

        expect(w.fetches.length).toBe(0);
        expect(devTab.messages.length).toBe(0);
    });

    test('a bookmark made on the dev server accepts the dev server', async () => {
        const w = fakeWindow({ opener: null });
        const devTab = {
            closed: false,
            messages: [],
            postMessage(message, origin) {
                if (origin === 'http://localhost:4321') {
                    devTab.messages.push(structuredClone(message));
                }
            },
        };

        w.open = () => devTab;
        loadRelay(SOURCE)(w, 'http://localhost:4321/admin/scoutbook-tools/');
        await send(
            w,
            devTab,
            { type: 'request', id: 8, method: 'GET', path: '/x' },
            'http://localhost:4321'
        );

        expect(devTab.messages[0].type).toBe('hello');
        expect(w.fetches.length).toBe(1);
    });

    test('a ready message from a new tool tab takes over', async () => {
        const { w } = install();
        const newTab = fakeTool();

        await send(w, newTab, { type: 'ready' });
        expect(newTab.messages[0].type).toBe('hello');

        await send(w, newTab, {
            type: 'request',
            id: 5,
            method: 'GET',
            path: '/x',
        });
        expect(w.fetches.length).toBe(1);
    });

    test('answers pings', async () => {
        const { tool, w } = install();

        await send(w, tool, { type: 'ping' });
        expect(tool.messages.at(-1)).toMatchObject({
            type: 'pong',
            signedIn: true,
        });
    });
});

describe('relay keep-alive', () => {
    test('starts a one-minute timer when it connects', () => {
        const { w } = install();

        expect(w.intervals.length).toBe(1);
        expect(w.intervals[0].ms).toBe(60000);
    });

    test('nudges the Scoutbook window and never calls the API', () => {
        const { relay, tool, w } = install();
        const before = tool.messages.length;

        relay.keepAlive();

        // Resets Scoutbook's idle timer; its handler listens for these on window.
        expect(w.dispatched).toEqual(['mousemove']);
        // No request to the API server, and nothing sent to the tool.
        expect(w.fetches.length).toBe(0);
        expect(tool.messages.length).toBe(before);
    });

    test('runs even when signed out, since it only resets the UI timer', () => {
        const { relay, w } = install({ token: null });

        relay.keepAlive();
        expect(w.dispatched).toEqual(['mousemove']);
        expect(w.fetches.length).toBe(0);
    });

    test('disconnect stops the timer', () => {
        const { relay, w } = install();

        relay.disconnect();
        expect(w.cleared).toBe(1);
    });
});

describe('bookmarklet', () => {
    test('is a single line that still runs', () => {
        const href = buildBookmarklet(SOURCE, TOOL_URL);
        const code = decodeURIComponent(href.replace(/^javascript:/, ''));

        expect(href.startsWith('javascript:')).toBe(true);
        expect(code).not.toContain('\n');
        expect(squashRelay(SOURCE)).not.toContain('\n');

        const tool = fakeTool();
        const w = fakeWindow({ opener: tool });

        new Function('window', code)(w);
        expect(w.__buckyRelay).toBeTruthy();
        expect(tool.messages[0].type).toBe('hello');
    });
});
