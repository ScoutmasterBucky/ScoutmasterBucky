import { describe, expect, test } from 'bun:test';
import { scoutsWithBadges } from '../../src/assets/admin/scoutbook-tools/scout-badges/scout-badges-data.ts';
import {
    badgeOptions,
    filterRows,
    NO_BADGES,
    removeBadgesBody,
    removeYouthBody,
    rowKey,
    unlinkOutcome,
    unlinkPlan,
    unlinkRows,
} from '../../src/assets/admin/scoutbook-tools/unlink-scouts/unlink-data.ts';

// Made-up Scouts, shaped like the counselor profile's youths[]
const profile = {
    youths: [
        {
            memberId: 900000002,
            userId: 9000002,
            firstName: 'Blake',
            lastName: 'Sample',
            nickName: 'BJ',
            meritBadgesCounseling: [
                { meritBadgeId: 20, meritBadgeName: 'Camping', status: 'Started', version: 2024, versionId: 382 },
                { meritBadgeId: 7, meritBadgeName: 'Animal Science', status: 'Awarded', version: 2025, versionId: 415 },
            ],
        },
        {
            memberId: 900000001,
            userId: 9000001,
            firstName: 'Avery',
            lastName: 'Example',
            meritBadgesCounseling: [
                { meritBadgeId: 20, meritBadgeName: 'Camping', versionId: null, version: null, statusId: null, status: null },
            ],
        },
        // Still on the list, with no badges linked
        { memberId: 900000011, userId: 9000011, firstName: 'Kendall', lastName: 'Prototype', meritBadgesCounseling: [] },
    ],
};
const entries = scoutsWithBadges(profile);
const rows = unlinkRows(entries);

describe('the rows to unlink', () => {
    test('are one per Scout and badge, plus Scouts with no badges', () => {
        expect(rows.map(row => `${row.name} / ${row.badgeName} / ${row.status}`)).toEqual([
            'Example, Avery / Camping / Not started',
            'Prototype, Kendall / No badges with you / ',
            'Sample, Blake / Animal Science / Awarded',
            'Sample, Blake / Camping / Started',
        ]);
        expect(rows[1].key).toBe('900000011:');
        expect(rows[2]).toMatchObject({ key: '900000002:7', finished: true });
    });

    test('can be filtered by badge with counts', () => {
        expect(badgeOptions(rows)).toEqual([
            { value: '', label: 'All merit badges (3 Scouts)' },
            { value: '7', label: 'Animal Science (1 Scout)' },
            { value: '20', label: 'Camping (2 Scouts)' },
            { value: NO_BADGES, label: 'No badges with you (1 Scout)' },
        ]);
        expect(filterRows(rows, '20', '').map(row => row.name)).toEqual(['Example, Avery', 'Sample, Blake']);
        expect(filterRows(rows, NO_BADGES, '').map(row => row.name)).toEqual(['Prototype, Kendall']);
    });

    test('can be filtered by name, nickname or member ID, not by badge name', () => {
        expect(filterRows(rows, '', 'blake sample').length).toBe(2);
        expect(filterRows(rows, '', 'bj').length).toBe(2);
        expect(filterRows(rows, '20', '900000001').map(row => row.name)).toEqual(['Example, Avery']);
        expect(filterRows(rows, '', 'camping')).toEqual([]);
        expect(filterRows(rows, '', '  ').length).toBe(4);
    });
});

describe('the unlink plan', () => {
    test('groups picks by Scout, in name order', () => {
        const plan = unlinkPlan(entries, new Set([rowKey('900000002', '20'), rowKey('900000001', '20')]));

        expect(plan.map(step => [step.name, step.badgeNames.join(', '), step.removeYouth])).toEqual([
            ['Example, Avery', 'Camping', true],
            ['Sample, Blake', 'Camping', false],
        ]);
    });

    test('takes a Scout off your list when every badge goes, as Scoutbook does', () => {
        const plan = unlinkPlan(
            entries,
            new Set([rowKey('900000002', '20'), rowKey('900000002', '7'), rowKey('900000011', '')])
        );

        expect(plan).toEqual([
            { memberId: '900000011', name: 'Prototype, Kendall', badgeIds: [], badgeNames: [], emptied: true, removeYouth: true, keys: ['900000011:'] },
            {
                memberId: '900000002',
                name: 'Sample, Blake',
                badgeIds: ['7', '20'],
                badgeNames: ['Animal Science', 'Camping'],
                emptied: true,
                removeYouth: true,
                keys: ['900000002:7', '900000002:20'],
            },
        ]);
        expect(unlinkPlan(entries, new Set())).toEqual([]);
    });

    test('can leave Scouts on your list with no badges, as Unassign does', () => {
        const picks = new Set([rowKey('900000002', '20'), rowKey('900000002', '7'), rowKey('900000011', '')]);
        const plan = unlinkPlan(entries, picks, false);

        expect(plan.map(step => [step.name, step.emptied, step.removeYouth])).toEqual([
            // Picked from "No badges with you": coming off the list is all there is
            ['Prototype, Kendall', true, true],
            ['Sample, Blake', true, false],
        ]);
    });

    test("sends Scoutbook's own bodies", () => {
        const [step] = unlinkPlan(entries, new Set([rowKey('900000002', '20'), rowKey('900000002', '7')]));

        expect(removeBadgesBody('123456789', step)).toEqual({
            counselorMemberId: 123456789,
            youths: [{ youthMemberId: 900000002, meritBadges: [7, 20] }],
        });
        expect(removeYouthBody('123456789', step)).toEqual([
            { counselorMemberId: 123456789, youths: [{ youthMemberId: 900000002 }] },
        ]);
    });
});

describe("reading Scoutbook's answer to an unlink", () => {
    const answer = (status, body, error = '') => ({ ok: status >= 200 && status < 300, status, body, error });

    test('any 2xx works, unless a Scout is listed as not processed', () => {
        expect(unlinkOutcome(answer(200, null))).toEqual({ ok: true, message: '', stop: false });
        expect(unlinkOutcome(answer(204, ''))).toMatchObject({ ok: true });
        expect(unlinkOutcome(answer(207, [{ youthMemberId: 1, processed: false, message: 'Not linked' }]))).toEqual({
            ok: false,
            message: 'Not linked',
            stop: false,
        });
    });

    test('refusals carry the message; 401, 403, 5xx and no answer stop the run', () => {
        expect(unlinkOutcome(answer(400, { errorDesc: 'Bad youth' }))).toEqual({
            ok: false,
            message: 'Scoutbook refused it (status 400: Bad youth)',
            stop: false,
        });
        expect(unlinkOutcome(answer(401, null)).stop).toBe(true);
        expect(unlinkOutcome(answer(403, null)).stop).toBe(true);
        expect(unlinkOutcome(answer(500, null)).stop).toBe(true);
        expect(unlinkOutcome(answer(0, null, 'timed out'))).toMatchObject({ ok: false, stop: true });
    });
});
