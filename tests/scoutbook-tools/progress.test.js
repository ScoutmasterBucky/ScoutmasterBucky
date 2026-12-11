import { describe, expect, test } from 'bun:test';
import {
    progressReport,
    signoff,
} from '../../src/assets/admin/scoutbook-tools/scout-progress/progress-data.ts';
import { linkedYouths } from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/class-roster.ts';
import { linkedSummary } from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/setup-data.ts';

const node = (id, label, children = [], childrenRequired = 0, note = false) => ({
    id,
    label,
    group: '',
    text: `Requirement ${label}`,
    childrenRequired,
    children,
    note,
});

// 1; 2 = 2a and 2b; 3 = any two of 3a, 3b, 3c; plus a note
const tree = [
    node('n', '', [], 0, true),
    node('1', '1'),
    node('2', '2', [node('2a', '2a'), node('2b', '2b')]),
    node('3', '3', [node('3a', '3a'), node('3b', '3b'), node('3c', '3c')], 2),
];

// Shaped like real requirement rows: "True"/"False" strings, empty strings
// for "nobody", and the counselor's ID spelled counselorApproveUserId.
const COUNSELOR = '501';
const blank = id => ({
    id,
    started: 'False',
    completed: 'False',
    counselorApproval: 'False',
    dateCompleted: '',
    status: '',
    markedCompletedDate: '',
    markedCompletedUserId: '',
    markedCompletedFirstName: '',
    markedCompletedLastName: '',
    counselorApprovedDate: '',
    counselorApproveUserId: '',
    counselorApprovedFirstName: '',
    counselorApprovedLastName: '',
    leaderApprovedDate: '',
    leaderApprovedUserId: '',
    leaderApprovedFirstName: '',
    leaderApprovedLastName: '',
});
const completed = id => ({
    ...blank(id),
    started: 'True',
    completed: 'True',
    dateCompleted: '2026-11-01',
    status: 'Completed',
});
const counselorApproved = id => ({
    ...completed(id),
    status: 'Counselor Approved',
    counselorApprovedDate: '2026-11-02',
    counselorApproveUserId: COUNSELOR,
    counselorApprovedFirstName: 'Demo',
    counselorApprovedLastName: 'Counselor',
});
const leaderApproved = (row, userId, first, last) => ({
    ...row,
    status: 'Leader Approved',
    leaderApprovedDate: '2026-11-03',
    leaderApprovedUserId: userId,
    leaderApprovedFirstName: first,
    leaderApprovedLastName: last,
});
const byCounselorAsLeader = id =>
    leaderApproved(completed(id), COUNSELOR, 'Demo', 'Counselor');
const levels = report => report.findings.map(f => `${f.level}: ${f.text}`);

describe('signoff', () => {
    test('reads the date, user and name, including counselorApproveUserId', () => {
        expect(signoff(counselorApproved('1'), 'counselorApproved')).toEqual({
            date: '2026-11-02',
            by: 'Demo Counselor',
            userId: COUNSELOR,
        });
        expect(signoff(blank('1'), 'counselorApproved')).toBe(null);
        expect(
            signoff({ counselorApprovedDate: null, counselorApprovedUserId: 'null' }, 'counselorApproved')
        ).toBe(null);
    });
});

