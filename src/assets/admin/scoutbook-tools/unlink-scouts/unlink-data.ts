/**
 * Unlink Scouts: the Scouts linked to you, one row per badge, the filters,
 * and what to send to unlink the rows picked.
 *
 * Scoutbook's own dashboard ("Remove Youth") sends
 * POST …/counselors/youths/removeMeritBadges for the badges, then
 * POST …/counselors/removeFromYouth for any Scout left with no badges with
 * the counselor, which takes them off the counselor's list. This does the
 * same, one Scout at a time.
 */
import type { ApiResponse } from '../bridge-client';
import { findArray } from '../merit-badge-signoff/setup-data';
import type { ScoutEntry } from '../scout-badges/scout-badges-data';
import { plural } from '../text';
import { bodyMessage, type Outcome } from '../write-outcome';

/** One Scout and one badge linked to you, or a Scout with no badges left. */
export interface UnlinkRow {
    key: string;
    memberId: string;
    /** "Example, Avery". */
    name: string;
    /** '' for a Scout on your list with no badges linked to you. */
    badgeId: string;
    badgeName: string;
    status: string;
    finished: boolean;
    /** Name, nickname and member ID, lowercased, for the name filter. */
    search: string;
}

export interface BadgeOption {
    /** A badge ID, or NO_BADGES. */
    value: string;
    label: string;
}

/** The badge filter's value for Scouts with no badges linked to you. */
export const NO_BADGES = 'none';

export const rowKey = (memberId: string, badgeId: string) => `${memberId}:${badgeId}`;

/** Every Scout and badge, in name order, then badge order. */
export function unlinkRows(entries: ScoutEntry[]): UnlinkRow[] {
    return entries.flatMap(entry => {
        const search = [entry.name, entry.firstName, entry.nickName, entry.memberId]
            .join(' ')
            .toLowerCase();

        if (!entry.badges.length) {
            return [
                {
                    key: rowKey(entry.memberId, ''),
                    memberId: entry.memberId,
                    name: entry.name,
                    badgeId: '',
                    badgeName: 'No badges with you',
                    status: '',
                    finished: false,
                    search,
                },
            ];
        }

        return entry.badges.map(badge => ({
            key: rowKey(entry.memberId, badge.badgeId),
            memberId: entry.memberId,
            name: entry.name,
            badgeId: badge.badgeId,
            badgeName: badge.name,
            status: badge.notStarted ? 'Not started' : badge.status,
            finished: badge.finished,
            search,
        }));
    });
}

/** The badge filter's choices, with how many Scouts each has. */
export function badgeOptions(rows: UnlinkRow[]): BadgeOption[] {
    const counts = new Map<string, { name: string; count: number }>();
    let none = 0;

    for (const row of rows) {
        if (!row.badgeId) {
            none += 1;
            continue;
        }

        const found = counts.get(row.badgeId) || { name: row.badgeName, count: 0 };

        found.count += 1;
        counts.set(row.badgeId, found);
    }

    const scouts = new Set(rows.map(row => row.memberId)).size;
    const options: BadgeOption[] = [
        { value: '', label: `All merit badges (${plural(scouts, 'Scout')})` },
        ...[...counts.entries()]
            .sort((a, b) => a[1].name.localeCompare(b[1].name))
            .map(([badgeId, { name, count }]) => ({
                value: badgeId,
                label: `${name} (${plural(count, 'Scout')})`,
            })),
    ];

    if (none) {
        options.push({
            value: NO_BADGES,
            label: `No badges with you (${plural(none, 'Scout')})`,
        });
    }

    return options;
}

/** The rows that pass the badge filter and the name filter. */
export function filterRows(rows: UnlinkRow[], badge: string, text: string): UnlinkRow[] {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return rows.filter(
        row =>
            (!badge || (badge === NO_BADGES ? !row.badgeId : row.badgeId === badge)) &&
            words.every(word => row.search.includes(word))
    );
}

/** One Scout's part of an unlink run. */
export interface UnlinkStep {
    memberId: string;
    name: string;
    badgeIds: string[];
    badgeNames: string[];
    /** Every badge they have with you is going. */
    emptied: boolean;
    /**
     * Take them off your list too (removeFromYouth), as Scoutbook's own
     * Remove Youth does. Its Unassign button never does.
     */
    removeYouth: boolean;
    keys: string[];
}

/**
 * What to unlink for each Scout with a row picked, in name order. With
 * takeOffList, a Scout whose every badge is going comes off your list too,
 * as with Scoutbook's Remove Youth; without it they stay on your list with
 * no badges, as with its Unassign. A Scout picked from "No badges with you"
 * comes off your list either way, as that's all there is to do.
 */
export function unlinkPlan(
    entries: ScoutEntry[],
    picked: Set<string>,
    takeOffList = true
): UnlinkStep[] {
    const steps: UnlinkStep[] = [];

    for (const entry of entries) {
        if (!entry.badges.length) {
            const key = rowKey(entry.memberId, '');

            if (picked.has(key)) {
                steps.push({
                    memberId: entry.memberId,
                    name: entry.name,
                    badgeIds: [],
                    badgeNames: [],
                    emptied: true,
                    removeYouth: true,
                    keys: [key],
                });
            }

            continue;
        }

        const badges = entry.badges.filter(badge =>
            picked.has(rowKey(entry.memberId, badge.badgeId))
        );

        if (badges.length) {
            const emptied = badges.length === entry.badges.length;

            steps.push({
                memberId: entry.memberId,
                name: entry.name,
                badgeIds: badges.map(badge => badge.badgeId),
                badgeNames: badges.map(badge => badge.name),
                emptied,
                removeYouth: emptied && takeOffList,
                keys: badges.map(badge => rowKey(entry.memberId, badge.badgeId)),
            });
        }
    }

    return steps;
}

/** The body for POST …/counselors/youths/removeMeritBadges (one object). */
export function removeBadgesBody(counselorMemberId: string, step: UnlinkStep) {
    return {
        counselorMemberId: Number(counselorMemberId),
        youths: [
            {
                youthMemberId: Number(step.memberId),
                meritBadges: step.badgeIds.map(Number),
            },
        ],
    };
}

/** The body for POST …/counselors/removeFromYouth (a list). */
export function removeYouthBody(counselorMemberId: string, step: UnlinkStep) {
    return [
        {
            counselorMemberId: Number(counselorMemberId),
            youths: [{ youthMemberId: Number(step.memberId) }],
        },
    ];
}

/**
 * Did an unlink call work? Any 2xx counts, as in Scoutbook's own page,
 * unless the answer lists a Scout as not processed. Signed out, refused
 * (403), a server error or no answer stops the run.
 */
export function unlinkOutcome(response: ApiResponse): Outcome {
    if (response.ok) {
        const refused = (
            findArray(response.body, item => 'processed' in item) || []
        ).find(item => /^false$/i.test(String(item.processed)));

        return refused
            ? {
                  ok: false,
                  message: String(refused.message || 'Scoutbook did not unlink them'),
                  stop: false,
              }
            : { ok: true, message: '', stop: false };
    }

    const status = response.status;
    const detail = bodyMessage(response.body);

    if (!status) {
        return {
            ok: false,
            message: `No answer from Scoutbook (${response.error || 'no answer'}), so it may or may not have happened`,
            stop: true,
        };
    }

    if (status === 401) {
        return { ok: false, message: 'Signed out of Scoutbook (status 401)', stop: true };
    }

    return {
        ok: false,
        message: `Scoutbook refused it (status ${status}${detail ? ': ' + detail : ''})`,
        stop: status === 403 || status >= 500,
    };
}
