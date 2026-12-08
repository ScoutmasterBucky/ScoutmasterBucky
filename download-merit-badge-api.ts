#!/usr/bin/env bun

// Downloads every merit badge, every version of its requirements, and its
// 200px image from the Scouting America advancements API. None of these
// endpoints need a login. Then it looks for badges and versions that the API
// will serve but does not list.
//
// Endpoints (found in a HAR capture of advancements.scouting.org):
//
//   GET /advancements/v2/meritBadges?status=all
//       Every badge, discontinued ones too, with all of their versions. The
//       default (same as status=active) lists only active badges and only
//       their current version. status=inactive lists only old versions.
//   GET /advancements/v2/meritBadges/{badgeId}
//       One badge and its versions. 400 "Merit Badge is not found" if missing.
//   GET /advancements/meritBadges/{badgeId}/requirements[?versionId={id}]
//       Requirements for one version, or the current one without versionId.
//       404 "Merit Badge not found ..." when the badge does not exist.
//       404 "Unable to find the versionId for the given meritBadgeId ..." when
//       the version is not one of that badge's (or does not exist at all).
//   https://d1kn0x9vzr5n76.cloudfront.net/images/meritbadges/{badgeId}_200.png
//       Badge image (there are also _50 and _100). 403 when there is none.
//
// Version IDs are one sequence for all merit badges (ranks, awards and
// adventures each have their own), so no two badges share a version ID. A gap
// in the sequence is a version that was deleted or is hidden. The API can't
// look up a version without its badge (those endpoints need a login), so the
// scan tries every gap against every badge.

import chalk from 'chalk';
import debug from 'debug';
import neodoc from 'neodoc';
import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const API_BASE = 'https://api.scouting.org/advancements';
const IMAGE_BASE = 'https://d1kn0x9vzr5n76.cloudfront.net/images/meritbadges';
const LIST_URL = `${API_BASE}/v2/meritBadges?status=all`;
const MAX_ATTEMPTS = 4;
const BADGE_NOT_FOUND = /Merit Badge (is )?not found/i;
const VERSION_NOT_FOUND = /Unable to find the versionId/i;

interface Args {
    '--dest': string;
    '--filter'?: string;
    '--skip-download'?: boolean;
    '--skip-scan'?: boolean;
    '--rescan'?: boolean;
    '--lookahead': string | number;
    '--concurrency': string | number;
}

interface ApiVersion {
    versionId: string;
    version: string;
    versionEffectiveDt: string;
    versionExpiryDt: string;
}

interface ApiBadge {
    id: number;
    name: string;
    dateDiscontinued: string;
    imageUrl200: string;
    versions: ApiVersion[];
}

interface ApiRequirements extends ApiVersion {
    meritBadgeId: string;
    meritBadgeName: string;
    imageUrl200: string;
}

interface ApiResponse<T> {
    status: number;
    data?: T;
    bytes?: Buffer;
    error?: string;
}

interface Badge {
    id: number;
    name: string;
    listed: boolean;
    listEntry?: ApiBadge;
    detail?: ApiBadge;
}

// Where a version was seen: the status=all list, the badge's own detail
// endpoint, the badge's current requirements, or the version scan
type VersionSource = 'list' | 'detail' | 'current' | 'scan';

interface Version {
    versionId: number;
    badgeId: number;
    badgeName: string;
    version: string;
    effective: string;
    expiry: string;
    sources: VersionSource[];
    file?: string;
}

interface Finding {
    kind: string;
    message: string;
}

// Version ID -> badge IDs that said the version is not theirs. Only gaps below
// the highest known version ID are kept, since those IDs were already handed
// out when they were checked.
type ScanCache = Record<string, number[]>;

const badges = new Map<number, Badge>();
const versions = new Map<string, Version>(); // key is `${badgeId}:${versionId}`
const findings: Finding[] = [];
const files = { added: [] as string[], changed: [] as string[], same: 0 };
const gapReport: string[] = [];
let dest = '';
let concurrency = 8;
let requestCount = 0;

