import { expect, test } from 'bun:test';
import { bookmarksBarHelp } from '../../src/assets/admin/scoutbook-tools/bookmarks-bar.ts';

const UA = {
    chromeWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    chromeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    opera: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0',
};

test('gives the keys for the browser and computer in use', () => {
    expect(bookmarksBarHelp(UA.chromeWindows, 'Win32')).toMatchObject({ browser: 'Chrome' });
    expect(bookmarksBarHelp(UA.chromeWindows, 'Win32').text).toContain('Ctrl + Shift + B');
    expect(bookmarksBarHelp(UA.chromeMac, 'MacIntel').text).toContain('⌘ Command + Shift + B');
    expect(bookmarksBarHelp(UA.edge, 'Win32')).toMatchObject({ browser: 'Edge' });
    expect(bookmarksBarHelp(UA.edge, 'Win32').text).toContain('favorites bar');
    expect(bookmarksBarHelp(UA.firefoxLinux, 'Linux x86_64').text).toBe(
        'In Firefox, press Ctrl + Shift + B to show the bookmarks toolbar. The same keys hide it again.'
    );
    expect(bookmarksBarHelp(UA.safari, 'MacIntel').text).toContain('View → Show Favorites Bar');
});

test('lists every browser when it is not sure which one this is', () => {
    for (const ua of [UA.opera, 'curl/8.0', '']) {
        const help = bookmarksBarHelp(ua);

        expect(help.browser).toBe('');
        expect(help.text).toContain('In Safari, choose View → Show Favorites Bar.');
    }
});
