/**
 * Turns the relay source (bucky-relay.js) into a `javascript:` bookmark.
 *
 * The relay is written with block comments and explicit semicolons only, so
 * joining its lines with spaces keeps it valid. A single line matters because
 * some browsers drop newlines when saving a bookmark. Comments are dropped to
 * keep the bookmark short; the relay has no "/*" inside strings or regexes.
 */
export const squashRelay = (source: string): string =>
    source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s*\n\s*/g, ' ')
        .trim();

export const relayCall = (source: string, toolUrl: string): string =>
    `void ((${squashRelay(source)})(window, ${JSON.stringify(toolUrl)}))`;

export const buildBookmarklet = (source: string, toolUrl: string): string =>
    'javascript:' + encodeURIComponent(relayCall(source, toolUrl));
