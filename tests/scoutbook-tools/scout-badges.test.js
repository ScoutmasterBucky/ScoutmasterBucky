import { describe, expect, test } from 'bun:test';
import {
    linkOptions,
    listNames,
    scoutsWithBadges,
    theirBadges,
} from '../../src/assets/admin/scoutbook-tools/scout-badges/scout-badges-data.ts';

// Made-up Scouts, shaped like the counselor profile's youths[]
const profile = {
    meritBadges: [],
    youths: [
        {
            memberId: 900000002,
            userId: 9000002,
            firstName: 'Blake',
            lastName: 'Sample',
            nickName: 'BJ',
            meritBadgesCounseling: [
                { meritBadgeId: 20, meritBadgeName: 'Camping', status: 'Started', version: 2024, versionId: 382 },
                { meritBadgeId: 7, meritBadgeName: 'Animal Science', status: 'Counselor Approved', version: 2025, versionId: 415 },
                // Just linked, so not started: no version or status yet
                { meritBadgeId: 30, meritBadgeName: 'Communication', versionId: null, version: null, statusId: null, status: null },
            ],
        },
        {
            memberId: 900000001,
            userId: 9000001,
            firstName: 'Avery',
            lastName: 'Example',
            meritBadgesCounseling: [],
        },
        { memberId: null, firstName: 'No', lastName: 'Id', meritBadgesCounseling: [] },
    ],
};

const myBadges = [
    { id: '7', name: 'Animal Science', active: true },
    { id: '20', name: 'Camping', active: true },
    { id: '135', name: 'Chess', active: true },
    { id: '51', name: 'First Aid', active: false },
    { id: '61', name: 'Cooking', active: true },
    { id: '108', name: 'Swimming', active: true },
];

describe('the Scouts linked to you', () => {
    const scouts = scoutsWithBadges(profile);

    test('are sorted by name, with badges sorted and finished ones marked', () => {
        expect(scouts.map(scout => scout.name)).toEqual(['Example, Avery', 'Sample, Blake']);
        expect(scouts[1].badges).toEqual([
            { badgeId: '7', name: 'Animal Science', status: 'Counselor Approved', version: '2025', versionId: '415', finished: true, notStarted: false },
            { badgeId: '20', name: 'Camping', status: 'Started', version: '2024', versionId: '382', finished: false, notStarted: false },
            { badgeId: '30', name: 'Communication', status: '', version: '', versionId: '', finished: false, notStarted: true },
        ]);
        expect(scouts[0].badges).toEqual([]);
    });

    test('can be found by name, nickname, member ID or badge', () => {
        const blake = scouts[1].search;

        for (const word of ['sample', 'bj', '900000002', 'camping']) {
            expect(blake).toContain(word);
        }
    });
});

describe("a Scout's own record", () => {
    test('lists every badge, with its counselor and whether it is finished', () => {
        expect(
            theirBadges([
                { id: 108, name: 'Swimming', status: 'Started', version: '2023', assignedCounselorUserId: null, awardedDate: '2026-06-01' },
                { id: 135, name: 'Chess', status: 'Started', version: '2013', assignedCounselorUserId: 8000001 },
            ])
        ).toEqual([
            { badgeId: '135', name: 'Chess', status: 'Started', version: '2013', counselorUserId: '8000001', finished: false },
            { badgeId: '108', name: 'Swimming', status: 'Started', version: '2023', counselorUserId: '', finished: true },
        ]);
        expect(theirBadges(null)).toEqual([]);
    });
});

describe('linking a Scout to more of your badges', () => {
    const blake = scoutsWithBadges(profile)[1];
    const theirs = theirBadges([
        { id: 135, name: 'Chess', status: 'Started', version: '2013', assignedCounselorUserId: null },
        { id: 61, name: 'Cooking', status: 'Started', assignedCounselorUserId: 8000001 },
        { id: 108, name: 'Swimming', status: 'Awarded' },
    ]);

    test("offers your active badges they don't have, noting one started with no counselor", () => {
        expect(linkOptions(myBadges, blake, theirs, '1000001')).toEqual({
            choices: [
                { badgeId: '135', name: 'Chess', note: 'Started, 2013 requirements, no counselor yet' },
            ],
            finished: ['Swimming'],
            otherCounselor: ['Cooking'],
        });
    });

    test("offers every active badge not linked to you when their record couldn't be read", () => {
        expect(linkOptions(myBadges, blake, null, '1000001').choices.map(choice => choice.name)).toEqual([
            'Chess',
            'Cooking',
            'Swimming',
        ]);
    });
});

test('lists names the way a sentence does', () => {
    expect(listNames(['Camping'])).toBe('Camping');
    expect(listNames(['Camping', 'Chess'])).toBe('Camping and Chess');
    expect(listNames(['Camping', 'Chess', 'Cooking'])).toBe('Camping, Chess and Cooking');
});

test('a badge on their record with no status reads as not started', () => {
    const theirs = theirBadges([{ id: 135, name: 'Chess', version: null, versionId: null, status: null, assignedCounselorUserId: null }]);

    expect(linkOptions([{ id: '135', name: 'Chess', active: true }], { badges: [] }, theirs, '1000001').choices).toEqual([
        { badgeId: '135', name: 'Chess', note: 'Not started, no counselor yet' },
    ]);
});
