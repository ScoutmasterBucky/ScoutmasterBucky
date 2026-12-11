/**
 * Turns Scoutbook responses into the choices on the setup steps:
 * registration, merit badge and requirements version. Some of these shapes
 * are only partly documented, so each helper searches for the fields it
 * needs instead of assuming an exact layout.
 */

export interface Registration {
    key: string;
    label: string;
}

export interface CounselorBadge {
    id: string;
    name: string;
    active: boolean;
}

export interface BadgeVersion {
    versionId: string;
    year: string;
    label: string;
    current: boolean;
}

export interface LinkedSummary {
    total: number;
    /** Started badges, by requirements version. */
    byVersion: { versionId: string; year: string; count: number }[];
    /** Linked, but the badge isn't started, so it's on no version yet. */
    notStarted: number;
}

const COUNSELOR = /merit\s*badge\s*counsel/i;

/**
 * Whether a Scout's badge hasn't been started. Scoutbook's own Bulk Entry
 * shows "Not Started" when the Scout's record for the badge has no status or
 * no version, and lists such a Scout under whichever version is chosen. A
 * badge a counselor was just linked to can be like that until something is
 * recorded, so its version (if any) means nothing yet.
 */
export function isNotStarted(status: unknown, versionId: unknown): boolean {
    const text = String(status ?? '').trim();
    const version = String(versionId ?? '').trim();

    return !text || /not\s*started/i.test(text) || !version || version === '0';
}

/** Today as YYYY-MM-DD in local time. */
export function today(now = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-01-01T00:00:00" or "2026-01-01" → "2026-01-01"; else "". */
export function dateOnly(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }

    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);

    if (match) {
        return match[1];
    }

    const us = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);

    if (us) {
        return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
    }

    return '';
}

/**
 * Depth-first search for the first array of objects whose first entry passes
 * the test. The body itself counts.
 */
export function findArray(
    body: unknown,
    test: (item: Record<string, any>) => boolean,
    depth = 0
): Record<string, any>[] | null {
    if (depth > 6 || !body || typeof body !== 'object') {
        return null;
    }

    if (Array.isArray(body)) {
        const first = body[0];

        if (first && typeof first === 'object' && test(first)) {
            return body;
        }

        for (const item of body) {
            const found = findArray(item, test, depth + 1);

            if (found) {
                return found;
            }
        }

        return null;
    }

    for (const value of Object.values(body)) {
        const found = findArray(value, test, depth + 1);

        if (found) {
            return found;
        }
    }

    return null;
}

/**
 * The person's Merit Badge Counselor registrations from the roleTypes
 * response, one per organization. Labels look like "Merit Badge Counselor,
 * Example Council (through 2027-08-31)".
 *
 * With includeScoutbookRoles=true each role comes twice for the same
 * organizationGuid: a Scoutbook copy (sbRoleId, no dates, the plain
 * organization name) and a registration copy (status, effectiveDate,
 * expireDate, and the organization number added to the name). They are
 * merged here, keeping the plain name and the registration's end date.
 */
export function counselorRegistrations(body: unknown, on: string): Registration[] {
    const roles =
        findArray(
            body,
            item => 'organizationGuid' in item || 'organizationName' in item
        ) || [];
    const byOrg = new Map<
        string,
        { key: string; role: string; name: string; expires: string }
    >();

    roles.forEach((role, index) => {
        const title = String(role.role ?? '').trim();

        if (!COUNSELOR.test(title)) {
            return;
        }

        const name = String(role.organizationName ?? '').trim();
        const org = String(role.organizationGuid || name || index);
        const found = byOrg.get(org) || { key: String(index), role: title, name, expires: '' };

        // The shorter name is the Scoutbook copy, without the number
        if (name && (!found.name || name.length < found.name.length)) {
            found.name = name;
        }

        found.expires = dateOnly(role.expireDate) || found.expires;
        byOrg.set(org, found);
    });

    return [...byOrg.values()].map(({ key, role, name, expires }) => {
        let when = '';

        if (expires) {
            when = expires < on ? ` (expired ${expires})` : ` (through ${expires})`;
        }

        return {
            key,
            label: [role, name].filter(Boolean).join(', ') + when,
        };
    });
}

/**
 * The badges in a counselor profile, sorted by name. A badge is active when
 * today is between its effectiveDt and expiryDt; no expiry means open-ended.
 * When a badge is listed twice, an active entry wins.
 */