function help() {
    return `Usage:
    download-merit-badge-api [OPTIONS]

Downloads all merit badges, all versions of their requirements and their
images from api.scouting.org, then scans for unlisted badges and versions.

Options:
    --help              Show this help message
    --dest=DIR          Where to save files [default: download/scouting-api]
    --filter=REGEXP     Only download badges whose name matches (the scan still
                        covers every badge)
    --skip-download     Only save the badge list and run the scan
    --skip-scan         Don't look for unlisted badges and versions
    --rescan            Recheck version gaps that an earlier scan found empty
    --lookahead=N       How many IDs past the highest badge ID and version ID
                        to try [default: 25]
    --concurrency=N     How many requests to make at once [default: 8]

Set DEBUG=request to see every request.`;
}

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function range(start: number, end: number) {
    const result: number[] = [];

    for (let i = start; i <= end; i += 1) {
        result.push(i);
    }

    return result;
}

function compactRange(numbers: number[]) {
    const sorted = [...numbers].sort((a, b) => a - b);
    const parts: string[] = [];
    let i = 0;

    while (i < sorted.length) {
        let j = i;

        while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) {
            j += 1;
        }

        parts.push(
            j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i])
        );
        i = j + 1;
    }

    return parts.join(', ');
}

function finding(kind: string, message: string) {
    findings.push({ kind, message });
    console.log(chalk.yellow(`  ! ${message}`));
}

function heading(message: string) {
    console.log(chalk.inverse(`--- ${message} ---`));
}

const debugRequest = debug('request');
async function request<T>(
    url: string,
    binary = false
): Promise<ApiResponse<T>> {
    for (let attempt = 1; ; attempt += 1) {
        let response: Response;
        let bytes: Buffer;

        try {
            requestCount += 1;
            debugRequest('GET %s', url);
            response = await fetch(url, {
                headers: { Accept: binary ? '*/*' : 'application/json' },
            });
            bytes = Buffer.from(await response.arrayBuffer());
        } catch (error) {
            if (attempt >= MAX_ATTEMPTS) {
                throw error;
            }

            debugRequest('%s, retrying %s', error, url);
            await sleep(attempt * 2000);
            continue;
        }

        if (
            (response.status === 429 || response.status >= 500) &&
            attempt < MAX_ATTEMPTS
        ) {
            debugRequest('HTTP %d, retrying %s', response.status, url);
            await sleep(attempt * 2000);
            continue;
        }

        debugRequest('HTTP %d for %s', response.status, url);

        if (!response.ok) {
            return { status: response.status, error: errorText(bytes) };
        }

        if (binary) {
            return { status: response.status, bytes };
        }

        return { status: response.status, data: JSON.parse(bytes.toString()) };
    }
}

function errorText(bytes: Buffer) {
    const text = bytes.toString();

    try {
        const body = JSON.parse(text);

        if (body?.errorDesc) {
            return String(body.errorDesc);
        }
    } catch {
        // Not JSON, so use the text
    }

    return text.slice(0, 200).trim();
}

// Runs fn over every item, at most `concurrency` at a time
async function pool<T>(items: T[], fn: (item: T) => Promise<void>) {
    let next = 0;
    const workers = range(1, Math.min(concurrency, items.length)).map(
        async () => {
            while (next < items.length) {
                const item = items[next];
                next += 1;
                await fn(item);
            }
        }
    );
    await Promise.all(workers);
}

function json(data: unknown) {
    return `${JSON.stringify(data, null, 4)}\n`;
}

// Writes the file only when its content changed, keeping track of what did
async function save(file: string, content: Buffer | string) {
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
    const relative = path.relative(dest, file);
    let old: Buffer | undefined;

    try {
        old = await readFile(file);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            throw error;
        }
    }

    if (old?.equals(buffer)) {
        files.same += 1;

        return;
    }

    (old ? files.changed : files.added).push(relative);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, buffer);
}

function badgeDir(badgeId: number) {
    return path.join(dest, 'merit-badges', String(badgeId));
}

function versionFile(badgeId: number, version: string, versionId: number) {
    const label = (version || 'unknown').replace(/[^A-Za-z0-9.-]+/g, '-');

    return path.join(badgeDir(badgeId), `${label}-v${versionId}.json`);
}

