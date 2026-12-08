#!/usr/bin/env bun

import chalk from 'chalk';
import jsonStableStringify from 'json-stable-stringify';
import neodoc from 'neodoc';
import path from 'node:path';
import * as prettier from 'prettier';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
    access,
    glob,
    readFile,
    readdir,
    writeFile,
    unlink,
} from 'node:fs/promises';
import { Driver, Element } from 'cloud-one';
import debug from 'debug';
import { dump } from 'js-yaml';
import {
    type ApiRequirementsVersion,
    apiRequirementsToYaml,
    existingHash,
} from './requirements-from-api.ts';

type DOM = Window & typeof globalThis & { requestUrl: string };
type UpdatedSingle = Record<string, number>;
type UpdatedAll = Record<string, UpdatedSingle>;
interface Downloader {
    key: string;
    desc: string;
    fn: (updated: UpdatedSingle, args: any) => Promise<void>;
}
interface DownloadableListItem {
    dest: string;
    key: string;
    selector: string;
    url: string;
}
interface Args {
    ['--help']?: boolean;
    ['--filter']?: string;
    TARGET: string[];
}
// Response headers recorded when a file was downloaded. Only Last-Modified and
// Content-Length are used because they are readable on cross-origin responses;
// the file server does not expose ETag to scripts.
interface HttpCacheEntry {
    url: string;
    lastModified: string;
    contentLength: string | null;
}
type HttpCache = Record<string, HttpCacheEntry>;
interface ResponseInfo {
    status: number;
    lastModified?: string | null;
    contentLength?: string | null;
    size?: number;
}

const driver = new Driver();
let errorsDetected = false;

const downloadables: Downloader[] = [
    {
        key: 'counselor-info',
        desc: 'Counselor information pages for merit badges',
        fn: downloadCounselorInformation,
    },
    {
        key: 'merit-badges',
        desc: 'Scouts BSA merit badges',
        fn: downloadMeritBadges,
    },
    {
        key: 'other-awards',
        desc: 'One-off awards',
        fn: downloadOtherAwards,
    },
    {
        key: 'scout-ranks',
        desc: 'Scout ranks',
        fn: downloadScoutRanks,
    },
    {
        key: 'test-labs',
        desc: 'Test Lab',
        fn: downloadTestLab,
    },
];

function help() {
    let result = `Usage:
    download-updates [OPTIONS] TARGET...

Options:
    --help            Show this help message
    --filter=REGEXP   Filter the list of merit badges to match the expression.
                      Only works with merit badges.

Target:

    all               Downloads everything`;

    for (const item of downloadables) {
        const line =
            `\n    ${item.key}                   `.substr(0, 23) + item.desc;
        result += line;
    }

    return result;
}

const debugReadJson = debug('readJson');
async function readJson(fn: string) {
    const content = await readFile(fn);
    debugReadJson('Read %d bytes from %s', content.length, fn);

    return JSON.parse(content.toString());
}

const debugWriteJson = debug('writeJson');
async function writeJson(fn: string, data: any) {
    debugWriteJson('Writing JSON to %s', fn);
    await writeFile(fn, `${jsonStableStringify(data, { space: 4 })}\n`);
}

function heading(msg: string) {
    console.log(chalk.inverse(`--- ${msg} ---`));
}

function subheading(msg: string) {
    console.log(chalk.underline(msg));
}

const debugSafeName = debug('safeName');
function safeName(name: string) {
    const safe = name
        .toLowerCase()
        .replace(/[!,]/g, ' ') // "signs, signals, and codes"  "1-2-3 go!"
        .replace(/&/g, ' and ') // "fish & wildlife management"
        .replace(/^reptile and amphibian$/, 'reptile-and-amphibian-study')
        .trim()
        .replace(/ +/g, '-');
    debugSafeName('Converted "%s" to "%s"', name, safe);
    return safe;
}

const debugGetHtmlDom = debug('getHtmlDom');
async function getHtmlDom(url: string, selector: string) {
    if (driver.url !== url) {
        debugGetHtmlDom('Navigating to %s', url);
        await driver.get(url, { bypassCloudflare: true });
    } else {
        debugGetHtmlDom('Already at %s, not navigating', url);
    }

    const result = await driver.selectAll(selector);
    debugGetHtmlDom(
        'Found %d elements for selector "%s" on %s',
        result.length,
        selector,
        url
    );

    return result;
}

