import { describe, expect, test } from 'bun:test';
import {
    applyRecord,
    badgeMarkedComplete,
    columnState,
    checkScoutDetails,
    dropLocked,
    editScout,
    gridColumns,
    inGrid,
    canTick,
    requirementState,
    linkOutcomes,
    linkedYouths,
    placeScout,
    recordedRequirements,
    recordNotStarted,
    refusedSection,
    signOffBody,
    signOffCounts,
    linkBody,
    needsCompletionDate,
    rowState,
    scoutOutcome,
    scoutSignOff,
    sectionGroups,
    signOffParts,
    withSaved,
    toggleCell,
    toggleColumn,
    toggleRow,
    upgradeItem,
    isLocked,
    versionMove,
} from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/class-roster.ts';

const leaf = (id, label, group = '') => ({
    id,
    label,
    group,
    text: `Requirement ${label}`,
    childrenRequired: 0,
    children: [],
    note: false,
});

const dashboard = {
    youths: [
        {
            memberId: 900000001,
            userId: 9000001,
            firstName: 'Avery',
            lastName: 'Example',
            meritBadgesCounseling: [{ meritBadgeId: 20, versionId: 382, version: '2024', status: 'Started' }],
        },
        {
            memberId: 900000002,
            userId: 9000002,
            firstName: 'Blake',
            lastName: 'Sample',
            meritBadgesCounseling: [{ meritBadgeId: 20, versionId: 268, version: '2019', status: 'Started' }],
        },
        {
            memberId: 900000003,
            userId: 9000003,
            firstName: 'Casey',
            lastName: 'Testcase',
            meritBadgesCounseling: [{ meritBadgeId: 7, versionId: 415, version: '2025', status: 'Started' }],
        },
    ],
};

describe('gridColumns', () => {
    test('groups leaves under their top number, and options apart', () => {
        const { columns, groups } = gridColumns([
            leaf('1', '1'),
            leaf('2', '2a', '2'),
            leaf('3', '2b', '2'),
            leaf('4', '6(1)', '6 (Option A—Beef Cattle)'),
            leaf('5', '6(4)(a)', '6(4) (Option A—Beef Cattle)'),
            leaf('6', '6(1)', '6 (Option B—Dairy)'),
        ]);

        expect(columns.map(c => c.sub)).toEqual(['', 'a', 'b', '(1)', '(4)(a)', '(1)']);
        expect(groups).toEqual([
            { label: '1', span: 1 },
            { label: '2', span: 2 },
            { label: '6, Option A—Beef Cattle', span: 2 },
            { label: '6, Option B—Dairy', span: 1 },
        ]);
    });
});

describe('a badge that is linked but not started', () => {
    // As Scoutbook lists a newly linked badge: no version or status at all
    const profile = {
        youths: [
            {
                memberId: 900000003,
                userId: 9000003,
                firstName: 'Casey',
                lastName: 'Testcase',
                meritBadgesCounseling: [{ meritBadgeId: 20, versionId: null, version: null, statusId: null, status: null }],
            },
        ],
    };
    const linked = linkedYouths(profile, '20');

    test('is marked as not started', () => {
        expect(linked.get('900000003')).toMatchObject({ notStarted: true, versionId: '', status: '' });
    });

    test('goes with whichever version is chosen, not under "another version"', () => {
        expect(placeScout({ memberId: '900000003', lastName: 'Testcase' }, linked, '382')).toMatchObject({
            section: 'ready',
            versionId: '382',
            version: '',
            status: 'Not started',
            notStarted: true,
        });
        expect(placeScout({ memberId: '900000003', lastName: 'Testcase' }, linked, '415')).toMatchObject({
            section: 'ready',
            versionId: '415',
        });
    });

    test("its record counts as not started only when nothing is recorded", () => {
        expect(recordNotStarted({ status: null, versionId: null, requirements: [] })).toBe(true);
        expect(recordNotStarted({ status: 'Started', versionId: '382', requirements: [] })).toBe(false);
        // A guard: recorded progress is never hidden
        expect(
            recordNotStarted({ status: null, versionId: null, requirements: [{ id: '1', completed: 'True', dateCompleted: '2026-12-01' }] })
        ).toBe(false);
        expect(recordNotStarted(null)).toBe(true);
    });
});

