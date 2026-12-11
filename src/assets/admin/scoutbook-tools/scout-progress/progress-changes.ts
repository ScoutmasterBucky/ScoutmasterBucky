/**
 * Changes picked on the Single Merit Badge page, and how each one is saved.
 *
 * Modelled on Scoutbook's own Quick Entry (on a Scout's merit badge page),
 * with two differences:
 *   - it only ever moves a requirement up (nothing, completed, counselor
 *     approved) and never sends `completed: false` or `approved: false`;
 *   - approving always records a counselor approval, even when the counselor
 *     is also one of the Scout's unit leaders (Quick Entry records a leader
 *     approval then, which doesn't count as the counselor's).
 *
 * A requirement a leader already approved gets no checkboxes: Scoutbook
 * doesn't let the counselor approve it, so a counselor approval is never
 * sent for it.
 *
 * Like Quick Entry, only requirements without parts can be marked; Scoutbook
 * works out the parents itself.
 */
import {
    recordedState,
    upgradeItem,
    type Recorded,
    type RequirementState,
} from '../merit-badge-signoff/class-roster';
export { readOutcome, type Outcome } from '../write-outcome';

export type Upgrade = 'completed' | 'approved';
export type Kind = 'complete' | 'approve';
export type ColumnState = 'all' | 'some' | 'none' | 'empty';

/** The parts of a requirement line these rules need. */
export interface Pickable {
    id: string;
    label: string;
    leaf: boolean;
    note: boolean;
}

export interface Choices {
    complete: boolean;
    approve: boolean;
}

export interface PlannedChange {
    id: string;
    label: string;
    from: RequirementState;
    to: Upgrade;
}


/** Which checkboxes a requirement gets: only moves up are offered. */
export function choicesFor(line: Pickable, recorded: Recorded): Choices {
    if (recorded.all || !line.leaf || line.note) {
        return { complete: false, approve: false };
    }

    const state = recordedState(recorded, line.id);

    return {
        complete: state === 'none',
        approve: state === 'none' || state === 'completed',
    };
}

/** Ticks or unticks one checkbox. Approving a requirement also completes it. */
export function togglePick(
    picks: Map<string, Upgrade>,
    id: string,
    kind: Kind
): Map<string, Upgrade> {
    const next = new Map(picks);
    const current = next.get(id);

    if (kind === 'approve') {
        if (current === 'approved') {
            next.delete(id);
        } else {
            next.set(id, 'approved');
        }
    } else if (current === 'completed') {
        next.delete(id);
    } else if (!current) {
        next.set(id, 'completed');
    }

    return next;
}

function openLines(lines: Pickable[], recorded: Recorded, kind: Kind): Pickable[] {
    return lines.filter(line => choicesFor(line, recorded)[kind]);
}

/** Ticked counts for the header checkbox; approving counts as completing too. */
function isTicked(picks: Map<string, Upgrade>, id: string, kind: Kind): boolean {
    const pick = picks.get(id);

    return kind === 'approve' ? pick === 'approved' : !!pick;
}

export function columnState(
    picks: Map<string, Upgrade>,
    lines: Pickable[],
    recorded: Recorded,
    kind: Kind
): ColumnState {
    const open = openLines(lines, recorded, kind);

    if (!open.length) {
        return 'empty';
    }

    const ticked = open.filter(line => isTicked(picks, line.id, kind)).length;

    if (ticked === open.length) {
        return 'all';
    }

    return ticked ? 'some' : 'none';
}

/** The header checkbox: clears the column when all are ticked, else ticks all. */
export function toggleColumn(
    picks: Map<string, Upgrade>,
    lines: Pickable[],
    recorded: Recorded,
    kind: Kind
): Map<string, Upgrade> {
    const clear = columnState(picks, lines, recorded, kind) === 'all';
    const next = new Map(picks);

    for (const line of openLines(lines, recorded, kind)) {
        const current = next.get(line.id);

        if (kind === 'approve') {
            if (clear) {
                next.delete(line.id);
            } else {
                next.set(line.id, 'approved');
            }
        } else if (clear) {
            if (current === 'completed') {
                next.delete(line.id);
            }
        } else if (!current) {
            next.set(line.id, 'completed');
        }
    }

    return next;
}

/**
 * The changes Save would send, in table order. Picks that are no longer a
 * move up (the record changed since) are left out.
 */
export function planChanges(
    lines: Pickable[],
    recorded: Recorded,
    picks: Map<string, Upgrade>
): PlannedChange[] {
    const result: PlannedChange[] = [];

    for (const line of lines) {
        const to = picks.get(line.id);
        const choices = choicesFor(line, recorded);

        if (!to || !(to === 'approved' ? choices.approve : choices.complete)) {
            continue;
        }

        result.push({
            id: line.id,
            label: line.label,
            from: recordedState(recorded, line.id),
            to,
        });
    }

    return result;
}

/** The write for one change: one Scout, one requirement. */
export function changeBody(
    userId: string,
    versionId: string,
    change: PlannedChange,
    dates: { completionDate: string; today: string }
): { userId: number; versionId: number; requirements: Record<string, unknown>[] }[] {
    const item = upgradeItem(change.id, change.from, change.to, dates, true);

    return [
        {
            userId: Number(userId),
            versionId: Number(versionId),
            requirements: item ? [item] : [],
        },
    ];
}