const debugGetPdfText = debug('getPdfText');
async function getPdfText(body: NonSharedBuffer) {
    function tokensToText(textTokens: any) {
        return textTokens.items
            .map((token: any) => {
                if (!token.width && !token.height) {
                    return '\n';
                }

                const eol = token.hasEOL ? '\n' : '';

                return `${token.str}${eol}`;
            })
            .join('');
    }

    async function getPage(page: number) {
        if (page > pdf.numPages) {
            return result;
        }

        debugGetPdfText('Processing page %d of %d', page, pdf.numPages);
        const pageData = await pdf.getPage(page);
        const textTokens = await pageData.getTextContent();
        const text = tokensToText(textTokens);
        result.push(text);

        return getPage(page + 1);
    }

    const pdf = await getDocument({
        data: new Uint8Array(body),
        verbosity: 0,
    }).promise;
    const result: string[] = [];
    const textArray = await getPage(1);
    return textArray.join('\n\n\n');
}

// Kept beside the downloaded files, which are not in git either
const httpCacheFile = 'download/http-cache.json';
let httpCache: HttpCache | null = null;

async function loadHttpCache(): Promise<HttpCache> {
    if (!httpCache) {
        try {
            httpCache = (await readJson(httpCacheFile)) as HttpCache;
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw err;
            }

            httpCache = {};
        }
    }

    return httpCache;
}

async function fileExists(fn: string) {
    try {
        await access(fn);

        return true;
    } catch {
        return false;
    }
}

// The PDF's text version is committed, so a skipped download must still have
// both files on disk.
async function localCopyExists(destPath: string) {
    if (!(await fileExists(destPath))) {
        return false;
    }

    if (destPath.match(/\.pdf$/)) {
        return fileExists(destPath.replace(/\.pdf$/, '.txt'));
    }

    return true;
}

const debugIsUnchanged = debug('isUnchanged');
async function isUnchanged(url: string, destPath: string) {
    const cached = (await loadHttpCache())[destPath];

    if (!cached || cached.url !== url) {
        debugIsUnchanged('No recorded headers for %s from %s', destPath, url);
        return false;
    }

    if (!(await localCopyExists(destPath))) {
        debugIsUnchanged('Local copy of %s is missing', destPath);
        return false;
    }

    // A HEAD request with no custom headers needs no CORS preflight, which
    // filestore.scouting.org rejects. That's why If-None-Match and
    // If-Modified-Since can't be sent from the page.
    const head = await driver.tab.evaluate<ResponseInfo>(
        `async (url) => {
            try {
                const response = await fetch(url, { method: 'HEAD', cache: 'no-store' });

                return {
                    status: response.status,
                    lastModified: response.headers.get('last-modified'),
                    contentLength: response.headers.get('content-length'),
                };
            } catch (err) {
                return { status: 0 };
            }
        }`,
        [url]
    );
    debugIsUnchanged(
        'HEAD %s: status %d, Last-Modified %s, Content-Length %s',
        url,
        head.status,
        head.lastModified,
        head.contentLength
    );

    return (
        head.status === 200 &&
        head.lastModified === cached.lastModified &&
        head.contentLength === cached.contentLength
    );
}

const debugSaveBinaryFile = debug('saveBinaryFile');
async function saveBinaryFile(url: string, destPath: string) {
    if (await isUnchanged(url, destPath)) {
        console.log(chalk.dim(`    Not modified, kept ${destPath}`));
        return;
    }

    // Fetch from inside the current page so the request uses the browser
    // session that already passed Cloudflare. This avoids Chrome's PDF viewer
    // and download manager entirely. Files are either same-origin or on
    // filestore.scouting.org, which allows CORS.
    debugSaveBinaryFile('Fetching %s from within %s', url, driver.url);
    const info = await driver.tab.evaluate<ResponseInfo>(
        `async (url) => {
            const response = await fetch(url, { cache: 'no-store' });

            if (!response.ok) {
                return { status: response.status };
            }

            window.__download = new Uint8Array(await response.arrayBuffer());

            return {
                status: response.status,
                lastModified: response.headers.get('last-modified'),
                contentLength: response.headers.get('content-length'),
                size: window.__download.length,
            };
        }`,
        [url]
    );

    if (info.size === undefined) {
        throw new Error(`HTTP ${info.status} while downloading ${url}`);
    }

    // Transfer in chunks to keep each CDP message a reasonable size
    const chunkSize = 8 * 1024 * 1024;
    const chunks: Buffer[] = [];

    for (let offset = 0; offset < info.size; offset += chunkSize) {
        debugSaveBinaryFile(
            'Transferring bytes %d-%d of %d',
            offset,
            Math.min(offset + chunkSize, info.size),
            info.size
        );
        const base64 = await driver.tab.evaluate<string>(
            '(offset, length) => window.__download.subarray(offset, offset + length).toBase64()',
            [offset, chunkSize]
        );
        chunks.push(Buffer.from(base64, 'base64'));
    }

    await driver.tab.evaluate('() => { delete window.__download; }');
    const body = Buffer.concat(chunks);
    debugSaveBinaryFile('Writing %d bytes to %s', body.length, destPath);
    await writeFile(destPath, body);

    if (destPath.match(/\.pdf$/)) {
        debugSaveBinaryFile('Converting PDF at %s to text', destPath);
        // Also convert PDF to text for easier detection of what changed
        const text = await getPdfText(body);
        const destTextPath = destPath.replace(/\.pdf$/, '.txt');
        debugSaveBinaryFile('Writing extracted text to %s', destTextPath);
        await writeFile(destTextPath, text);
    }

    // Record the headers only after every file is written, so an interrupted
    // run downloads this file again next time
    const cache = await loadHttpCache();

    if (info.lastModified) {
        cache[destPath] = {
            url,
            lastModified: info.lastModified,
            contentLength: info.contentLength ?? null,
        };
    } else {
        delete cache[destPath];
    }

    await writeJson(httpCacheFile, cache);
}