function noteVersion(badge: Badge, info: ApiVersion, source?: VersionSource) {
    const versionId = Number(info.versionId);
    const key = `${badge.id}:${versionId}`;
    let version = versions.get(key);

    if (!version) {
        version = {
            versionId,
            badgeId: badge.id,
            badgeName: badge.name,
            version: info.version,
            effective: info.versionEffectiveDt,
            expiry: info.versionExpiryDt,
            sources: [],
        };
        versions.set(key, version);
    }

    if (source && !version.sources.includes(source)) {
        version.sources.push(source);
    }

    return version;
}

function versionIdsFor(badgeId: number, source?: VersionSource) {
    const result = new Set<number>();

    for (const version of versions.values()) {
        if (
            version.badgeId === badgeId &&
            (!source || version.sources.includes(source))
        ) {
            result.add(version.versionId);
        }
    }

    return result;
}

function describe(badge: Badge) {
    return `${badge.id} ${badge.name}`;
}

async function saveRequirements(
    badge: Badge,
    data: ApiRequirements,
    source?: VersionSource
) {
    const version = noteVersion(badge, data, source);
    const file = versionFile(badge.id, data.version, version.versionId);
    version.file = path.relative(dest, file);
    await save(file, json(data));
}

async function downloadList() {
    heading('Badge list');
    const response = await request<{ meritBadges: ApiBadge[] }>(LIST_URL);

    if (!response.data) {
        throw new Error(`HTTP ${response.status} for ${LIST_URL}: ${response.error}`);
    }

    await save(path.join(dest, 'merit-badges-all.json'), json(response.data));

    for (const entry of response.data.meritBadges) {
        const badge: Badge = {
            id: Number(entry.id),
            name: entry.name,
            listed: true,
            listEntry: entry,
        };
        badges.set(badge.id, badge);

        for (const version of entry.versions ?? []) {
            noteVersion(badge, version, 'list');
        }
    }

    console.log(
        `${badges.size} badges with ${versions.size} versions in the list`
    );
}

async function downloadBadge(badge: Badge) {
    const dir = badgeDir(badge.id);

    // The badge's own page, which could list versions the list doesn't
    const detail = await request<ApiBadge>(
        `${API_BASE}/v2/meritBadges/${badge.id}`
    );

    if (detail.data) {
        badge.detail = detail.data;
        await save(path.join(dir, 'badge.json'), json(detail.data));

        for (const version of detail.data.versions ?? []) {
            noteVersion(badge, version, 'detail');
        }
    } else if (badge.listed) {
        finding(
            'detail-missing',
            `${describe(badge)} is listed, but its details give HTTP ${detail.status}: ${detail.error}`
        );
    }

    if (badge.listed && badge.detail) {
        const fromList = versionIdsFor(badge.id, 'list');
        const fromDetail = versionIdsFor(badge.id, 'detail');
        const onlyList = [...fromList].filter((id) => !fromDetail.has(id));
        const onlyDetail = [...fromDetail].filter((id) => !fromList.has(id));

        if (onlyList.length) {
            finding(
                'detail-differs',
                `${describe(badge)}: versions ${onlyList.join(', ')} are in the list but not the badge's details`
            );
        }

        if (onlyDetail.length) {
            finding(
                'detail-differs',
                `${describe(badge)}: versions ${onlyDetail.join(', ')} are in the badge's details but not the list`
            );
        }
    }

    // The current version, which might not be listed anywhere
    const knownBefore = versionIdsFor(badge.id);
    const current = await request<ApiRequirements>(
        `${API_BASE}/meritBadges/${badge.id}/requirements`
    );
    let currentId: number | undefined;

    if (current.data) {
        currentId = Number(current.data.versionId);

        if (!knownBefore.has(currentId)) {
            finding(
                'unlisted-current',
                `${describe(badge)}: current version ${current.data.version} (v${currentId}) is not listed`
            );
        }

        await saveRequirements(badge, current.data, 'current');
    } else if (badge.listed && !badge.listEntry?.dateDiscontinued) {
        finding(
            'no-current',
            `${describe(badge)} has no current version: HTTP ${current.status}: ${current.error}`
        );
    }

    for (const versionId of [...knownBefore].sort((a, b) => a - b)) {
        if (versionId === currentId) {
            continue;
        }

        const response = await request<ApiRequirements>(
            `${API_BASE}/meritBadges/${badge.id}/requirements?versionId=${versionId}`
        );

        if (!response.data) {
            finding(
                'version-missing',
                `${describe(badge)}: listed version v${versionId} gives HTTP ${response.status}: ${response.error}`
            );
        } else if (Number(response.data.versionId) !== versionId) {
            finding(
                'version-mismatch',
                `${describe(badge)}: asked for v${versionId} and got v${response.data.versionId}`
            );
        } else {
            await saveRequirements(badge, response.data);
        }
    }

    const imageUrl =
        badge.detail?.imageUrl200 ||
        badge.listEntry?.imageUrl200 ||
        `${IMAGE_BASE}/${badge.id}_200.png`;
    const image = await request(imageUrl, true);

    if (image.bytes) {
        await save(
            path.join(dir, path.basename(new URL(imageUrl).pathname)),
            image.bytes
        );
    } else {
        finding(
            'image-missing',
            `${describe(badge)}: no image at ${imageUrl} (HTTP ${image.status})`
        );
    }
}

