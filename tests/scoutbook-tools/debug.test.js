import { expect, test } from 'bun:test';
import { debugMode } from '../../src/assets/admin/scoutbook-tools/debug.ts';

test('debug panels show only when the address asks for them', () => {
    for (const search of ['?debug', '?debug=true', '?debug=1', '?demo=1&debug', '?debug=yes']) {
        expect(debugMode(search)).toBe(true);
    }

    for (const search of ['', '?demo=1', '?debug=false', '?debug=0', '?debug=off', '?debug=No', '?debugging']) {
        expect(debugMode(search)).toBe(false);
    }
});