const debugSaveHtml = debug('saveHtml');
async function saveHtml(url: string, destHtml: string, selector: string) {
    debugSaveHtml(
        'Saving HTML from %s to %s using selector "%s"',
        url,
        destHtml,
        selector
    );
    selector = selector || 'html';
    const result = await getHtmlDom(url, selector || 'html');
    debugSaveHtml(
        'Found %d elements for selector "%s" on %s',
        result.length,
        selector,
        url
    );

    if (result.length !== 1) {
        throw new Error(
            `Expected exactly one result instead of ${result.length} for selector: ${selector}`
        );
    }

    const content = (await result[0].getHtml()).replace(/\r\n?/g, '\n');
    const pretty = await prettier.format(content, { parser: 'html' });
    debugSaveHtml('Writing pretty HTML to %s', destHtml);
    await writeFile(destHtml, pretty);
}

const debugResolveUrl = debug('resolveUrl');
async function resolveUrl(link: Element, base: string): Promise<string> {
    debugResolveUrl('Resolving URL from link element with base "%s"', base);
    const str = await link.getAttribute('href');
    debugResolveUrl(
        'Resolving URL from link with href "%s" and base "%s"',
        str,
        base
    );
    if (!str) {
        throw new Error('Link does not have href attribute');
    }
    const result = new URL(str, base).toString();
    debugResolveUrl('Resolved URL: %s', result);
    return result;
}

