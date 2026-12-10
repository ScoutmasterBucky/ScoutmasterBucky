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
    byVersion: { versionId: string; year: string; count: number }[];
}

const COUNSELOR = /merit\s*badge\s*counsel/i;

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

/** Every string inside a value, however deep. */
function strings(value: unknown, depth = 0): string[] {
    if (typeof value === 'string') {
        return [value];
    }

    if (depth > 6 || !value || typeof value !== 'object') {
        return [];
    }

    return Object.values(value).flatMap(item => strings(item, depth + 1));
}

/**
 * The person's Merit Badge Counselor registrations from the roleTypes
 * response. A role counts when any of its text mentions "Merit Badge
 * Counselor". Labels look like "Merit Badge Counselor, Example Council".
 */
export function counselorRegistrations(body: unknown): Registration[] {
    const roles =
        findArray(
            body,
            item => 'organizationGuid' in item || 'organizationName' in item
        ) || [];
    const seen = new Set<string>();
    const result: Registration[] = [];

    roles.forEach((role, index) => {
        const title = strings(role).find(text => COUNSELOR.test(text));

        if (!title) {
            return;
        }

        const org = String(role.organizationName || role.organizationGuid || '');
        const label = [title.trim(), org.trim()].filter(Boolean).join(', ');

        if (!seen.has(label)) {
            seen.add(label);
            result.push({ key: String(index), label });
        }
    });

    return result;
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

/** The newest current version, else the newest one. */
export function defaultVersion(versions: BadgeVersion[]): string {
    return (versions.find(version => version.current) || versions[0])
        ?.versionId || '';
}

/**
 * How many Scouts on the counselor dashboard are linked for one badge, by
 * requirements version.
 */
export function linkedSummary(dashboard: unknown, badgeId: string): LinkedSummary {
    const youths =
        findArray(dashboard, item => 'meritBadgesCounseling' in item) || [];
    const byVersion = new Map<string, { versionId: string; year: string; count: number }>();
    let total = 0;

    for (const youth of youths) {
        const entries: Record<string, any>[] = Array.isArray(
            youth.meritBadgesCounseling
        )
            ? youth.meritBadgesCounseling
            : [];
        const entry = entries.find(item => String(item.meritBadgeId) === badgeId);

        if (!entry) {
            continue;
        }

        total += 1;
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
    };
}