describe('progressReport', () => {
    test('the counselor chose "Approved" instead of "Counselor Approved"', () => {
        const report = progressReport(
            tree,
            {
                status: 'Started',
                requirements: [
                    byCounselorAsLeader('1'),
                    byCounselorAsLeader('2a'),
                    counselorApproved('2b'),
                ],
            },
            [COUNSELOR]
        );

        expect(report.lines.find(l => l.label === '1').issues).toEqual([
            'Approved by the counselor as a leader approval, not as a counselor approval',
        ]);
        expect(levels(report)).toEqual([
            'info: Not every requirement is done yet. Still needed: 3 (2 of 3 needed, 0 done).',
            'good: All 3 requirements done so far are approved.',
            'info: 2 requirements were approved by the counselor (Demo Counselor) as "Approved", a leader approval, rather than "Counselor Approved": 1 and 2a. Scoutbook\'s Quick Entry does this when the counselor is also one of the Scout\'s unit leaders. They count as approved, and Scoutbook doesn\'t let a counselor approve them again.',
        ]);
    });

    test('both approvals on a requirement is fine', () => {
        const rows = ['1', '2a', '2b', '3a', '3b'].map(id =>
            leaderApproved(counselorApproved(id), COUNSELOR, 'Demo', 'Counselor')
        );
        const report = progressReport(
            tree,
            { status: 'Started', requirements: rows },
            [COUNSELOR]
        );

        expect(report.lines.every(line => !line.issues.length)).toBe(true);
        expect(levels(report)).toEqual([
            'good: Every requirement the badge needs is done and approved.',
            "warn: The badge itself isn't counselor approved yet.",
        ]);
    });

    test('done, with some approved by a leader instead of the counselor', () => {
        const report = progressReport(
            tree,
            {
                requirements: [
                    counselorApproved('1'),
                    leaderApproved(completed('2a'), '777', 'Riley', 'Leader'),
                    counselorApproved('2b'),
                    counselorApproved('3a'),
                    leaderApproved(completed('3c'), '778', 'Sam', 'Helper'),
                ],
            },
            [COUNSELOR]
        );

        // A leader approval counts: Scoutbook doesn't let the counselor add one
        expect(report.met).toBe(true);
        expect(report.approvedMet).toBe(true);
        expect(report.lines.find(l => l.label === '2a').issues).toEqual(['Approved by a leader, not the counselor']);
        expect(levels(report)).toEqual([
            'good: Every requirement the badge needs is done and approved.',
            "info: 2 requirements were approved by a leader (Riley Leader and Sam Helper) rather than the counselor: 2a and 3c. They count as approved, and Scoutbook doesn't let a counselor approve them as well.",
            "warn: The badge itself isn't counselor approved yet.",
        ]);
    });

    test('a leader approval on a parent whose parts are counselor approved', () => {
        const report = progressReport(
            tree,
            {
                requirements: [
                    counselorApproved('1'),
                    byCounselorAsLeader('2'),
                    counselorApproved('2a'),
                    counselorApproved('2b'),
                ],
            },
            [COUNSELOR]
        );

        expect(report.lines.find(l => l.label === '2').issues).toEqual([
            'Only a leader approval here, but its parts are counselor approved',
        ]);
        expect(levels(report)).toContain(
            "info: 1 parent requirement has only a leader approval, but its parts are counselor approved, so this probably doesn't matter: 2."
        );
    });

    test('approved without a completion date still counts as done', () => {
        const approvedOnly = id => ({
            ...counselorApproved(id),
            started: 'False',
            completed: 'False',
            dateCompleted: '',
        });
        const report = progressReport(
            tree,
            { requirements: [approvedOnly('1'), counselorApproved('2a'), counselorApproved('2b')] },
            [COUNSELOR]
        );

        expect(report.lines.find(l => l.label === '1').done).toBe(true);
        expect(report.missing).toEqual(['3 (2 of 3 needed, 0 done)']);
        expect(levels(report)).toContain(
            'info: 1 requirement is approved but has no completion date: 1.'
        );
    });

    test('complete but not approved, and missing pieces', () => {
        const report = progressReport(
            tree,
            { requirements: [completed('1'), counselorApproved('3a')] },
            [COUNSELOR]
        );

        expect(report.missing).toEqual(['2', '3 (2 of 3 needed, 1 done)']);
        expect(levels(report)).toContain(
            'info: 1 requirement is complete and waiting for counselor approval: 1.'
        );
    });

    test('a badge counselor approved too early', () => {
        const report = progressReport(
            tree,
            {
                counselorApprovedDate: '2026-11-05',
                counselorApprovedUserId: COUNSELOR,
                counselorApprovedFirstName: 'Demo',
                counselorApprovedLastName: 'Counselor',
                requirements: [counselorApproved('1')],
            },
            [COUNSELOR]
        );

        expect(levels(report)).toContain(
            "bad: The badge is counselor approved, but these requirements aren't approved: 2 and 3 (2 of 3 needed, 0 approved)."
        );
    });

    test('reads the badge-level Leader Signed sign-off', () => {
        const report = progressReport(
            tree,
            {
                status: 'Leader Signed',
                leaderSignedDate: '2026-10-01',
                leaderSignedUserId: '777',
                requirements: [],
            },
            [COUNSELOR]
        );

        expect(report.leaderSigned).toEqual({ date: '2026-10-01', by: '', userId: '777' });
    });

    test('an awarded badge with no requirement details', () => {
        const report = progressReport(
            tree,
            { status: 'Awarded', awardedDate: '2025-05-01', requirements: [] },
            [COUNSELOR]
        );

        expect(levels(report)).toEqual([
            'good: The badge was awarded on 2025-05-01.',
            'info: Scoutbook keeps no requirement details for this awarded badge, so there is nothing more to check.',
        ]);
    });
});

