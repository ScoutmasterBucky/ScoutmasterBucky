/*
 * Bucky <-> Scoutbook relay. This is the code inside the bookmarklet.
 *
 * It runs on https://advancements.scouting.org after the user signs in and
 * clicks the bookmark. The Scoutmaster Bucky tool page sends it API requests
 * with postMessage; the relay makes them with the token Scoutbook Plus already
 * keeps in localStorage and posts the answers back. The token itself never
 * leaves this tab.
 *
 * Rules for this file, because it is squashed onto one line for the
 * bookmarklet:
 *   - block comments only (no line comments),
 *   - every statement ends with a semicolon,
 *   - no newlines inside strings,
 *   - plain ES2018, no imports, everything reached through `w`.
 *
 * Arguments:
 *   w        the window (a fake one in unit tests)
 *   toolUrl  the tool page to open when this tab was not opened by it
 *
 * Only the production site may talk to the relay. The local dev server
 * (http://localhost:4321) is accepted only by a bookmark made on the dev
 * server, so another project on that port can't use a real bookmark.
 */
function buckyRelay(w, toolUrl) {
    'use strict';
    var SCOUTBOOK = 'https://advancements.scouting.org';
    var API = 'https://api.scouting.org';
    var DEV_ORIGIN = 'http://localhost:4321';
    var ORIGINS = [
        'https://scoutmasterbucky.com',
        'https://www.scoutmasterbucky.com'
    ];
    var METHODS = ['GET', 'POST', 'PUT', 'DELETE'];
    var VERSION = 1;
    var TOOL_NAME = 'bucky-tool';
    var KEEP_ALIVE_MS = 60000;

    if (typeof toolUrl === 'string' && toolUrl.indexOf(DEV_ORIGIN + '/') === 0) {
        ORIGINS.push(DEV_ORIGIN);
    }

    if (w.location.origin !== SCOUTBOOK) {
        w.alert('Open Scoutbook Plus (advancements.scouting.org), sign in, then click this bookmark there.');
        return null;
    }

    if (w.__buckyRelay) {
        w.__buckyRelay.connect();
        return w.__buckyRelay;
    }

    var target = null;
    var banner = null;
    var keepAliveTimer = null;

    function readLoginData() {
        try {
            return JSON.parse(w.localStorage.getItem('LOGIN_DATA') || 'null');
        } catch (e) {
            return null;
        }
    }

    function readToken() {
        var data = readLoginData();
        var token = data && (data.token || data.access_token || (data.account && data.account.token));

        return typeof token === 'string' && token ? token : null;
    }

    function decodeClaims(token) {
        try {
            var part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');

            while (part.length % 4) {
                part += '=';
            }

            var claims = JSON.parse(w.atob(part));

            return {
                uid: claims.uid,
                mid: claims.mid,
                pgu: claims.pgu,
                exp: claims.exp
            };
        } catch (e) {
            return null;
        }
    }

    function identity() {
        var token = readToken();

        return {
            signedIn: !!token,
            claims: token ? decodeClaims(token) : null
        };
    }

    /*
     * Scoutbook logs a user out after an hour of no activity. Its web UI counts
     * the idle minutes with a timer and zeroes the count whenever a 'mousemove',
     * 'click' or 'keydown' reaches the window; that same reset also refreshes
     * the sign-in token once it is getting old. So, while the bridge is open,
     * dispatch a bare 'mousemove' on the Scoutbook window every minute. It is
     * the gentlest of the three events, moves no pointer and takes no action; it
     * only runs Scoutbook's own reset handler so the hour never elapses. This
     * does not touch the API server.
     */
    function keepAlive() {
        try {
            w.dispatchEvent(new w.Event('mousemove'));
        } catch (e) {
            /* No window to nudge; nothing to keep alive. */
        }
    }

    function startKeepAlive() {
        if (keepAliveTimer || typeof w.setInterval !== 'function') {
            return;
        }

        keepAliveTimer = w.setInterval(keepAlive, KEEP_ALIVE_MS);
    }

    function stopKeepAlive() {
        if (keepAliveTimer && typeof w.clearInterval === 'function') {
            w.clearInterval(keepAliveTimer);
        }

        keepAliveTimer = null;
    }

    function post(win, origin, message) {
        message.bucky = VERSION;

        try {
            win.postMessage(message, origin);
        } catch (e) {
            /* The window went away; nothing to tell. */
        }
    }

    function sayHello(win) {
        var who = identity();

        /* postMessage drops a message whose origin does not match, so only the
         * tool page actually receives this. */
        for (var i = 0; i < ORIGINS.length; i += 1) {
            post(win, ORIGINS[i], {
                type: 'hello',
                signedIn: who.signedIn,
                claims: who.claims
            });
        }
    }

    function checkRequest(data) {
        if (typeof data.id !== 'number' && typeof data.id !== 'string') {
            return 'Missing request id';
        }

        if (METHODS.indexOf(data.method) === -1) {
            return 'Method not allowed';
        }

        if (typeof data.path !== 'string' || !/^\/[^\/\\\s]/.test(data.path) || /\s/.test(data.path)) {
            return 'Path must be a path on api.scouting.org';
        }

        return null;
    }

    function handleRequest(event, data) {
        var problem = checkRequest(data);

        if (problem) {
            post(event.source, event.origin, {
                type: 'response',
                id: data.id,
                ok: false,
                status: 0,
                error: problem
            });

            return Promise.resolve();
        }

        var token = readToken();

        if (!token) {
            post(event.source, event.origin, {
                type: 'response',
                id: data.id,
                ok: false,
                status: 401,
                error: 'Not signed in to Scoutbook Plus'
            });

            return Promise.resolve();
        }

        var init = {
            method: data.method,
            headers: {
                Accept: 'application/json',
                Authorization: 'bearer ' + token,
                'Content-Type': 'application/json',
                'x-esb-url': w.btoa(w.location.href)
            }
        };

        if (data.body !== undefined && data.method !== 'GET') {
            init.body = JSON.stringify(data.body);
        }

        return w
            .fetch(API + data.path, init)
            .then(function (response) {
                return response.text().then(function (text) {
                    var body = text;

                    try {
                        body = text ? JSON.parse(text) : null;
                    } catch (e) {
                        /* Not JSON; pass the text along. */
                    }

                    post(event.source, event.origin, {
                        type: 'response',
                        id: data.id,
                        ok: response.ok,
                        status: response.status,
                        body: body
                    });
                });
            })
            .catch(function (err) {
                post(event.source, event.origin, {
                    type: 'response',
                    id: data.id,
                    ok: false,
                    status: 0,
                    error: String((err && err.message) || err)
                });
            });
    }

    function onMessage(event) {
        var data = event.data;

        if (ORIGINS.indexOf(event.origin) === -1 || !data || data.bucky !== VERSION) {
            return null;
        }

        if (data.type === 'ready') {
            target = event.source;
            sayHello(target);
            showBanner();
            startKeepAlive();

            return null;
        }

        if (event.source !== target) {
            return null;
        }

        if (data.type === 'ping') {
            var who = identity();

            post(event.source, event.origin, {
                type: 'pong',
                signedIn: who.signedIn,
                claims: who.claims
            });

            return null;
        }

        if (data.type === 'request') {
            return handleRequest(event, data);
        }

        return null;
    }

    function findToolWindow() {
        if (w.opener && !w.opener.closed) {
            return w.opener;
        }

        if (!toolUrl) {
            return null;
        }

        /* Reuse a tool tab this browser already knows by name; open one if
         * there is none. An empty URL does not reload an existing tab. */
        var win = w.open('', TOOL_NAME);
        var blank = false;

        if (!win) {
            return null;
        }

        try {
            blank = win.location.href === 'about:blank';
        } catch (e) {
            blank = false;
        }

        if (blank) {
            win.location.href = toolUrl;
        }

        return win;
    }

    function showBanner() {
        var doc = w.document;

        if (!doc || !doc.body || banner) {
            return;
        }

        banner = doc.createElement('div');
        banner.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#00205b;color:#fff;font:14px/1.4 sans-serif;padding:12px 16px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.4);max-width:320px;');
        banner.appendChild(doc.createTextNode('Connected to Scoutmaster Bucky. Keep this tab open while you use the tool. '));

        var button = doc.createElement('button');

        button.textContent = 'Disconnect';
        /* Explicit colors, because Scoutbook's own button styles apply too */
        button.setAttribute('style', 'display:inline-block;margin:8px 0 0;padding:4px 12px;border:1px solid #fff !important;border-radius:4px;background:#fff !important;color:#00205b !important;font:bold 13px/1.4 sans-serif !important;cursor:pointer;');
        button.addEventListener('click', disconnect);
        banner.appendChild(button);
        doc.body.appendChild(banner);
    }

    function connect() {
        target = findToolWindow();

        if (target) {
            sayHello(target);
            showBanner();
            startKeepAlive();
        } else {
            w.alert('Could not find the Scoutmaster Bucky tool. Open it from scoutmasterbucky.com/admin, then click this bookmark again.');
        }
    }

    function disconnect() {
        stopKeepAlive();

        if (target) {
            for (var i = 0; i < ORIGINS.length; i += 1) {
                post(target, ORIGINS[i], { type: 'bye' });
            }
        }

        w.removeEventListener('message', onMessage);

        if (banner && banner.parentNode) {
            banner.parentNode.removeChild(banner);
        }

        banner = null;
        target = null;
        w.__buckyRelay = null;
    }

    w.addEventListener('message', onMessage);
    w.__buckyRelay = {
        checkRequest: checkRequest,
        connect: connect,
        decodeClaims: decodeClaims,
        disconnect: disconnect,
        keepAlive: keepAlive,
        onMessage: onMessage
    };
    connect();

    return w.__buckyRelay;
}