async function downloadBadges(filter?: RegExp) {
    heading('Badges, versions and images');
    const selected = [...badges.values()].filter(
        (badge) => !filter || filter.test(badge.name)
    );
    let done = 0;

    await pool(selected, async (badge) => {
        await downloadBadge(badge);
        done += 1;

        if (done % 25 === 0 || done === selected.length) {
            console.log(`${done} of ${selected.length} badges`);
        }
    });
}

// Tries badge IDs that aren't in the list. A badge exists if any endpoint
// answers with something other than "not found".
async function scanBadgeIds(lookahead: number) {
    heading('Scanning for unlisted badges');
    const maxId = Math.max(...badges.keys());
    const ids = range(1, maxId + lookahead).filter((id) => !badges.has(id));
    console.log(`Trying badge IDs ${compactRange(ids)}`);
    const found: Badge[] = [];

    await pool(ids, async (id) => {
        const requirements = await request<ApiRequirements>(
            `${API_BASE}/meritBadges/${id}/requirements`
        );
        const detail = await request<ApiBadge>(`${API_BASE}/v2/meritBadges/${id}`);
        const image = await request(`${IMAGE_BASE}/${id}_200.png`, true);
        const clues: string[] = [];

        if (requirements.data) {
            clues.push(
                `requirements for ${requirements.data.version} (v${requirements.data.versionId})`
            );
        } else if (!BADGE_NOT_FOUND.test(requirements.error ?? '')) {
            clues.push(
                `requirements gives HTTP ${requirements.status}: ${requirements.error}`
            );
        }

        if (detail.data) {
            clues.push('badge details');
        } else if (!BADGE_NOT_FOUND.test(detail.error ?? '')) {
            clues.push(`details give HTTP ${detail.status}: ${detail.error}`);
        }

        if (image.bytes) {
            clues.push('an image');
        }

        if (clues.length) {
            const badge: Badge = {
                id,
                name:
                    detail.data?.name ||
                    requirements.data?.meritBadgeName ||
                    `Unknown badge ${id}`,
                listed: false,
                detail: detail.data,
            };
            found.push(badge);
            finding(
                'unlisted-badge',
                `Badge ${describe(badge)} is not listed but has ${clues.join(', ')}`
            );
        }
    });

    for (const badge of found) {
        badges.set(badge.id, badge);
    }

    if (!found.length) {
        console.log('None found');
    }
}

async function readCache(file: string): Promise<ScanCache> {
    try {
        return JSON.parse((await readFile(file)).toString());
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return {};
        }

        throw error;
    }
}

async function writeCache(file: string, cache: ScanCache) {
    // One line per version ID keeps this readable
    const lines = Object.keys(cache)
        .sort((a, b) => Number(a) - Number(b))
        .map(
            (key) =>
                `    "${key}": [${[...cache[key]].sort((a, b) => a - b).join(', ')}]`
        );
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `{\n${lines.join(',\n')}\n}\n`);
}