const debugDownloadCounselorInformation = debug('downloadCounselorInformation');
async function downloadCounselorInformation(updated: UpdatedSingle) {
    heading('Counselor Information');
    const indexUrl =
        'https://www.scouting.org/skills/merit-badges/counselor-information/';
    debugDownloadCounselorInformation(
        'Downloading counselor information from index URL: %s',
        indexUrl
    );
    await saveHtml(
        indexUrl,
        'src/data/counselor-information.html.orig',
        '[data-id="7627899f"]'
    );
    debugDownloadCounselorInformation(
        'Downloading counselor information files linked from index page'
    );
    await downloadList(updated, 'counselor-information', [
        {
            key: 'artificial-intelligence-digital-resources',
            url: indexUrl,
            dest: 'download/artificial-intelligence-digital-resources.pdf',
            selector: '[data-id="3ae2e3b"] a',
        },
        {
            key: 'artificial-intelligence-counselor-guidelines',
            url: indexUrl,
            dest: 'download/artificial-intelligence-counselor-guidelines.pdf',
            selector: '[data-id="2c8922a"] a',
        },
        {
            key: 'aviation-camp-director-guide',
            url: indexUrl,
            dest: 'download/aviation-camp-director-guide.pdf',
            selector: '[data-id="f7e0df5"] a',
        },
        {
            key: 'aviation-counselor-presentation',
            url: indexUrl,
            dest: 'download/aviation-counselor-presentation.pptx',
            selector: '[data-id="1e9d65b"] a',
        },
        {
            key: 'aviation-event-coordinator-guide',
            url: indexUrl,
            dest: 'download/aviation-event-coordinator-guide.pdf',
            selector: '[data-id="dc54b09"] a',
        },
        {
            key: 'citizenship-in-society-counselor-guide',
            url: indexUrl,
            dest: 'download/citizenship-in-society-counselor-guide.pdf',
            selector: '[data-id="09c2081"] a',
        },
        {
            key: 'electricity-counselor-guide',
            url: indexUrl,
            dest: 'download/electricity-counselor-guide.pdf',
            selector: '[data-id="6665cc4"] a',
        },
        {
            key: 'emergency-preparedness-counselor-guide',
            url: indexUrl,
            dest: 'download/emergency-preparedness-counselor-guide.pdf',
            selector: '[data-id="e947112"] a',
        },
        {
            key: 'environmental-science-counselor-guidelines',
            url: indexUrl,
            dest: 'download/environmental-science-counselor-guidelines.pdf',
            selector: '[data-id="f8e800d"] a',
        },
        {
            key: 'environmental-science-resources',
            url: indexUrl,
            dest: 'download/environmental-science-resources.pdf',
            selector: '[data-id="d4e2c08"] a',
        },
        {
            key: 'fire-safety-counselor-guide',
            url: indexUrl,
            dest: 'download/fire-safety-counselor-guide.pdf',
            selector: '[data-id="e6c9db3"] a',
        },
        {
            key: 'gardening-counselor-guide',
            url: indexUrl,
            dest: 'download/gardening-counselor-guide.pdf',
            selector: '[data-id="7903ada"] a',
        },
        {
            key: 'geocaching-counselor-guide',
            url: indexUrl,
            dest: 'download/geocaching-counselor-guide.pdf',
            selector: '[data-id="4c9fbad"] a',
        },
        {
            key: 'home-repairs-counselor-guide',
            url: indexUrl,
            dest: 'download/home-repairs-counselor-guide.pdf',
            selector: '[data-id="e07a3d6"] a',
        },
        {
            key: 'painting-counselor-guide',
            url: indexUrl,
            dest: 'download/painting-counselor-guide.pdf',
            selector: '[data-id="5cbf722"] a',
        },
        {
            key: 'plumbing-counselor-guide',
            url: indexUrl,
            dest: 'download/plumbing-counselor-guide.pdf',
            selector: '[data-id="87b25d1"] a',
        },
        {
            key: 'swimming-counselor-guidelines',
            url: indexUrl,
            dest: 'download/swimming-counselor-guidelines.pdf',
            selector: '[data-id="01bd55b"] a',
        },
        {
            key: 'woodwork-counselor-guidelines',
            url: indexUrl,
            dest: 'download/woodwork-counselor-guidelines.pdf',
            selector: '[data-id="5097719"] a',
        },
    ]);
}

const API_BASE = 'https://api.scouting.org/advancements';

interface ApiBadgeVersion {
    versionId: string;
    version: string;
    versionEffectiveDt: string;
    versionExpiryDt: string;
}

interface ApiBadge {
    id: number;
    name: string;
    pageURL: string;
    versions: ApiBadgeVersion[];
}

// What each src/data/merit-badges/*/versions.yaml lists
interface RequirementsVersionInfo {
    year: number;
    versionId: number;
    effective?: string;
    expires?: string;
}

function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

const debugFetchApiJson = debug('fetchApiJson');
async function fetchApiJson<T>(url: string): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
        debugFetchApiJson('GET %s (attempt %d)', url, attempt);
        let response: Response | undefined;
        let problem: string;

        try {
            response = await fetch(url, {
                headers: { Accept: 'application/json' },
            });
            problem = `HTTP ${response.status}`;
        } catch (error) {
            problem = String(error);
        }

        if (response?.ok) {
            return (await response.json()) as T;
        }

        const retry =
            !response || response.status === 429 || response.status >= 500;

        if (!retry || attempt >= 4) {
            const body = response ? await response.text() : '';
            throw new Error(`${problem} for ${url} ${body}`.trim());
        }

        debugFetchApiJson('%s, retrying %s', problem, url);
        await sleep(attempt * 2000);
    }
}

// Finds the folder in src/data/merit-badges for a badge from the API. Most
// match the badge's old page name ("archery-merit-badge-requirements.asp"),
// the rest match the badge name. Discontinued badges without a page here
// don't match anything.
function apiBadgeFolder(badge: ApiBadge, folders: Set<string>) {
    const candidates = [
        badge.pageURL.replace(/(-merit-badge-requirements)?\.asp$/, ''),
        safeName(badge.name),
    ];

    return candidates.find(candidate => folders.has(candidate));
}