export function counselorBadges(body: unknown, on: string): CounselorBadge[] {
    const rows = findArray(body, item => 'meritBadgeId' in item) || [];
    const byId = new Map<string, CounselorBadge>();

    for (const row of rows) {
        const id = String(row.meritBadgeId);
        const effective = dateOnly(row.effectiveDt);
        const expiry = dateOnly(row.expiryDt);
        const active = (!effective || effective <= on) && (!expiry || expiry >= on);
        const badge = {
            id,
            name: String(row.meritBadgeName || row.name || `Badge ${id}`),
            active,
        };

        if (!byId.has(id) || active) {
            byId.set(id, badge);
        }
    }

    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * A badge's requirement versions from the merit badge catalog, newest first.
 * A version is current when today is in its effective range and it hasn't
 * expired. Two can be current while an old version is phased out.
 */
export function badgeVersions(
    catalog: unknown,
    badgeId: string,
    on: string
): BadgeVersion[] {
    const badges = findArray(catalog, item => 'versions' in item) || [];
    const badge = badges.find(item => String(item.id) === badgeId);
    const versions: Record<string, any>[] = Array.isArray(badge?.versions)
        ? badge.versions
        : [];

    return versions
        .map(version => {
            const effective = dateOnly(version.versionEffectiveDt);
            const expiry =
                dateOnly(version.expiredDate) || dateOnly(version.versionExpiryDt);
            const year = String(version.version || '');
            let note: string;
            let current = false;

            if (effective && effective > on) {
                note = `starts ${effective}`;
            } else if (expiry && expiry < on) {
                note = `expired ${expiry}`;
            } else {
                current = true;
                note = expiry ? `allowed until ${expiry}` : 'current';
            }

            return {
                versionId: String(version.versionId),
                year,
                label: `${year || 'Version ' + version.versionId} requirements (${note})`,
                current,
                effective,
            };
        })
        .sort(
            (a, b) =>
                b.effective.localeCompare(a.effective) ||
                b.year.localeCompare(a.year)
        )
        .map(({ effective, ...version }) => version);
}

/**
 * Scoutbook's logo for each badge in the merit badge catalog, by badge ID.
 * The catalog lists every badge, discontinued ones included.
 */
export function badgeImages(catalog: unknown): Map<string, string> {
    const badges = findArray(catalog, item => 'versions' in item) || [];
    const images = new Map<string, string>();

    for (const badge of badges) {
        const url = String(badge.imageUrl200 || badge.imageUrl100 || '');

        if (/^https:\/\//.test(url)) {
            images.set(String(badge.id), url);
        }
    }

    return images;
}

/** The newest current version, else the newest one. */
export function defaultVersion(versions: BadgeVersion[]): string {
    return (versions.find(version => version.current) || versions[0])
        ?.versionId || '';
}

/**
 * How many Scouts on the counselor dashboard are linked for one badge, by
 * requirements version.
 */
export interface LinkedEntry {
    youth: Record<string, any>;
    /** The Scout's badge record on the dashboard (status, version, approvals). */
    entry: Record<string, any>;
    memberId: string;
}

/**
 * The Scouts linked to the counselor for one badge, in every status.
 *
 * Read from the counselor profile's `youths` list, where each Scout has
 * `meritBadgesCounseling` (one entry per badge linked to this counselor) and
 * a plain `memberId`. Scoutbook's own dashboard page uses that list. The
 * dashboard endpoint (Scouts with `meritBadges` and `memberId` as a one-item
 * list) is read the same way, but it holds only some in-progress badges.
 */
export function linkedEntries(source: unknown, badgeId: string): LinkedEntry[] {
    const youths =
        findArray(source, item => 'meritBadgesCounseling' in item) ||
        findArray(source, item => 'meritBadges' in item && 'userId' in item) ||
        [];
    const result: LinkedEntry[] = [];

    for (const youth of youths) {
        const list = youth.meritBadgesCounseling ?? youth.meritBadges;
        const entries: Record<string, any>[] = Array.isArray(list) ? list : [];
        const entry = entries.find(item => String(item.meritBadgeId) === badgeId);
        const memberId = String(
            (Array.isArray(youth.memberId) ? youth.memberId[0] : youth.memberId) ?? ''
        );

        if (entry && memberId) {
            result.push({ youth, entry, memberId });
        }
    }

    return result;
}

export function linkedSummary(source: unknown, badgeId: string): LinkedSummary {
    const byVersion = new Map<string, { versionId: string; year: string; count: number }>();
    let total = 0;

    let notStarted = 0;

    for (const { entry } of linkedEntries(source, badgeId)) {
        total += 1;

        if (isNotStarted(entry.status, entry.versionId)) {
            notStarted += 1;
            continue;
        }

        const versionId = String(entry.versionId ?? '');
        const group = byVersion.get(versionId) || {
            versionId,
            year: String(entry.version ?? ''),
            count: 0,
        };
        group.count += 1;
        byVersion.set(versionId, group);
    }

    return {
        total,
        byVersion: [...byVersion.values()].sort((a, b) => b.count - a.count),
        notStarted,
    };
}