describe('placing Scouts', () => {
    const linked = linkedYouths(dashboard, '20');

    test('only Scouts linked for this badge', () => {
        expect([...linked.keys()]).toEqual(['900000001', '900000002']);
    });

    test('by version, or unlinked', () => {
        const place = (memberId, lastName) =>
            placeScout({ memberId, lastName }, linked, '382');

        expect(place('900000001', 'Example')).toMatchObject({ section: 'ready', firstName: 'Avery', userId: '9000001' });
        expect(place('900000002', 'Sample')).toMatchObject({ section: 'version', version: '2019' });
        expect(place('900000003', 'Testcase')).toMatchObject({ section: 'unlinked', lastName: 'Testcase', userId: '' });
    });
});

describe('linking results', () => {
    test('per Scout, with a whole-request error for the rest', () => {
        const outcomes = linkOutcomes(
            [
                { youthMemberId: 900000001, processed: true },
                { youthMemberId: 900000002, processed: false, message: 'Youth already has a counselor' },
                { errorDesc: 'Something failed' },
            ],
            ['900000001', '900000002', '900000003']
        );

        expect(Object.fromEntries(outcomes)).toEqual({
            900000001: { processed: true, message: '' },
            900000002: { processed: false, message: 'Youth already has a counselor' },
            900000003: { processed: false, message: 'Something failed' },
        });
        expect(refusedSection('Youth already has a counselor')).toBe('assigned');
        expect(refusedSection('Member not found')).toBe('notFound');
    });

    test("a plain error object refuses with Scoutbook's own words", () => {
        // The shape Scoutbook sends with a 409 for a lapsed registration
        const body = {
            errorCode: 'C409',
            message: 'Conflict',
            errorDesc: 'There is no active youth position for the given memberId - memberId: 900000012',
        };
        const outcome = linkOutcomes(body, ['900000012'], 409).get('900000012');

        expect(outcome.processed).toBe(false);
        expect(outcome.message).toBe(
            "There is no active youth position for the given memberId - memberId: 900000012. That means this member ID has no current youth registration in Scoutbook: it may be mistyped, or the Scout's registration may have lapsed."
        );
        expect(refusedSection(outcome.message)).toBe('notFound');
        expect(linkOutcomes({ errorCode: 'C400', message: 'Bad Request' }, ['1'], 400).get('1')).toEqual({
            processed: false,
            message: 'Bad Request',
        });
    });

    test("signed out or a server error isn't a refusal, so it counts as no answer", () => {
        const body = { errorDesc: 'Something broke' };

        expect(linkOutcomes(body, ['1'], 401).size).toBe(0);
        expect(linkOutcomes(body, ['1'], 500).size).toBe(0);
        expect(linkOutcomes([{ youthMemberId: 1, processed: true }], ['1'], 200).get('1').processed).toBe(true);
    });
});

describe('recorded requirements', () => {
    test('completed still needs approval; counselor approved is done', () => {
        const recorded = recordedRequirements({
            status: 'Started',
            requirements: [
                { id: '1', completed: 'True', dateCompleted: '' },
                { id: '2', completed: 'False', dateCompleted: '2026-11-01' },
                { id: '3', completed: 'False', dateCompleted: '', status: 'Counselor Approved' },
                { id: '4', completed: 'True', dateCompleted: '2026-11-01', counselorApprovedDate: '2026-11-02' },
                { id: '5', completed: 'True', dateCompleted: '2026-11-01', status: 'Leader Approved' },
                { id: '6', completed: 'False', dateCompleted: '', status: 'Started' },
                // Leader screens send approved: true with the leader's date and user ID
                { id: '7', completed: 'True', dateCompleted: '2026-11-01', approved: 'True', leaderApprovedDate: '2026-11-03', leaderApprovedUserId: '9000077' },
                // Both approvals: the counselor's counts
                { id: '8', completed: 'True', dateCompleted: '2026-11-01', leaderApprovedDate: '2026-11-03', counselorApprovedDate: '2026-11-04' },
            ],
        });

        expect(recorded.all).toBe(false);
        expect([...recorded.completed]).toEqual(['1', '2']);
        expect([...recorded.leader]).toEqual(['5', '7']);
        expect([...recorded.approved]).toEqual(['3', '4', '8']);
    });

    test('a leader approved requirement is never counselor approved', () => {
        const dates = { completionDate: '2026-11-20', today: '2026-12-10' };

        expect(upgradeItem('5', 'leader', 'approved', dates)).toBe(null);
        expect(upgradeItem('5', 'leader', 'completed', dates)).toBe(null);
        expect(upgradeItem('2', 'completed', 'approved', dates)).toEqual({
            id: 2,
            counselorApprovedDate: '2026-12-10',
        });
    });

    test('a finished badge counts for every requirement, as in Scoutbook', () => {
        for (const status of ['Awarded', 'Leader Approved', 'Counselor Approved']) {
            expect(recordedRequirements({ status, requirements: [] }).all).toBe(true);
        }

        expect(recordedRequirements({ status: 'Leader Signed', requirements: [] }).all).toBe(false);
    });
});