async function readTextIfExists(file: string) {
    try {
        return await readFile(file, 'utf8');
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return null;
        }

        throw error;
    }
}

// Writes the file only when the content differs. Returns true if it wrote.
async function writeIfChanged(file: string, content: string) {
    if ((await readTextIfExists(file)) === content) {
        return false;
    }

    await writeFile(file, content);

    return true;
}

// The scouting.org page is the official source for the requirements, so
// requirements.yaml is built from it (see z-integrate-updates). This saves
// every version from the Scouting America API, which is what Scoutbook shows,
// as src/data/merit-badges/BADGE/requirements-YEAR.yaml, plus versions.yaml
// with each version's dates. The two differ at times, so the latest Scoutbook
// version is kept even though scouting.org shows the same version. A
// requirements file is only rewritten when the generated text changes, which
// keeps hand edits until the requirements change upstream. Review those
// changes with git diff.
const debugDownloadMeritBadgeRequirements = debug(
    'downloadMeritBadgeRequirements'
);
async function downloadMeritBadgeRequirements(args: Args) {
    subheading('Fetching requirements from the Scouting America API');
    const folders = new Set(
        (await readdir('src/data/merit-badges', { withFileTypes: true }))
            .filter(entry => entry.isDirectory())
            .map(entry => entry.name)
    );
    const { meritBadges } = await fetchApiJson<{ meritBadges: ApiBadge[] }>(
        `${API_BASE}/v2/meritBadges?status=all`
    );
    let unchanged = 0;

    for (const badge of meritBadges) {
        const folder = apiBadgeFolder(badge, folders);

        if (!folder) {
            console.log(
                chalk.yellow(
                    `[Requirements] No folder for ${badge.name} (API ID ${badge.id}), skipping`
                )
            );
            continue;
        }

        if (args['--filter'] && !folder.match(new RegExp(args['--filter']))) {
            debugDownloadMeritBadgeRequirements(
                'Skipping %s due to filter',
                folder
            );
            continue;
        }

        const dir = `src/data/merit-badges/${folder}`;
        const apiVersions: ApiRequirementsVersion[] = [];

        try {
            for (const version of badge.versions) {
                const api = await fetchApiJson<ApiRequirementsVersion>(
                    `${API_BASE}/meritBadges/${badge.id}/requirements?versionId=${version.versionId}`
                );

                if (!api.requirements?.length) {
                    console.log(
                        chalk.yellow(
                            `[Requirements] ${folder} ${api.version}: no requirements, skipping`
                        )
                    );
                    continue;
                }

                apiVersions.push(api);
            }
        } catch (error) {
            console.log(chalk.red(`[Requirements] ${folder}: ${error}`));
            errorsDetected = true;
            continue;
        }

        const versions: RequirementsVersionInfo[] = [];

        for (const api of apiVersions) {
            const file = `${dir}/requirements-${api.version}.yaml`;
            const existing = await readTextIfExists(file);
            versions.push({
                year: Number(api.version),
                versionId: Number(api.versionId),
                effective: api.versionEffectiveDt || undefined,
                expires: api.versionExpiryDt || undefined,
            });

            const { yaml, hash } = apiRequirementsToYaml(api, existing, file);

            if (existing && existingHash(existing) === hash) {
                unchanged += 1;
            } else {
                await writeFile(file, yaml);
                console.log(
                    existing
                        ? chalk.cyan(
                              `[Requirements] ${folder} ${api.version}: changed upstream, review with git diff ${file}`
                          )
                        : chalk.green(
                              `[Requirements] ${folder} ${api.version}: new`
                          )
                );
            }
        }

        versions.sort((a, b) => b.year - a.year);
        await writeIfChanged(
            `${dir}/versions.yaml`,
            '# AUTO: Generated by download-updates.ts from the Scouting America API\n' +
                dump(versions, { indent: 4, noRefs: true })
        );

        // Files for versions the API no longer has are kept, but mentioned
        const years = new Set(versions.map(version => String(version.year)));

        for (const file of await readdir(dir)) {
            const match = file.match(/^requirements-(\d+)\.yaml$/);

            if (match && !years.has(match[1])) {
                console.log(
                    chalk.yellow(
                        `[Requirements] ${folder}: ${file} is not in the API anymore`
                    )
                );
            }
        }
    }

    console.log(`[Requirements] ${unchanged} versions unchanged`);
}

