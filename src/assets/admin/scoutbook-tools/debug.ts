/**
 * Troubleshooting panels (response shapes, request bodies) show only when the
 * address asks for them: ?debug, ?debug=true, ?debug=1 and so on. A value of
 * false, 0, no or off turns them back off.
 */
export function debugMode(search = typeof location === 'undefined' ? '' : location.search): boolean {
    const params = new URLSearchParams(search);

    if (!params.has('debug')) {
        return false;
    }

    return !/^(false|0|no|off)$/i.test((params.get('debug') || '').trim());
}