describe('ticking', () => {
    const scout = (memberId, section, completed = [], approved = []) => ({
        memberId,
        userId: memberId === 'a' ? '9000001' : '9000002',
        firstName: '',
        lastName: memberId,
        section,
        versionId: '415',
        version: '2025',
        status: '',
        message: '',
        progress: 'loaded',
        allRecorded: false,
        completed: new Set(completed),
        leader: new Set(),
        approved: new Set(approved),
        checked: new Set(),
    });
    // b has r1 completed and r2 approved; c is in another section
    const start = [scout('a', 'ready'), scout('b', 'ready', ['r1'], ['r2']), scout('c', 'version')];

    test('approving can move completed up to approved', () => {
        const after = toggleColumn(start, 'r1', true);

        expect(after.map(s => [...s.checked])).toEqual([['r1'], ['r1'], []]);
        expect(columnState(after, 'r1', true)).toBe('all');
        expect(columnState(toggleColumn(after, 'r1', true), 'r1', true)).toBe('none');
    });

    test('only completing hides requirements already completed', () => {
        const after = toggleColumn(start, 'r1', false);

        expect(after.map(s => [...s.checked])).toEqual([['r1'], [], []]);
        expect([...toggleCell(start, 'b', 'r1', false)[1].checked]).toEqual([]);
    });

    test('approved requirements and other sections never get a checkbox', () => {
        expect([...toggleCell(start, 'b', 'r2', true)[1].checked]).toEqual([]);
        expect([...toggleCell(start, 'c', 'r3', true)[2].checked]).toEqual([]);
        expect(columnState([scout('b', 'ready', [], ['r2'])], 'r2', true)).toBe('empty');
        expect(columnState([{ ...scout('d', 'ready'), allRecorded: true }], 'r3', true)).toBe('empty');
    });

    test('some ticked shows as some', () => {
        const one = toggleCell(start, 'a', 'r3', true);

        expect(columnState(one, 'r3', true)).toBe('some');
        expect(columnState(toggleColumn(one, 'r3', true), 'r3', true)).toBe('all');
    });

    test('ticks the setting locks are left out of the counts', () => {
        const ticked = toggleColumn(toggleColumn(start, 'r1', true), 'r3', true);

        expect(signOffCounts(ticked, true)).toEqual({ scouts: 2, requirements: 4 });
        expect(signOffCounts(ticked, false)).toEqual({ scouts: 2, requirements: 3 });
    });

    test('sends only what moves each requirement up', () => {
        // Ticked 1 and 3. a has neither; b already has 1 completed.
        const ticked = [
            { ...scout('a', 'ready'), checked: new Set(['1', '3']) },
            { ...scout('b', 'ready', ['1']), checked: new Set(['1', '3']) },
        ];
        const dates = { completionDate: '2026-11-01', today: '2026-12-10' };
        const complete = {
            started: true,
            completed: true,
            dateCompleted: '2026-11-01',
            markedCompletedDate: '2026-12-10',
        };
        const approve = { counselorApprovedDate: '2026-12-10' };

        expect(signOffBody(ticked, { ...dates, approve: true })).toEqual([
            {
                userId: 9000001,
                versionId: 415,
                requirements: [
                    { id: 1, ...complete, ...approve },
                    { id: 3, ...complete, ...approve },
                ],
            },
            {
                userId: 9000002,
                versionId: 415,
                requirements: [
                    { id: 1, ...approve },
                    { id: 3, ...complete, ...approve },
                ],
            },
        ]);
        // Only completing: b's requirement 1 is already completed, so it's skipped
        expect(signOffBody(ticked, { ...dates, approve: false })).toEqual([
            {
                userId: 9000001,
                versionId: 415,
                requirements: [
                    { id: 1, ...complete },
                    { id: 3, ...complete },
                ],
            },
            { userId: 9000002, versionId: 415, requirements: [{ id: 3, ...complete }] },
        ]);
    });
});