const debugDownloadMeritBadges = debug('downloadMeritBadges');
async function downloadMeritBadges(updated: UpdatedSingle, args: Args) {
    async function fetchMeritBadge(linkResolved: string, linkText: string) {
        let badgeName = safeName(linkText);
        debugDownloadMeritBadges(
            'Processing merit badge "%s" with URL %s',
            badgeName,
            linkResolved
        );

        if (
            args['--filter'] &&
            !badgeName.match(new RegExp(args['--filter']))
        ) {
            debugDownloadMeritBadges(
                'Skipping merit badge "%s" due to filter "%s"',
                badgeName,
                args['--filter']
            );
            return;
        }

        // Load the merit badge page
        console.log(`[Requirements] ${badgeName}: ${linkResolved}`);
        const dest = `src/data/merit-badges/${badgeName}/${badgeName}.html.orig`;

        // .mb-requirement-container works for most merit badges, but
        // "small-boat-sailing" is slightly different. Possibly others.
        await saveHtml(linkResolved, dest, ':has(> .mb-requirement-container)');

        // Download the pamphlet
        debugDownloadMeritBadges('Looking for pamphlet link on %s', linkResolved);
        const links = await getHtmlDom(
            linkResolved,
            '.mb-scoutshop-pamphlet a[href*=".pdf"]'
        );

        if (links.length > 1) {
            console.log(
                chalk.red(`Multiple pamphlet links found for ${badgeName}:`)
            );
            console.log(
                links.map(link => (link as unknown as HTMLElement).outerHTML)
            );
            errorsDetected = true;
            return;
        }

        if (links.length > 0) {
            debugDownloadMeritBadges(
                'Pamphlet link found for %s, resolving URL',
                badgeName
            );
            const pamphletUrl = await resolveUrl(links[0], linkResolved);
            console.log(`[Pamphlet] ${badgeName}: ${pamphletUrl}`);
            const pamphletDest = `download/${badgeName}-pamphlet.pdf`;
            await saveBinaryFile(pamphletUrl.toString(), pamphletDest);
        }

        updated[badgeName] = Date.now();
    }

    heading('Merit Badges');

    if (args['--filter']) {
        console.log(
            chalk.yellow(
                'NOT REMOVING OLD FILES - Merit badges are being filtered'
            )
        );
    } else {
        debugDownloadMeritBadges('No filter applied, removing old files');
        for await (const file of glob('src/data/merit-badges/*/*.html.orig')) {
            // Safety check to delete only the original HTML that relates to the
            // one merit badge.
            const parts = file.split('/');

            if (`${parts[3]}.html.orig` === parts[4]) {
                debugDownloadMeritBadges('Removing old file: %s', file);
                await unlink(file);
            }
        }
    }

    debugDownloadMeritBadges(
        'Fetching merit badge index from %s',
        'https://www.scouting.org/skills/merit-badges/all/'
    );
    subheading(`Fetching merit badge index`);
    const indexUrl = 'https://www.scouting.org/skills/merit-badges/all/';
    const links = await getHtmlDom(
        indexUrl,
        '.mb-cards-grid article .mb-card-name a'
    );

    // Resolve all links
    const resolvedLinks: [string, string][] = [];

    for (const link of links) {
        const url = await resolveUrl(link, driver.url);
        const text = await link.getText();
        resolvedLinks.push([url, text]);
    }

    for (const link of resolvedLinks) {
        await fetchMeritBadge(link[0], link[1]);
    }

    await downloadMeritBadgeRequirements(args);
}

const debugDownloadList = debug('downloadList');
async function downloadList(
    updated: UpdatedSingle,
    updatedPrefix: string,
    list: DownloadableListItem[]
) {
    debugDownloadList(
        'Downloading list of %d items for prefix "%s"',
        list.length,
        updatedPrefix
    );
    for (const item of list) {
        debugDownloadList(
            'Processing item with key "%s" and URL %s',
            item.key,
            item.url
        );
        if (item.dest.match('.html.orig')) {
            debugDownloadList(
                'Item is an HTML file, saving HTML from %s to %s using selector "%s"',
                item.url,
                item.dest,
                item.selector
            );
            console.log(`${item.key}: ${item.url}`);
            updated[item.key] = Date.now();
            await saveHtml(item.url, item.dest, item.selector || 'html');

            return;
        }

        debugDownloadList(
            'Item is a binary file, looking for links on %s using selector "%s"',
            item.url,
            item.selector
        );
        const links = await getHtmlDom(item.url, item.selector || 'html');

        if (links.length !== 1) {
            for (const link of links) {
                console.log(await link.getOuterHtml());
            }
            throw new Error(
                `Expected 1 link and found ${links.length}: ${item.url} ${item.selector}`
            );
        }

        debugDownloadList('Resolving URL for item with key "%s"', item.key);
        const url = await resolveUrl(links[0], driver.url);
        console.log(`${item.key}: ${url}`);
        updated[item.key] = Date.now();
        await saveBinaryFile(url, item.dest);
    }
}

