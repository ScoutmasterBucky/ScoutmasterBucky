/**
 * Merit Badges by Scout: the Scouts linked to you, each with their badges,
 * and which of your other badges a Scout could be linked to you for.
 */
import { isFinished } from '../merit-badge-signoff/class-roster';
import {
    dateOnly,
    findArray,
    isNotStarted,
    type CounselorBadge,
} from '../merit-badge-signoff/setup-data';

/** One badge a Scout is linked to you for, from the counselor profile. */
export interface ScoutBadge {
    badgeId: string;
    name: string;
    status: string;
    version: string;
    versionId: string;
    finished: boolean;
    /** Linked, but nothing recorded yet, so on no version. */
    notStarted: boolean;
}

export interface ScoutEntry {
    memberId: string;
    userId: string;
    firstName: string;
    lastName: string;
    /** "Example, Avery". */
    name: string;
    nickName: string;
    badges: ScoutBadge[];
    /** Name, nickname, member ID and badge names, lowercased, for the filter. */
    search: string;
}

/** One badge on the Scout's own record, with any counselor. */
export interface TheirBadge {
    badgeId: string;
    name: string;
    status: string;
    version: string;
    /** Who counsels it, or '' when no counselor is assigned. */
    counselorUserId: string;
    finished: boolean;
}

export interface LinkChoice {
    badgeId: string;
    name: string;
    /** "Started, no counselor yet", or ''. */
    note: string;
}

export interface LinkOptions {
    choices: LinkChoice[];
    /** Names of your badges they've already earned. */
    finished: string[];
    /** Names of your badges they're working on with another counselor. */
    otherCounselor: string[];
}

const text = (value: unknown) => String(value ?? '').trim();

/**
 * Every Scout in the counselor profile's `youths[]`, sorted by name, with the
 * badges they're linked to you for, sorted by badge name.
 */
export function scoutsWithBadges(profile: unknown): ScoutEntry[] {
    const youths = findArray(profile, item => 'meritBadgesCounseling' in item) || [];
    const result: ScoutEntry[] = [];

    for (const youth of youths) {
        const memberId = text(Array.isArray(youth.memberId) ? youth.memberId[0] : youth.memberId);

        if (!memberId) {
            continue;
        }

        const list: Record<string, any>[] = Array.isArray(youth.meritBadgesCounseling)
            ? youth.meritBadgesCounseling
            : [];
        const badges = list
            .map(entry => {
                const status = text(entry.status);

                return {
                    badgeId: text(entry.meritBadgeId),
                    name: text(entry.meritBadgeName) || `Badge ${text(entry.meritBadgeId)}`,
                    status,
                    version: text(entry.version),
                    versionId: text(entry.versionId),
                    finished: isFinished(status),
                    notStarted: isNotStarted(entry.status, entry.versionId),
                };
            })
            .filter(badge => badge.badgeId)
            .sort((a, b) => a.name.localeCompare(b.name));
        const firstName = text(youth.firstName);
        const lastName = text(youth.lastName);
        const name = [lastName, firstName].filter(Boolean).join(', ') || `Member ${memberId}`;

        result.push({
            memberId,
            userId: text(youth.userId),
            firstName,
            lastName,
            name,
            nickName: text(youth.nickName),
            badges,
            search: [name, text(youth.nickName), memberId, ...badges.map(badge => badge.name)]
                .join(' ')
                .toLowerCase(),
        });
    }

    return result.sort(
        (a, b) =>
            a.lastName.localeCompare(b.lastName) ||
            a.firstName.localeCompare(b.firstName) ||
            a.memberId.localeCompare(b.memberId)
    );
}

/**
 * The badges on a Scout's own record, from
 * GET /advancements/v2/youth/{userId}/meritBadges (a plain array). A badge
 * counts as finished once counselor approved, leader approved or awarded.
 */
export function theirBadges(body: unknown): TheirBadge[] {
    const rows = Array.isArray(body)
        ? body
        : findArray(body, item => 'versionId' in item || 'status' in item) || [];

    return rows
        .filter(row => row && typeof row === 'object')
        .map(row => {
            const status = text(row.status);

            return {
                badgeId: text(row.id ?? row.meritBadgeId),
                name: text(row.name ?? row.meritBadgeName),
                status,
                version: text(row.version),
                counselorUserId: text(row.assignedCounselorUserId),
                finished: isFinished(status) || !!dateOnly(row.awardedDate),
            };
        })
        .filter(badge => badge.badgeId)
        .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Your active badges this Scout could be linked to you for. Leaves out badges
 * already linked to you, and, when the Scout's own record could be read
 * (`theirs` isn't null), badges they've finished or are working on with
 * another counselor. A badge they started with no counselor stays in, noted.
 */
export function linkOptions(
    myBadges: CounselorBadge[],
    scout: ScoutEntry,
    theirs: TheirBadge[] | null,
    myUserId: string
): LinkOptions {
    const linked = new Set(scout.badges.map(badge => badge.badgeId));
    const result: LinkOptions = { choices: [], finished: [], otherCounselor: [] };

    for (const badge of myBadges) {
        if (!badge.active || linked.has(badge.id)) {
            continue;
        }

        const onRecord = theirs?.find(item => item.badgeId === badge.id);

        if (onRecord?.finished) {
            result.finished.push(badge.name);
        } else if (onRecord?.counselorUserId && onRecord.counselorUserId !== myUserId) {
            result.otherCounselor.push(badge.name);
        } else {
            result.choices.push({
                badgeId: badge.id,
                name: badge.name,
                note: onRecord
                    ? `${onRecord.status || 'Not started'}${onRecord.version ? `, ${onRecord.version} requirements` : ''}, no counselor yet`
                    : '',
            });
        }
    }

    return result;
}

/** "Camping", "Camping and Chess", "Camping, Chess and Cooking". */
export function listNames(names: string[]): string {
    if (names.length < 3) {
        return names.join(' and ');
    }

    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
