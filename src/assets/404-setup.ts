import { component, css, html } from 'fudgel';
import redirects from '~/data/redirects.yaml';
import globToRegExp from 'glob-to-regexp';

interface RedirectSuggestion {
    match: string | RegExp;
    url: string;
    title: string;
    description?: string;
    date?: Date;
    // Catch-all entries are only listed as suggestions. Every other entry
    // sends the visitor straight to its url.
    suggestOnly?: boolean;
}

// Turns an old name like "Personal-Management" or "Small-Boat Sailing" into
// the slug used today, "personal-management" or "small-boat-sailing".
const slugify = (name: string) =>
    name
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .replace(/\s+/g, '-')
        .toLowerCase();

// Addresses from the old website and earlier site layouts. Each gives the
// places that content could live now, best first. A candidate is used only
// when a redirect entry covers it or the page exists.
const rewrites: Array<[RegExp, (m: RegExpMatchArray) => string[]]> = [
    [/^\/merit-badge\/(.*)$/, (m) => [`/merit-badges/${m[1]}`]],
    [/^\/test-lab\/(.*)$/, (m) => [`/test-labs/${m[1]}`]],
    [
        /^\/merit-badges\/([^/]+)\/history\/?$/,
        (m) => [`/history/${m[1]}/`, `/merit-badges/${m[1]}/`],
    ],
    [/^\/merit-badges\/([^/]+)-tl\/.*$/, (m) => [`/test-labs/${m[1]}/`]],
    [
        /^\/Scoutmaster-Bucky-Merit-Badges-(.+)-History\.html?$/i,
        (m) => [`/history/${slugify(m[1])}/`, `/merit-badges/${slugify(m[1])}/`],
    ],
    [
        /^\/Scoutmaster-Bucky-Merit-Badges-(.+?)(-ClassPrep|-Requirements)?\.html?$/i,
        (m) => [`/merit-badges/${slugify(m[1])}/`],
    ],
    [
        /^\/Scoutmaster-Bucky-Ranks-(.+?)-Rank.*\.html?$/i,
        (m) => [`/scout-ranks/${slugify(m[1])}/`],
    ],
    [/^\/scout-ranks\/\d+([A-Za-z]+)\/?$/, (m) => [`/scout-ranks/${slugify(m[1])}/`]],
    [
        /^\/documents\/SMBWorkbooks\/Scoutmaster Bucky - (.+) Merit Badge Workbook\.pdf$/i,
        (m) => {
            const slug = slugify(m[1]);

            return [`/merit-badges/${slug}/${slug}-workbook.pdf`];
        },
    ],
];

const findRedirect = (path: string): RedirectSuggestion | undefined =>
    redirects.find(
        (redirect: RedirectSuggestion) =>
            !redirect.suggestOnly &&
            globToRegExp(redirect.match).test(path)
    );

// Pages on this site are checked first, so a redirect never lands on another
// missing page (or loops back here).
const pageExists = async (url: string) => {
    try {
        return (await fetch(url, { method: 'HEAD' })).ok;
    } catch {
        return false;
    }
};

const resolve = async (path: string): Promise<string | null> => {
    const redirect = findRedirect(path);
    const url = redirect?.url ?? (path.endsWith('/') ? path : null);

    if (!url || url === window.location.pathname) {
        return null;
    }

    if (url.startsWith('/') && !(await pageExists(url))) {
        return null;
    }

    return url;
};

const findNewLocation = async (
    urlFull: string,
    urlPath: string
): Promise<string | null> => {
    let decodedPath = urlPath;

    try {
        decodedPath = decodeURIComponent(urlPath);
    } catch {
        // Leave a badly encoded address as it is.
    }

    for (const [pattern, candidates] of rewrites) {
        const match = decodedPath.match(pattern);

        if (match) {
            for (const candidate of candidates(match)) {
                const url = await resolve(candidate);

                if (url) {
                    return url;
                }
            }
        }
    }

    for (const path of [urlFull, urlPath, decodedPath]) {
        const redirect = findRedirect(path);

        if (redirect) {
            return resolve(path);
        }
    }

    return null;
};

component(
    'offer-suggestions',
    {
        style: css`
            .container {
                display: flex;
                justify-content: center;
            }

            .responsive {
                width: 100%;
                height: auto;
            }

            .scaled {
                display: flex;
                max-width: 250px;
                justify-content: center;
                align-items: center;
                text-align: center;
                flex-direction: column;
            }

            @media (min-width: 768.0001px) and (max-width: 1024px) {
                .scaled {
                    width: 22vw;
                }
            }

            @media (min-width: 480.0001px) and (max-width: 768px) {
                .scaled {
                    width: 26vw;
                }
            }

            @media (max-width: 480px) {
                .scaled {
                    width: min(50vw, 250px);
                }
            }
        `,
        template: html`
            <div class="container">
                <div class="scaled">
                    <img
                        class="responsive"
                        src="/images/bucky-does-not-know.webp"
                        alt="Scoutmaster Bucky shrugging"
                    />
                </div>
            </div>
            <p>
                The file you were attempting to reach no longer is at this
                location. From time to time, we move files around to improve our
                site structure, for updated content, or to remove outdated
                information.
            </p>

            <div *if="suggestions?.length">
                <p>
                    Here are some suggestions that might help you find what you
                    are looking for:
                </p>
                <ul>
                    <li *for="suggestion of suggestions">
                        <a href="{{suggestion.url}}">{{ suggestion.title }}</a>
                        <span *if="suggestion.description">
                            - {{ suggestion.description }}</span
                        >
                    </li>
                </ul>
            </div>

            <p>
                Please use the navigation menu at the top of the page to find
                what you are looking for, or return to the
                <a href="/">home page</a>.
            </p>
        `,
    },
    class {
        suggestions = [];

        onInit() {
            const urlFull = window.location
                .toString()
                .replace(
                    `${window.location.protocol}//${window.location.host}`,
                    ''
                );
            const urlPath = window.location.pathname;
            this.suggestions = redirects.filter(
                (redirect: RedirectSuggestion) => {
                    const regexp = globToRegExp(redirect.match);

                    return regexp.test(urlFull) || regexp.test(urlPath);
                }
            );

            // When the content has a known new home, go straight there.
            findNewLocation(urlFull, urlPath).then((url) => {
                if (url) {
                    window.location.replace(url);
                }
            });
        }
    }
);