const debugDownloadOtherAwards = debug('downloadOtherAwards');
async function downloadOtherAwards(updated: UpdatedSingle) {
    debugDownloadOtherAwards('Downloading other awards');
    heading('Other Awards');
    await downloadList(updated, 'other-awards', [
        {
            key: '50-miler',
            url: 'https://www.scouting.org/awards/awards-central/50-miler/',
            dest: 'download/50-miler.pdf',
            selector: 'a[href*=pdf]',
        },
        {
            key: 'aquatics-guide',
            url: 'https://www.scouting.org/awards/awards-central/boardsailing/',
            dest: 'download/aquatics-guide.pdf',
            selector: 'a[href*=pdf]',
        },
        {
            key: 'conservation-good-turn-award',
            url: 'https://www.scouting.org/outdoor-programs/conservation-and-environment/conservation-good-turn/',
            dest: 'src/data/other-awards/conservation-good-turn-award/conservation-good-turn-award.html.orig',
            selector: '[data-id="bf81f70"]',
        },
        {
            key: 'complete-angler',
            url: 'https://www.scouting.org/awards/awards-central/',
            dest: 'download/complete-angler.pdf',
            selector: 'a[href*=Angler]',
        },
        {
            key: 'totin-chip',
            url: 'https://www.scouting.org/awards/awards-central/totin-chip/',
            dest: 'src/data/other-awards/totin-chip/totin-chip.html.orig',
            selector: '[data-id="7627899f"]',
        },
    ]);
}

const debugDownloadScoutRanks = debug('downloadScoutRanks');
async function downloadScoutRanks(updated: UpdatedSingle) {
    debugDownloadScoutRanks('Downloading Scout ranks');
    const url =
        'https://www.scouting.org/programs/scouts-bsa/advancement-and-awards/';
    heading('Scout Ranks');
    await downloadList(updated, 'scout-ranks', [
        {
            key: 'scout',
            url,
            dest: 'download/scout.pdf',
            selector: 'li:nth-child(3) a[href*="Scout-Rank" i][href*=".pdf"]:nth-child(1)',
        },
        {
            key: 'tenderfoot',
            url,
            dest: 'download/tenderfoot.pdf',
            selector: 'li:nth-child(4) a[href*="Tenderfoot-Rank" i][href*=".pdf"]:nth-child(1)'
        },
        {
            key: 'second-class',
            url,
            dest: 'download/second-class.pdf',
            selector:
                'li:nth-child(5) a[href*="Second-Class" i][href*=".pdf"]:nth-child(1)'
        },
        {
            key: 'first-class',
            url,
            dest: 'download/first-class.pdf',
            selector: 'li:nth-child(6) a[href*="First-Class" i][href*=".pdf"]:nth-child(1)'
        },
        {
            key: 'star',
            url,
            dest: 'download/star.pdf',
            selector: 'li:nth-child(8) a[href*="Star-Rank" i][href*=".pdf"]:nth-child(1)'
        },
        {
            key: 'life',
            url,
            dest: 'download/life.pdf',
            selector: 'li:nth-child(9) a[href*="Life-Rank" i][href*=".pdf"]:nth-child(1)'
        },
        // {
        //     key: 'eagle',
        //     url,
        //     dest: 'download/eagle.pdf',
        //     selector: 'li:nth-child(10) a[href*="Eagle-Rank" i][href*=".pdf"]:nth-child(1)'
        // },
        {
            key: 'eagle-palms',
            url,
            dest: 'download/eagle-palms.pdf',
            selector: 'li:nth-child(11) a[href*="Eagle-Palm" i][href*=".pdf"]:nth-child(1)'
        },
        // {
        //     key: 'eagle-palms',
        //     url,
        //     dest: 'download/eagle-palms.pdf',
        //     selector: 'li:nth-child(12) a[href*="Eagle-Palm" i][href*=".pdf"]:nth-child(1)'
        // },
        {
            key: 'alternative-requirements',
            url,
            dest: 'download/alternative-requirements.pdf',
            selector:
                'li:nth-child(7) a[href*="Alternate-Requirements" i][href*=".pdf"]:nth-child(1)'
        },
        // {
        //     key: 'eagle-alternative-requirements',
        //     url,
        //     dest: 'download/eagle-alternative-requirements.pdf',
        //     selector:
        //         'li:nth-child(11) a[href*="Eagle-Scout-Rank-Alternative-Requirements" i][href*=".pdf"]:nth-child(1)'
        // },
        {
            key: 'eagle-alternative-requirements',
            url,
            dest: 'download/eagle-alternative-requirements.pdf',
            selector:
                'li:nth-child(10) a[href*="Eagle-Scout-Rank-Alternative-Requirements" i][href*=".pdf"]:nth-child(1)'
        },
    ]);
}