const classScout = (memberId, overrides = {}) => ({
    memberId,
    userId: `9${memberId}`,
    firstName: '',
    lastName: memberId,
    section: 'ready',
    versionId: '415',
    version: '2025',
    status: 'Started',
    message: '',
    progress: 'loaded',
    allRecorded: false,
    completed: new Set(),
    leader: new Set(),
    approved: new Set(),
    checked: new Set(),
    ...overrides,
});

describe('the class grid', () => {
    test('a leader approved requirement is locked and never sent', () => {
        const settings = { approve: true, completionDate: '2026-11-20', today: '2026-12-10' };
        // r1 nothing, r2 completed, r3 leader approved; r3 ticked anyway
        const scout = classScout('a', {
            completed: new Set(['r2']),
            leader: new Set(['r3']),
            checked: new Set(['r3']),
        });

        expect(['r1', 'r2', 'r3'].map(id => isLocked(scout, id, true))).toEqual([false, false, true]);
        expect(isLocked(scout, 'r3', false)).toBe(true);
        expect(scoutSignOff(scout, settings)).toBe(null);

        const [ticked] = toggleColumn([scout], 'r3', true);

        expect(ticked.checked.has('r3')).toBe(true); // unchanged: nothing to tick
        expect(columnState([scout], 'r3', true)).toBe('empty');

        const row = toggleRow([{ ...scout, checked: new Set() }], 'a', ['r1', 'r2', 'r3'], true);

        expect([...row[0].checked]).toEqual(['r1', 'r2']);
        // r1 is new work; r2 was completed, so it gets only the approval
        expect(scoutSignOff(row[0], settings).requirements.map(item => Object.keys(item).length)).toEqual([
            6, 2,
        ]);
    });

    test('a finished badge stays in the grid, done, from the profile or the record', () => {
        const linked = linkedYouths(
            {
                youths: [
                    {
                        memberId: 900000007,
                        userId: 9000007,
                        firstName: 'Gray',
                        lastName: 'Fixture',
                        meritBadgesCounseling: [{ meritBadgeId: 7, versionId: 347, version: '2023', status: 'Leader Approved' }],
                    },
                ],
            },
            '7'
        );

        const placed = placeScout({ memberId: '900000007', lastName: 'Fixture' }, linked, '415');

        // No record to read: the badge's status says every requirement is done
        expect(placed).toMatchObject({ section: 'finished', allRecorded: true, progress: 'loaded' });

        const read = applyRecord(classScout('a'), {
            progress: 'loaded',
            recorded: { all: true, completed: new Set(), leader: new Set(), approved: new Set() },
        });

        expect(read).toMatchObject({ section: 'finished', allRecorded: true });

        for (const scout of [placed, read]) {
            expect(inGrid(scout)).toBe(true);
            expect(canTick(scout)).toBe(false);
            expect(requirementState(scout, 'r1')).toBe('approved');
            expect(rowState(scout, ['r1', 'r2'], true)).toBe('empty');
        }

        expect(inGrid(classScout('b', { section: 'version' }))).toBe(false);
    });

    test("nothing can be ticked until the Scout's record is read", () => {
        const waiting = [classScout('a', { progress: 'loading' })];

        expect(columnState(waiting, 'r1', true)).toBe('empty');
        expect([...toggleCell(waiting, 'a', 'r1', true)[0].checked]).toEqual([]);
        expect(rowState(waiting[0], ['r1'], true)).toBe('empty');

        const failed = applyRecord(classScout('a'), { progress: 'failed', message: 'Nope' });

        expect(failed).toMatchObject({ progress: 'failed', message: 'Nope' });
    });

    test('the row box ticks or clears what can move up for one Scout', () => {
        const columns = ['r1', 'r2', 'r3'];
        const start = [classScout('a', { completed: new Set(['r1']), approved: new Set(['r2']) })];
        const all = toggleRow(start, 'a', columns, true);

        expect([...all[0].checked]).toEqual(['r1', 'r3']);
        expect(rowState(all[0], columns, true)).toBe('all');
        expect([...toggleRow(all, 'a', columns, true)[0].checked]).toEqual([]);
        // Only completing: r1 is already completed, so only r3 is left
        expect([...toggleRow(start, 'a', columns, false)[0].checked]).toEqual(['r3']);
    });

    test('only completing drops ticks on completed requirements, so they stay gone', () => {
        const ticked = [classScout('a', { completed: new Set(['r1']), checked: new Set(['r1', 'r2']) })];
        const completing = dropLocked(ticked, false);

        expect([...completing[0].checked]).toEqual(['r2']);
        expect([...dropLocked(completing, true)[0].checked]).toEqual(['r2']);
        expect(dropLocked(ticked, true)[0]).toBe(ticked[0]);
    });

    test('a completion date is needed only when something gets completed', () => {
        const ticked = [classScout('a', { completed: new Set(['r1']), checked: new Set(['r1']) })];

        expect(needsCompletionDate(ticked, true)).toBe(false);
        expect(needsCompletionDate([classScout('b', { checked: new Set(['r1']) })], true)).toBe(true);
    });

    test("one Scout's write, and how it went", () => {
        const settings = { approve: true, completionDate: '2026-11-01', today: '2026-12-10' };

        expect(scoutSignOff(classScout('a', { userId: '9000001', checked: new Set(['5']) }), settings)).toEqual({
            userId: 9000001,
            versionId: 415,
            requirements: [
                {
                    id: 5,
                    started: true,
                    completed: true,
                    dateCompleted: '2026-11-01',
                    markedCompletedDate: '2026-12-10',
                    counselorApprovedDate: '2026-12-10',
                },
            ],
        });
        expect(scoutSignOff(classScout('a'), settings)).toBe(null);

        const answer = {
            ok: true,
            status: 200,
            body: [{ userId: 9000001, requirements: [{ id: 5, status: 'Success' }, { id: 6, status: 'Fail', message: 'Locked' }] }],
        };

        expect(scoutOutcome(answer, ['5', '6'])).toEqual({
            saved: ['5'],
            failed: [{ id: '6', message: 'Locked' }],
            stop: false,
        });
        expect(scoutOutcome({ ok: false, status: 401, body: null }, ['5']).stop).toBe(true);
    });

    test("linking uses the counselor's own Add Youths shape", () => {
        expect(linkBody('100000001', '7', [{ memberId: '900000008', lastName: 'Van Specimen' }])).toEqual([
            {
                counselorMemberId: 100000001,
                youths: [
                    {
                        youthLastName: 'Van Specimen',
                        youthMemberId: 900000008,
                        meritBadgesCounseling: [{ meritBadgeId: 7 }],
                    },
                ],
            },
        ]);
    });

    test('Scouts outside the grid are grouped by version, then by section; finished ones stay in the grid', () => {
        const groups = sectionGroups([
            classScout('ready'),
            classScout('z', { section: 'version', versionId: '347', version: '2023' }),
            classScout('y', { section: 'version', versionId: '347', version: '2023' }),
            classScout('x', { section: 'finished' }),
            classScout('w', { section: 'unlinked' }),
            classScout('v', { section: 'notFound', message: 'Youth member not found' }),
        ]);

        expect(groups.map(group => [group.title, group.scouts.map(scout => scout.memberId)])).toEqual([
            ['On the 2023 requirements', ['y', 'z']],
            ['Not linked to you for this badge yet', ['w']],
            ["Couldn't be linked", ['v']],
        ]);
    });
});