// Tries every version ID that isn't known (gaps, plus some past the highest)
// against every badge. It keeps going after a hit so a version that two
// badges accept would show up.
async function scanVersionIds(lookahead: number, rescan: boolean) {
    heading('Scanning for unlisted versions');
    const cacheFile = path.join(dest, 'scan-cache.json');
    const cache = rescan ? {} : await readCache(cacheFile);
    const known = new Set([...versions.values()].map((v) => v.versionId));
    const maxKnown = Math.max(...known);
    const candidates = range(1, maxKnown + lookahead).filter(
        (id) => !known.has(id)
    );
    const badgeIds = [...badges.keys()].sort((a, b) => a - b);
    const pairs: [number, number][] = [];
    let skipped = 0;

    for (const versionId of candidates) {
        const checked = new Set(cache[versionId] ?? []);

        for (const badgeId of badgeIds) {
            if (checked.has(badgeId)) {
                skipped += 1;
            } else {
                pairs.push([versionId, badgeId]);
            }
        }
    }

    console.log(
        `Highest known version ID is ${maxKnown}. Trying ${compactRange(candidates)} against ${badgeIds.length} badges.`
    );
    console.log(
        `${pairs.length} requests${skipped ? `, ${skipped} skipped because an earlier scan checked them (use --rescan to redo)` : ''}`
    );
    const hits = new Map<number, number[]>();
    const odd = new Set<number>();
    let done = 0;

    await pool(pairs, async ([versionId, badgeId]) => {
        const badge = badges.get(badgeId)!;
        const response = await request<ApiRequirements>(
            `${API_BASE}/meritBadges/${badgeId}/requirements?versionId=${versionId}`
        );

        if (response.data) {
            if (Number(response.data.versionId) === versionId) {
                hits.set(versionId, [...(hits.get(versionId) ?? []), badgeId]);
                finding(
                    'unlisted-version',
                    `${describe(badge)}: found unlisted version ${response.data.version} (v${versionId}), effective ${response.data.versionEffectiveDt || 'unknown'}`
                );
                await saveRequirements(badge, response.data, 'scan');
            } else {
                odd.add(versionId);
                finding(
                    'version-mismatch',
                    `${describe(badge)}: asked for v${versionId} and got v${response.data.versionId}`
                );
            }
        } else if (VERSION_NOT_FOUND.test(response.error ?? '')) {
            if (versionId <= maxKnown) {
                cache[versionId] = [...(cache[versionId] ?? []), badgeId];
            }
        } else {
            odd.add(versionId);
            finding(
                'scan-error',
                `${describe(badge)} v${versionId}: HTTP ${response.status}: ${response.error}`
            );
        }

        done += 1;

        if (done % 500 === 0 || done === pairs.length) {
            console.log(`${done} of ${pairs.length}`);
            await writeCache(cacheFile, cache);
        }
    });

    await writeCache(cacheFile, cache);

    for (const [versionId, badgeIds] of hits) {
        if (badgeIds.length > 1) {
            finding(
                'shared-version',
                `Version ID ${versionId} is accepted by more than one badge: ${badgeIds.join(', ')}`
            );
        }
    }

    const empty = candidates.filter((id) => !hits.has(id) && !odd.has(id));
    gapReport.push(
        `Highest known version ID: ${maxKnown}. Tried ${candidates.length} unknown IDs up to ${maxKnown + lookahead} against all ${badgeIds.length} badges.`,
        '',
        `- Found: ${hits.size ? compactRange([...hits.keys()]) : 'none'}`,
        `- No badge accepts: ${empty.length ? compactRange(empty) : 'none'}`
    );

    if (odd.size) {
        gapReport.push(`- Unexpected answers: ${compactRange([...odd])}`);
    }
}

function sortedVersions() {
    return [...versions.values()].sort(
        (a, b) => a.versionId - b.versionId || a.badgeId - b.badgeId
    );
}

