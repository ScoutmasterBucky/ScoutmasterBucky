/**
 * How to show the bookmarks bar in the browser this page is open in, so the
 * "Bucky ↔ Scoutbook" button has somewhere to be dragged to. Checked
 * 2026-12-10: Chrome and Edge use Ctrl+Shift+B (Command+Shift+B on a Mac);
 * Firefox has too since version 84; Safari's is View → Show Favorites Bar.
 */

export interface BarHelp {
    /** "Chrome", or '' when the browser isn't recognized. */
    browser: string;
    /** One sentence for this browser, or for all of them. */
    text: string;
}

export function bookmarksBarHelp(userAgent: string, platform = ''): BarHelp {
    const mac = /Mac|iPhone|iPad|iPod/i.test(platform) || /Macintosh|Mac OS X/.test(userAgent);
    const keys = mac ? '⌘ Command + Shift + B' : 'Ctrl + Shift + B';

    if (/\bEdg\//.test(userAgent)) {
        return {
            browser: 'Edge',
            text: `In Edge, press ${keys} to show the favorites bar (Edge's name for it). The same keys hide it again.`,
        };
    }

    if (/\bFirefox\//.test(userAgent)) {
        return {
            browser: 'Firefox',
            text: `In Firefox, press ${keys} to show the bookmarks toolbar. The same keys hide it again.`,
        };
    }

    if (/\bOPR\//.test(userAgent)) {
        return { browser: '', text: allBrowsers() };
    }

    if (/\bChrome\//.test(userAgent)) {
        return {
            browser: 'Chrome',
            text: `In Chrome, press ${keys} to show the bookmarks bar. The same keys hide it again.`,
        };
    }

    if (/\bSafari\//.test(userAgent)) {
        return {
            browser: 'Safari',
            text: 'In Safari, choose View → Show Favorites Bar (⌘ Command + Shift + B). Safari calls it the favorites bar.',
        };
    }

    return { browser: '', text: allBrowsers() };
}

function allBrowsers(): string {
    return 'Press Ctrl + Shift + B (⌘ Command + Shift + B on a Mac) in Chrome, Edge or Firefox. In Safari, choose View → Show Favorites Bar.';
}