describe('changing version', () => {
    // Newest first, as the version drop-down lists them
    const versions = [{ versionId: '500' }, { versionId: '415' }, { versionId: '347' }];

    test("follows Scoutbook's rule: one version ahead keeps progress", () => {
        expect(versionMove(versions, '415', '500')).toBe('next');
        expect(versionMove(versions, '347', '500')).toBe('skip');
        expect(versionMove(versions, '500', '415')).toBe('back');
        expect(versionMove(versions, '415', '415')).toBe('same');
        expect(versionMove(versions, '999', '500')).toBe('unknown');
    });

    test('a badge marked complete keeps its version', () => {
        expect(badgeMarkedComplete({ status: 'Started', markedCompletedDate: '', dateCompleted: '' })).toBe(false);
        expect(badgeMarkedComplete({ markedCompletedDate: '2026-11-05T00:00:00' })).toBe(true);
        expect(badgeMarkedComplete({ dateCompleted: '2026-11-05' })).toBe(true);
        expect(badgeMarkedComplete(null)).toBe(false);
    });
});

describe('fixing a typo in a Scout', () => {
    const roster = [
        { memberId: '900000001', lastName: 'Example' },
        { memberId: '900000002', lastName: 'Smaple' },
        { memberId: '900000003', lastName: 'Testcase' },
    ];

    test('replaces the Scout in place, tidying spaces and dashes', () => {
        const result = editScout(roster, '900000002', {
            lastName: '  Van   Sample ',
            memberId: '900 000-020',
        });

        expect(result.roster.map(scout => scout.memberId)).toEqual([
            '900000001',
            '900000020',
            '900000003',
        ]);
        expect(result.scout).toEqual({ memberId: '900000020', lastName: 'Van Sample' });
        expect(roster[1].lastName).toBe('Smaple');
    });

    test('keeps the same member ID when only the name changes', () => {
        const result = editScout(roster, '900000002', {
            lastName: 'Sample',
            memberId: '900000002',
        });

        expect(result.scout).toEqual({ memberId: '900000002', lastName: 'Sample' });
    });

    test('explains what is wrong instead of saving', () => {
        const problem = change => editScout(roster, '900000002', change).problem;

        expect(problem({ lastName: '', memberId: '900000002' })).toMatch(/last name/);
        expect(problem({ lastName: 'Sample2', memberId: '900000002' })).toMatch(/digits/);
        expect(problem({ lastName: 'Sample', memberId: '9000x' })).toMatch(/all digits/);
        expect(problem({ lastName: 'Sample', memberId: '900000003' })).toBe(
            'Member ID 900000003 is already in the class, as Testcase.'
        );
        expect(editScout(roster, '1', { lastName: 'A', memberId: '900000009' }).problem).toMatch(
            /isn't in the class/
        );
    });
});