async function writeSummary(scanned: boolean) {
    heading('Summary');
    const list = sortedVersions();
    await save(path.join(dest, 'versions.json'), json(list));
    // Requests finish in any order, so sort to keep the files stable
    const sortedFindings = [...findings].sort(
        (a, b) =>
            a.kind.localeCompare(b.kind) || a.message.localeCompare(b.message)
    );
    await save(path.join(dest, 'findings.json'), json(sortedFindings));

    // Two badges claiming one version ID
    const byId = new Map<number, Version[]>();

    for (const version of list) {
        byId.set(version.versionId, [...(byId.get(version.versionId) ?? []), version]);
    }

    const shared = [...byId.values()].filter((group) => group.length > 1);
    const listed = [...badges.values()].filter((badge) => badge.listed);
    const discontinued = listed.filter((b) => b.listEntry?.dateDiscontinued);
    const lines = [
        '# Merit badges from the Scouting America API',
        '',
        `Downloaded ${new Date().toISOString().slice(0, 10)} from <${LIST_URL}> by \`download-merit-badge-api.ts\`.`,
        '',
        `- ${listed.length} badges listed (${listed.length - discontinued.length} active, ${discontinued.length} discontinued), ${badges.size - listed.length} unlisted found`,
        `- ${list.length} versions known, IDs ${list[0]?.versionId}-${list[list.length - 1]?.versionId}`,
        `- Version IDs shared by more than one badge: ${shared.length ? shared.map((g) => g[0].versionId).join(', ') : 'none'}`,
        '',
        '## Findings',
        '',
    ];

    if (findings.length) {
        for (const item of sortedFindings) {
            lines.push(`- **${item.kind}**: ${item.message}`);
        }
    } else {
        lines.push(
            scanned
                ? 'Nothing unusual.'
                : 'Nothing unusual (the scan was skipped).'
        );
    }

    if (gapReport.length) {
        lines.push('', '## Version ID gaps', '', ...gapReport);
    }

    lines.push(
        '',
        '## Badges',
        '',
        'Unlisted versions are in bold.',
        '',
        '| ID | Name | Versions |',
        '| --- | --- | --- |'
    );

    for (const badge of [...badges.values()].sort((a, b) =>
        a.name.localeCompare(b.name)
    )) {
        const badgeVersions = list
            .filter((v) => v.badgeId === badge.id)
            .sort((a, b) => b.versionId - a.versionId)
            .map((v) => {
                const text = `${v.version} v${v.versionId}`;
                const listedVersion =
                    v.sources.includes('list') || v.sources.includes('detail');

                return listedVersion ? text : `**${text}**`;
            });
        let name = badge.name.replace(/\s+/g, ' ');

        if (!badge.listed) {
            name += ' (unlisted)';
        } else if (badge.listEntry?.dateDiscontinued) {
            name += ` (discontinued ${badge.listEntry.dateDiscontinued})`;
        }

        lines.push(
            `| [${badge.id}](merit-badges/${badge.id}/) | ${name} | ${badgeVersions.join(', ')} |`
        );
    }

    await save(path.join(dest, 'report.md'), `${lines.join('\n')}\n`);

    console.log(
        `${requestCount} requests. Files: ${files.added.length} new, ${files.changed.length} changed, ${files.same} unchanged.`
    );

    for (const file of files.added) {
        console.log(chalk.green(`  new      ${file}`));
    }

    for (const file of files.changed) {
        console.log(chalk.cyan(`  changed  ${file}`));
    }

    console.log(
        findings.length
            ? chalk.yellow(`${findings.length} findings, see report.md`)
            : 'No findings'
    );
    console.log(`Saved to ${dest}`);
}

async function main() {
    const args: Args = neodoc.run(help(), { laxPlacement: true });
    const scriptDir = path.dirname(new URL(import.meta.url).pathname);
    dest = path.resolve(scriptDir, args['--dest']);
    concurrency = Math.max(1, Number(args['--concurrency']) || 1);
    const lookahead = Math.max(0, Number(args['--lookahead']) || 0);
    const filter = args['--filter']
        ? new RegExp(args['--filter'], 'i')
        : undefined;

    await downloadList();

    if (!args['--skip-scan']) {
        await scanBadgeIds(lookahead);
    }

    if (!args['--skip-download']) {
        await downloadBadges(filter);
    }

    if (!args['--skip-scan']) {
        await scanVersionIds(lookahead, !!args['--rescan']);
    }

    await writeSummary(!args['--skip-scan']);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