describe('the Scouts linked to a counselor', () => {
    // The counselor profile's youths list: every linked Scout, by badge, in
    // every status. Scoutbook's own dashboard page uses this list.
    const profile = {
        memberId: 100000001,
        meritBadges: [{ meritBadgeId: 42, meritBadgeName: 'Emergency Preparedness' }],
        youths: [
            {
                userId: 9000001,
                memberId: 900000001,
                firstName: 'Avery',
                lastName: 'Example',
                meritBadgesCounseling: [
                    { meritBadgeId: 42, status: 'Awarded', statusId: 5, version: 2026, versionId: 464 },
                ],
            },
            {
                userId: 9000003,
                memberId: 900000003,
                firstName: 'Casey',
                lastName: 'Testcase',
                meritBadgesCounseling: [
                    { meritBadgeId: 42, status: 'Started', statusId: 1, version: 2026, versionId: 464 },
                ],
            },
        ],
    };

    test('come from the profile, in every status', () => {
        expect(
            [...linkedYouths(profile, '42').values()].map(y => `${y.memberId} ${y.status} ${y.version}`)
        ).toEqual(['900000001 Awarded 2026', '900000003 Started 2026']);
        expect(linkedSummary(profile, '42')).toEqual({
            total: 2,
            byVersion: [{ versionId: '464', year: '2026', count: 2 }],
            notStarted: 0,
        });
    });
});

describe('the counselor dashboard', () => {
    // The real shape: a list of Scouts, memberId as a one-item list, and a
    // meritBadges entry per badge linked to this counselor.
    const dashboard = [
        {
            userId: 9000001,
            memberId: [900000001],
            firstName: 'Avery',
            lastName: 'Example',
            meritBadges: [
                { meritBadgeId: 42, versionId: 464, version: '2026', status: 'Started' },
            ],
        },
        {
            userId: 9000002,
            memberId: [900000002],
            firstName: 'Blake',
            lastName: 'Sample',
            meritBadges: [],
        },
    ];

    test('finds the Scouts linked for a badge', () => {
        expect([...linkedYouths(dashboard, '42').values()]).toEqual([
            {
                memberId: '900000001',
                userId: '9000001',
                firstName: 'Avery',
                lastName: 'Example',
                versionId: '464',
                version: '2026',
                status: 'Started',
                notStarted: false,
            },
        ]);
        expect(linkedYouths(dashboard, '7').size).toBe(0);
        expect(linkedSummary(dashboard, '42')).toEqual({
            total: 1,
            byVersion: [{ versionId: '464', year: '2026', count: 1 }],
            notStarted: 0,
        });
    });
});
