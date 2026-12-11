import { describe, expect, test } from 'bun:test';
import { recordedRequirements } from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/class-roster.ts';
import {
    changeBody,
    choicesFor,
    columnState,
    planChanges,
    readOutcome,
    toggleColumn,
    togglePick,
} from '../../src/assets/admin/scoutbook-tools/scout-progress/progress-changes.ts';

const line = (id, label = id, leaf = true, note = false) => ({ id, label, leaf, note });

// 1 nothing, 2 completed, 3 counselor approved, 4 only a leader approval,
// 5 a parent (its parts are worked out by Scoutbook), 6 a note
const lines = [line('1'), line('2'), line('3'), line('4'), line('5', '5', false), line('6', '6', true, true)];
const recorded = recordedRequirements({
    status: 'Started',
    requirements: [
        { id: '2', completed: 'True', dateCompleted: '2026-11-01', status: 'Completed' },
        { id: '3', completed: 'True', dateCompleted: '2026-11-01', counselorApprovedDate: '2026-11-02' },
        { id: '4', completed: 'True', dateCompleted: '2026-11-01', leaderApprovedDate: '2026-11-02', status: 'Leader Approved' },
    ],
});
const dates = { completionDate: '2026-11-20', today: '2026-12-10' };

describe('what can be changed', () => {
    test('only moves up, and only requirements without parts', () => {
        expect(lines.map(l => choicesFor(l, recorded))).toEqual([
            { complete: true, approve: true },
            { complete: false, approve: true },
            { complete: false, approve: false },
            // A leader approved it: Scoutbook doesn't let the counselor approve it
            { complete: false, approve: false },
            { complete: false, approve: false },
            { complete: false, approve: false },
        ]);
    });

    test('nothing on a badge Scoutbook treats as finished', () => {
        const finished = recordedRequirements({ status: 'Counselor Approved', requirements: [] });

        expect(choicesFor(line('1'), finished)).toEqual({ complete: false, approve: false });
    });
});

describe('picking', () => {
    test('approving also completes; unticking approve clears the row', () => {
        let picks = togglePick(new Map(), '1', 'approve');

        expect(picks.get('1')).toBe('approved');
        // The implied Complete box can't undo it on its own
        expect(togglePick(picks, '1', 'complete').get('1')).toBe('approved');

        picks = togglePick(picks, '1', 'approve');
        expect(picks.has('1')).toBe(false);
        expect(togglePick(picks, '1', 'complete').get('1')).toBe('completed');
    });

    test('the header boxes tick and clear only what can change', () => {
        let picks = toggleColumn(new Map(), lines, recorded, 'approve');

        expect([...picks]).toEqual([['1', 'approved'], ['2', 'approved']]);
        expect(columnState(picks, lines, recorded, 'approve')).toBe('all');
        // Approving 1 completes it too
        expect(columnState(picks, lines, recorded, 'complete')).toBe('all');

        picks = toggleColumn(picks, lines, recorded, 'approve');
        expect(picks.size).toBe(0);

        picks = toggleColumn(picks, lines, recorded, 'complete');
        expect([...picks]).toEqual([['1', 'completed']]);
        expect(columnState(picks, lines, recorded, 'approve')).toBe('none');
    });
});

describe('saving', () => {
    test('plans in table order and drops picks that are no longer a move up', () => {
        const picks = new Map([['4', 'approved'], ['1', 'completed'], ['3', 'approved'], ['2', 'approved']]);

        // 4 is leader approved, so it's never counselor approved
        expect(planChanges(lines, recorded, picks)).toEqual([
            { id: '1', label: '1', from: 'none', to: 'completed' },
            { id: '2', label: '2', from: 'completed', to: 'approved' },
        ]);
    });

    test('sends what Quick Entry sends, minus anything that takes work away', () => {
        const [complete, approveDone, approveNew] = [
            { id: '1', label: '1', from: 'none', to: 'completed' },
            { id: '2', label: '2', from: 'completed', to: 'approved' },
            { id: '1', label: '1', from: 'none', to: 'approved' },
        ];
        const newWork = {
            started: true,
            completed: true,
            dateCompleted: '2026-11-20',
            dateStarted: '2026-11-20',
            markedCompletedDate: '2026-12-10',
        };

        expect(changeBody('9000001', '415', complete, dates)).toEqual([
            { userId: 9000001, versionId: 415, requirements: [{ id: 1, ...newWork }] },
        ]);
        // No `approved` field: Quick Entry's `approved: false` could clear a leader approval
        expect(changeBody('9000001', '415', approveDone, dates)[0].requirements).toEqual([
            { id: 2, counselorApprovedDate: '2026-12-10' },
        ]);
        expect(changeBody('9000001', '415', approveNew, dates)[0].requirements).toEqual([
            { id: 1, ...newWork, counselorApprovedDate: '2026-12-10' },
        ]);
    });
});

describe('reading what Scoutbook answered', () => {
    const answer = (ok, status, body, error) => ({ ok, status, body, error });

    test('a per-requirement status wins, even on a 200', () => {
        const body = [{ userId: 9000001, requirements: [{ id: 7, status: 'Fail', message: 'Date is before the badge was started' }] }];

        expect(readOutcome(answer(true, 200, body), '7')).toEqual({
            ok: false,
            message: 'Date is before the badge was started',
            stop: false,
        });
        expect(readOutcome(answer(true, 200, [{ requirements: [{ id: 7, status: 'Success' }] }]), '7').ok).toBe(true);
        expect(readOutcome(answer(false, 400, [{ requirements: [{ id: 7, status: 'Success' }] }]), '7').ok).toBe(true);
    });

    test('a 200 without details counts as saved', () => {
        expect(readOutcome(answer(true, 200, null), '7')).toEqual({ ok: true, message: '', stop: false });
    });

    test('signed out, refused, server errors and no answer stop the run', () => {
        expect(readOutcome(answer(false, 401, null), '7')).toMatchObject({ ok: false, stop: true });
        expect(readOutcome(answer(false, 403, null), '7')).toMatchObject({ ok: false, stop: true });
        expect(readOutcome(answer(false, 502, null), '7')).toMatchObject({ ok: false, stop: true });
        expect(readOutcome(answer(false, 0, null, 'Scoutbook did not answer in time'), '7')).toEqual({
            ok: false,
            message: 'No answer from Scoutbook (Scoutbook did not answer in time), so it may or may not have saved',
            stop: true,
        });
    });

    test('other refusals fail one requirement and carry on', () => {
        expect(readOutcome(answer(false, 400, { message: 'Bad date' }), '7')).toEqual({
            ok: false,
            message: 'Scoutbook refused it (status 400: Bad date)',
            stop: false,
        });
    });
});