const debugDownloadTestLab = debug('downloadTestLab');
async function downloadTestLab(updated: UpdatedSingle, args: Args) {
    async function fetchTestLab(linkResolved: string, linkText: string) {
        const name = safeName(linkText);
        console.log(`[Requirements] ${name}: ${linkResolved}`);
        const dest = `src/data/test-labs/${name}/${name}.html.orig`;
        await saveHtml(linkResolved, dest, '#page .e-con-inner');
        updated[name] = Date.now();
    }

    heading('Test Lab');

    subheading(`Fetching index`);
    debugDownloadTestLab('Downloading Test Lab index');
    const indexUrl = 'https://www.scouting.org/skills/merit-badges/test-lab/';
    await downloadList(updated, 'test-labs', [
        {
            key: 'test-labs',
            url: indexUrl,
            dest: 'src/data/test-labs/test-lab.html.orig',
            selector: '[data-id="3b0c127"]',
        },
    ]);

    debugDownloadTestLab(
        'Retrieving list of links to individual Test Lab pages from index page'
    );
    const links = await getHtmlDom(indexUrl, '[data-id="8f1ed05"] > div:not(.elementor-hidden-desktop.elementor-hidden-tablet.elementor-hidden-mobile) a');

    // Resolve all links
    const resolvedLinks: [string, string][] = [];

    for (const link of links) {
        const url = await resolveUrl(link, driver.url);
        const text = await link.getText();
        resolvedLinks.push([url, text]);
    }

    debugDownloadTestLab('Found %d Test Lab links on index page', links.length);

    for (const link of resolvedLinks) {
        debugDownloadTestLab('Processing Test Lab link');
        await fetchTestLab(link[0], link[1]);
    }
}

const debugMain = debug('main');
async function main() {
    debugMain('Parsing command-line arguments');
    const args = neodoc.run(help(), {
        laxPlacement: true,
    });

    const scriptDir = path.dirname(new URL(import.meta.url).pathname);
    process.chdir(scriptDir);

    let errors = false;
    debugMain('Starting browser');

    // Launching Chrome will change the debug flags
    // This is because of lighthouse-logger overriding the debug settings
    const saved = process.env.DEBUG;
    (debug as any).save();
    const saved2 = process.env.DEBUG || saved;
    await driver.start();
    (debug as any).save();
    const saved3 = process.env.DEBUG;
    const combined = [saved2, saved3].filter(Boolean).join(',');
    console.log(combined);
    debug.enable(combined);

    debugMain('Browser started');
    await driver.get('https://www.scouting.org/', { bypassCloudflare: true });

    for (const target of args.TARGET) {
        let found = false;

        for (const item of downloadables) {
            if (item.key === target) {
                found = true;
            }
        }

        if (target === 'all') {
            found = true;
        }

        if (!found) {
            console.error('Unable to find target:', target);
            errors = true;
        }
    }

    debugMain('Targets have been verified');

    if (!errors) {
        debugMain('Reading updated.json');
        const updatedAll = (await readJson(
            'src/data/updated.json'
        )) as UpdatedAll;
        for (const item of downloadables) {
            if (args.TARGET.includes(item.key) || args.TARGET.includes('all')) {
                if (!updatedAll[item.key]) {
                    updatedAll[item.key] = {};
                }

                debugMain(
                    'Processing target "%s" with key "%s"',
                    item.desc,
                    item.key
                );
                await item.fn(updatedAll[item.key], args);
                debugMain(
                    'Finished processing target "%s", writing updated.json',
                    item.desc
                );
                await writeJson('src/data/updated.json', updatedAll);
            }
        }
    }

    if (errorsDetected) {
        console.error(chalk.red('Errors were detected during processing.'));
        process.exit(1);
    }

    driver.close();
}

// Only run when called directly, so the API download can be imported
if (import.meta.main) {
    main();
}

export { downloadMeritBadgeRequirements };