describe('checking typed Scout details', () => {
    test('tidies spaces and dashes', () => {
        expect(checkScoutDetails({ lastName: ' Van  Demo ', memberId: '900 000-005' })).toEqual({
            scout: { memberId: '900000005', lastName: 'Van Demo' },
        });
    });

    test('says what is wrong', () => {
        expect(checkScoutDetails({ lastName: ' ', memberId: '900000005' }).problem).toMatch(/last name/);
        expect(checkScoutDetails({ lastName: 'Demo5', memberId: '900000005' }).problem).toMatch(/digits/);
        expect(checkScoutDetails({ lastName: 'Demo', memberId: '' }).problem).toMatch(/all digits/);
    });
});

describe('signing off in parts', () => {
    test('a long badge goes in writes of at most the part size, in grid order', () => {
        const element = {
            userId: 9000001,
            versionId: 415,
            requirements: Array.from({ length: 23 }, (_, index) => ({ id: index + 1 })),
        };
        const parts = signOffParts(element, 10);

        expect(parts.map(part => part.requirements.length)).toEqual([10, 10, 3]);
        expect(parts.every(part => part.userId === 9000001 && part.versionId === 415)).toBe(true);
        expect(parts.flatMap(part => part.requirements.map(item => item.id))).toEqual(
            element.requirements.map(item => item.id)
        );
        expect(signOffParts({ ...element, requirements: element.requirements.slice(0, 4) }, 10)).toHaveLength(1);
    });

    test('saved requirements show as recorded before the record is read again', () => {
        const recorded = {
            all: false,
            completed: new Set(['r1']),
            leader: new Set(['r3']),
            approved: new Set(),
        };
        const approved = withSaved(recorded, ['r1', 'r2'], true);

        expect([...approved.approved].sort()).toEqual(['r1', 'r2']);
        expect([...approved.completed]).toEqual([]);

        const completed = withSaved(recorded, ['r2', 'r3'], false);

        expect([...completed.completed].sort()).toEqual(['r1', 'r2']);
        expect([...completed.leader]).toEqual(['r3']);
        // The record it came from is left alone
        expect([...recorded.completed]).toEqual(['r1']);
    });
});
