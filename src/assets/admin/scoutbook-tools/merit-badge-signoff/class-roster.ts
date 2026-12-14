/**
 * The class being signed off: which Scouts are in it, which section each
 * belongs in, and which requirements are ticked. Pure functions, so the
 * component stays thin and this stays testable.
 */
import type { ApiResponse } from '../bridge-client';
import { readOutcome } from '../write-outcome';
import type { RequirementNode } from './requirement-tree';
import { dateOnly, findArray, isNotStarted, linkedEntries } from './setup-data';

export { isNotStarted };
import { MEMBER_ID, type PastedScout } from './paste-parser';

export interface Column {
    /** The API's requirement id. */
    id: string;
    /** The full number, such as "4a(1)". */
    label: string;
    /** The number under its group heading, such as "a(1)"; "" for "4". */
    sub: string;
    text: string;
}

export interface HeaderGroup {
    label: string;
    span: number;
}

/**
 * ready: linked to you on the chosen version, so they get the grid.
 * version: linked to you on another version of the badge.
 * finished: the badge is already counselor approved, leader approved or
 *   awarded, so there's nothing to sign off (Scoutbook's Class Entry won't
 *   select them either). They stay in the grid, every requirement checked,
 *   with nothing to tick.
 * unlinked: not linked to you for this badge yet.
 * assigned: Scoutbook refused because someone else counsels them.
 * notFound: Scoutbook refused for another reason, usually a mistyped ID.
 */
export type Section = 'ready' | 'version' | 'finished' | 'unlinked' | 'assigned' | 'notFound';

/** Badge statuses that mean the counselor's part is over. */
const FINISHED = /counselor approved|leader approved|awarded/i;

export function isFinished(status: string): boolean {
    return FINISHED.test(status);
}

/** Scouts shown in the grid: those to sign off, and those already finished. */
export function inGrid(scout: Pick<ClassScout, 'section'>): boolean {
    return scout.section === 'ready' || scout.section === 'finished';
}

export interface LinkedYouth {
    memberId: string;
    userId: string;
    firstName: string;
    lastName: string;
    versionId: string;
    version: string;
    status: string;
    /** Linked, but the badge isn't started, so it's on no version yet. */
    notStarted: boolean;
}

export interface ClassScout {
    memberId: string;
    userId: string;
    firstName: string;
    lastName: string;
    section: Section;
    versionId: string;
    version: string;
    status: string;
    /**
     * The badge isn't started, so the Scout goes with whichever version is
     * chosen, as in Scoutbook's Bulk Entry. Signing off starts it on that one.
     */
    notStarted: boolean;
    /** Scoutbook's message, for the assigned and notFound sections. */
    message: string;
    progress: 'unknown' | 'loading' | 'loaded' | 'failed';
    /**
     * The badge itself is already counselor approved, leader approved or
     * awarded, so every requirement counts as approved. Scoutbook's own Bulk
     * Entry treats these Scouts as finished, too.
     */
    allRecorded: boolean;
    /** Requirement ids Scoutbook has as completed (still waiting for approval). */
    completed: Set<string>;
    /**
     * Requirement ids a leader approved, without a counselor approval.
     * Scoutbook doesn't let the counselor approve these, so they're never
     * sent.
     */
    leader: Set<string>;
    /** Requirement ids Scoutbook has as counselor approved (done). */
    approved: Set<string>;
    /** Requirement ids ticked in the grid. */
    checked: Set<string>;
}

export interface Recorded {
    all: boolean;
    completed: Set<string>;
    /** Leader approved, with no counselor approval. */
    leader: Set<string>;
    approved: Set<string>;
}

/**
 * Where a requirement stands. Completed still needs the counselor's
 * approval; counselor approved means it's done. Leader approved (a unit
 * leader's "Approved", with no counselor approval) can't move: Scoutbook
 * doesn't let the counselor approve a requirement a leader already approved.
 */
export type RequirementState = 'none' | 'completed' | 'leader' | 'approved';

/** The footer's settings for Process. */
export interface SignOff {
    /**
     * "Counselor approved", ticked by default: approve the ticked
     * requirements (completing any that aren't yet). Unticked: only mark them
     * completed, to be approved later.
     */
    approve: boolean;
    /** YYYY-MM-DD: when the work was done, for requirements not yet completed. */
    completionDate: string;
    /** YYYY-MM-DD: today, the entry and approval date. */
    today: string;
}

export type ColumnState = 'all' | 'some' | 'none' | 'empty';

/** "8a(1)" under "8" is "a(1)"; "6(4)(a)" under "6" is "(4)(a)". */
function topNumber(label: string): string {
    return (label.match(/^\d+/) || [label])[0];
}

/**
 * One column per leaf requirement, and the headings above them: the
 * top-level number, plus the option for badges with options, so "6" for
 * Animal Science becomes one heading per option.
 */
export function gridColumns(leaves: RequirementNode[]): {
    columns: Column[];
    groups: HeaderGroup[];
} {
    const columns: Column[] = [];
    const groups: HeaderGroup[] = [];
    let lastKey = '';

    for (const leaf of leaves) {
        const top = topNumber(leaf.label);
        const option = (leaf.group.match(/\((Option[^)]*)\)/) || [])[1] || '';
        const key = `${top}|${option}`;

        columns.push({
            id: leaf.id,
            label: leaf.label,
            sub: leaf.label.slice(top.length),
            text: leaf.text,
        });

        if (key === lastKey) {
            groups[groups.length - 1].span += 1;
        } else {
            groups.push({ label: option ? `${top}, ${option}` : top, span: 1 });
            lastKey = key;
        }
    }

    return { columns, groups };
}

/** The Scouts linked to you for one badge, by member ID. */
export function linkedYouths(
    profile: unknown,
    badgeId: string
): Map<string, LinkedYouth> {
    const result = new Map<string, LinkedYouth>();

    for (const { youth, entry, memberId } of linkedEntries(profile, badgeId)) {
        result.set(memberId, {
            memberId,
            userId: String(youth.userId ?? ''),
            firstName: String(youth.firstName ?? ''),
            lastName: String(youth.lastName ?? ''),
            versionId: String(entry.versionId ?? ''),
            version: String(entry.version ?? ''),
            status: String(entry.status ?? ''),
            notStarted: isNotStarted(entry.status, entry.versionId),
        });
    }

    return result;
}

/** A Scout for the class, placed by what the dashboard says about them. */
export function placeScout(
    scout: PastedScout,
    linked: Map<string, LinkedYouth>,
    versionId: string
): ClassScout {
    const youth = linked.get(scout.memberId);
    const notStarted = !!youth?.notStarted;
    // A finished badge counts for every requirement, so there's no record to read
    const finished = !!youth && isFinished(youth.status);

    return {
        memberId: scout.memberId,
        userId: youth?.userId || '',
        firstName: youth?.firstName || '',
        lastName: youth?.lastName || scout.lastName,
        section: !youth
            ? 'unlinked'
            : finished
              ? 'finished'
              : notStarted || youth.versionId === versionId
                ? 'ready'
                : 'version',
        versionId: notStarted ? versionId : youth?.versionId || '',
        version: notStarted ? '' : youth?.version || '',
        status: notStarted ? 'Not started' : youth?.status || '',
        notStarted,
        message: '',
        progress: finished ? 'loaded' : 'unknown',
        allRecorded: finished,
        completed: new Set(),
        leader: new Set(),
        approved: new Set(),
        checked: new Set(),
    };
}

export interface LinkOutcome {
    processed: boolean;
    message: string;
}

/**
 * Scoutbook's refusal as it wrote it, followed by what it means when we
 * recognize it.
 */
export function refusalText(message: string): string {
    const said = message.trim();

    if (/no active youth position/i.test(said)) {
        return `${said.replace(/[.\s]+$/, '')}. That means this member ID has no current youth registration in Scoutbook: it may be mistyped, or the Scout's registration may have lapsed.`;
    }

    return said;
}

/**
 * Per-Scout results of assignToYouth, by member ID. The tools link one Scout
 * per request, so each refusal belongs to that Scout. A whole-request
 * failure gives every Scout its message: either a list item with only
 * `errorDesc`, or (with a 4xx status other than 401) a plain object such as
 * `{errorCode: "C409", message: "Conflict", errorDesc: "There is no active
 * youth position for the given memberId - memberId: …"}`. Signed out or a
 * server error isn't read as a refusal, so callers can treat it as no
 * answer.
 */
export function linkOutcomes(
    body: unknown,
    memberIds: string[],
    status?: number
): Map<string, LinkOutcome> {
    const rows = Array.isArray(body) ? body : [];
    const result = new Map<string, LinkOutcome>();
    const record =
        body && typeof body === 'object' && !Array.isArray(body)
            ? (body as Record<string, unknown>)
            : null;
    const refusal =
        status === undefined || (status >= 400 && status < 500 && status !== 401);
    const whole =
        rows.find(row => row && row.errorDesc && !row.youthMemberId) ||
        (record && refusal && (record.errorDesc || record.message) ? record : null);

    for (const row of rows) {
        if (row && row.youthMemberId !== undefined) {
            result.set(String(row.youthMemberId), {
                processed: row.processed === true || row.processed === 'true',
                message: refusalText(String(row.message || '')),
            });
        }
    }

    if (whole) {
        const message = refusalText(String(whole.errorDesc || whole.message));

        for (const id of memberIds) {
            if (!result.has(id)) {
                result.set(id, { processed: false, message });
            }
        }
    }

    return result;
}

/**
 * Which section a refused Scout goes in. Scoutbook's exact messages aren't
 * documented, so anything that mentions a counselor or an assignment counts
 * as "already assigned", and the message is always shown as well.
 */
export function refusedSection(message: string): Section {
    return /counsel|assign/i.test(message) ? 'assigned' : 'notFound';
}

/**
 * Where a Scout's requirements stand, from
 * GET /advancements/v2/youth/{userId}/meritBadges/{badgeId}/requirements.
 * A badge that is approved or awarded may list no requirements at all, so
 * its own status counts for every requirement.
 */
export function recordedRequirements(body: unknown): Recorded {
    const badgeStatus = String((body as any)?.status ?? '');
    const rows =
        findArray(body, item => 'id' in item && ('completed' in item || 'dateCompleted' in item)) ||
        [];
    const completed = new Set<string>();
    const leader = new Set<string>();
    const approved = new Set<string>();

    for (const row of rows) {
        const id = String(row.id);
        const status = String(row.status ?? '');

        if (dateOnly(row.counselorApprovedDate) || /counselor approved/i.test(status)) {
            approved.add(id);
        } else if (leaderApproved(row)) {
            leader.add(id);
        } else if (
            String(row.completed).toLowerCase() === 'true' ||
            !!dateOnly(row.dateCompleted) ||
            /complete|approved|awarded/i.test(status)
        ) {
            completed.add(id);
        }
    }

    return {
        all: isFinished(badgeStatus),
        completed,
        leader,
        approved,
    };
}

/**
 * A unit leader's approval on a requirement row: `leaderApprovedDate` (with
 * `leaderApprovedUserId` and names), or `approved: true`, which leader
 * screens send with it. Read only when there's no counselor approval.
 */
function leaderApproved(row: Record<string, any>): boolean {
    const yes = (value: unknown) => value === true || String(value).toLowerCase() === 'true';

    return (
        !!dateOnly(row.leaderApprovedDate) ||
        yes(row.leaderApproved) ||
        yes(row.approved) ||
        /leader approved/i.test(String(row.status ?? ''))
    );
}

/**
 * Whether a Scout's record for a badge (the same GET) shows it not started:
 * no status or no version, and no requirement with anything recorded. The
 * last part is a guard, so existing progress is never hidden.
 */
export function recordNotStarted(body: unknown): boolean {
    const record = body as any;

    if (!isNotStarted(record?.status, record?.versionId)) {
        return false;
    }

    const recorded = recordedRequirements(body);

    return (
        !recorded.all &&
        !recorded.completed.size &&
        !recorded.leader.size &&
        !recorded.approved.size
    );
}

/** A Scout's record as read for the grid, by userId. */
export type RecordState =
    | { progress: 'loading' }
    | { progress: 'failed'; message: string }
    | { progress: 'loaded'; recorded: Recorded };

/**
 * Lays a record over a Scout. One whose badge turns out to be finished moves
 * to the finished section.
 */
export function applyRecord(scout: ClassScout, record: RecordState): ClassScout {
    if (record.progress !== 'loaded') {
        return {
            ...scout,
            progress: record.progress,
            message: record.progress === 'failed' ? record.message : scout.message,
        };
    }

    const { recorded } = record;

    return {
        ...scout,
        progress: 'loaded',
        section: recorded.all && scout.section === 'ready' ? 'finished' : scout.section,
        allRecorded: recorded.all,
        completed: recorded.completed,
        leader: recorded.leader,
        approved: recorded.approved,
    };
}

export function requirementState(scout: ClassScout, columnId: string): RequirementState {
    if (scout.allRecorded) {
        return 'approved';
    }

    return recordedState(scout, columnId);
}

/** Where one requirement stands in a Scout's record. */
export function recordedState(
    recorded: Pick<Recorded, 'completed' | 'leader' | 'approved'>,
    id: string
): RequirementState {
    if (recorded.approved.has(id)) {
        return 'approved';
    }

    if (recorded.leader.has(id)) {
        return 'leader';
    }

    return recorded.completed.has(id) ? 'completed' : 'none';
}

/**
 * How far each state is along. Leader approved counts as far as counselor
 * approved, so nothing is ever sent for it: Scoutbook doesn't let the
 * counselor approve a requirement a leader already approved.
 */
const LEVEL: Record<RequirementState, number> = { none: 0, completed: 1, leader: 2, approved: 2 };

/**
 * One requirement for a write to
 * POST /advancements/v2/youth/meritBadges/{badgeId}/requirements, with only
 * the fields that move it up from `from` to `to`. Null when it's already
 * there, since nothing is ever taken away, and always null for a leader
 * approved requirement.
 *
 * - Not yet completed: started, completed, the completion date and today's
 *   entry date. Scoutbook's Quick Entry also sends `dateStarted` (the
 *   completion date); its counselor Bulk Entry doesn't.
 * - Approving: today's counselorApprovedDate. One already completed gets only
 *   that, keeping its own completion date.
 */
export function upgradeItem(
    id: string,
    from: RequirementState,
    to: 'completed' | 'approved',
    dates: { completionDate: string; today: string },
    withStartDate = false
): Record<string, unknown> | null {
    if (from === 'leader' || LEVEL[from] >= LEVEL[to]) {
        return null;
    }

    const item: Record<string, unknown> = { id: Number(id) };

    if (from === 'none') {
        item.started = true;
        item.completed = true;
        item.dateCompleted = dates.completionDate;

        if (withStartDate) {
            item.dateStarted = dates.completionDate;
        }

        item.markedCompletedDate = dates.today;
    }

    if (to === 'approved') {
        item.counselorApprovedDate = dates.today;
    }

    return item;
}

/**
 * No checkbox when the requirement already has what Process would give it,
 * or more, or when a leader approved it (Scoutbook doesn't let the counselor
 * approve it then). Nothing is ever taken away: approving moves none or
 * completed up to approved, and completing moves none up to completed.
 */
export function isLocked(scout: ClassScout, columnId: string, approve: boolean): boolean {
    const state = requirementState(scout, columnId);

    return state === 'approved' || state === 'leader' || (!approve && state === 'completed');
}

/**
 * Only Scouts in the grid whose record was read can be ticked. Without the
 * record, a tick could overwrite a completion date already there.
 */
export function canTick(scout: ClassScout): boolean {
    return scout.section === 'ready' && scout.progress === 'loaded' && !scout.allRecorded;
}

/** Cells that can be ticked: Scouts in the grid, requirements that can move up. */
function eligible(scouts: ClassScout[], columnId: string, approve: boolean): ClassScout[] {
    return scouts.filter(scout => canTick(scout) && !isLocked(scout, columnId, approve));
}

export function columnState(
    scouts: ClassScout[],
    columnId: string,
    approve: boolean
): ColumnState {
    const open = eligible(scouts, columnId, approve);

    if (!open.length) {
        return 'empty';
    }

    const ticked = open.filter(scout => scout.checked.has(columnId)).length;

    if (ticked === open.length) {
        return 'all';
    }

    return ticked ? 'some' : 'none';
}

/** The header checkbox: clears the column when all are ticked, else ticks all. */
export function toggleColumn(
    scouts: ClassScout[],
    columnId: string,
    approve: boolean
): ClassScout[] {
    const tick = columnState(scouts, columnId, approve) !== 'all';
    const open = new Set(eligible(scouts, columnId, approve));

    return scouts.map(scout => {
        if (!open.has(scout)) {
            return scout;
        }

        const checked = new Set(scout.checked);

        if (tick) {
            checked.add(columnId);
        } else {
            checked.delete(columnId);
        }

        return { ...scout, checked };
    });
}

export function toggleCell(
    scouts: ClassScout[],
    memberId: string,
    columnId: string,
    approve: boolean
): ClassScout[] {
    return scouts.map(scout => {
        if (
            scout.memberId !== memberId ||
            !canTick(scout) ||
            isLocked(scout, columnId, approve)
        ) {
            return scout;
        }

        const checked = new Set(scout.checked);

        if (checked.has(columnId)) {
            checked.delete(columnId);
        } else {
            checked.add(columnId);
        }

        return { ...scout, checked };
    });
}

/**
 * Drops ticks the "Counselor approved" setting locks, such as completed
 * requirements when only completing. Kept, they would come back ticked when
 * the setting is turned on again, unseen.
 */
export function dropLocked(scouts: ClassScout[], approve: boolean): ClassScout[] {
    return scouts.map(scout => {
        const kept = [...scout.checked].filter(id => !isLocked(scout, id, approve));

        return kept.length === scout.checked.size
            ? scout
            : { ...scout, checked: new Set(kept) };
    });
}

/** One Scout's row: every requirement that can move up, ticked or not. */
export function rowState(
    scout: ClassScout,
    columnIds: string[],
    approve: boolean
): ColumnState {
    if (!canTick(scout)) {
        return 'empty';
    }

    const open = columnIds.filter(id => !isLocked(scout, id, approve));

    if (!open.length) {
        return 'empty';
    }

    const ticked = open.filter(id => scout.checked.has(id)).length;

    if (ticked === open.length) {
        return 'all';
    }

    return ticked ? 'some' : 'none';
}

/** The row checkbox: clears the row when all are ticked, else ticks all. */
export function toggleRow(
    scouts: ClassScout[],
    memberId: string,
    columnIds: string[],
    approve: boolean
): ClassScout[] {
    return scouts.map(scout => {
        if (scout.memberId !== memberId) {
            return scout;
        }

        const state = rowState(scout, columnIds, approve);

        if (state === 'empty') {
            return scout;
        }

        const checked = new Set(scout.checked);

        for (const id of columnIds) {
            if (isLocked(scout, id, approve)) {
                continue;
            }

            if (state === 'all') {
                checked.delete(id);
            } else {
                checked.add(id);
            }
        }

        return { ...scout, checked };
    });
}

/** Ticks Process would act on. Ticks on cells locked by the setting are skipped. */
export function ticksFor(scout: ClassScout, approve: boolean): string[] {
    if (!canTick(scout)) {
        return [];
    }

    return [...scout.checked].filter(id => !isLocked(scout, id, approve));
}

/** True when a tick would mark something completed, which needs a date. */
export function needsCompletionDate(scouts: ClassScout[], approve: boolean): boolean {
    return scouts.some(scout =>
        ticksFor(scout, approve).some(id => requirementState(scout, id) === 'none')
    );
}

/** What Process would send: Scouts with at least one tick, and the ticks. */
export function signOffCounts(
    scouts: ClassScout[],
    approve: boolean
): {
    scouts: number;
    requirements: number;
} {
    let people = 0;
    let requirements = 0;

    for (const scout of scouts) {
        const ticks = ticksFor(scout, approve).length;

        if (ticks) {
            people += 1;
            requirements += ticks;
        }
    }

    return { scouts: people, requirements };
}

/**
 * The body for POST /advancements/v2/youth/meritBadges/{badgeId}/requirements,
 * shaped like Scoutbook's counselor Bulk Entry: one element per Scout.
 *
 * - A requirement not yet completed gets started, completed, the completion
 *   date and today's entry date.
 * - With "Counselor approved", it also gets today's counselorApprovedDate.
 *   One already completed gets only that, keeping its own completion date.
 */
export function signOffBody(scouts: ClassScout[], settings: SignOff): ScoutSignOff[] {
    return scouts
        .map(scout => scoutSignOff(scout, settings))
        .filter(element => element !== null);
}

export interface ScoutSignOff {
    userId: number;
    versionId: number;
    requirements: Record<string, unknown>[];
}

/** One Scout's element of the write, or null when nothing is ticked. */
export function scoutSignOff(scout: ClassScout, settings: SignOff): ScoutSignOff | null {
    const requirements = ticksFor(scout, settings.approve)
        .map(id =>
            upgradeItem(
                id,
                requirementState(scout, id),
                settings.approve ? 'approved' : 'completed',
                settings
            )
        )
        .filter(item => item !== null);

    if (!requirements.length || !scout.userId) {
        return null;
    }

    return {
        userId: Number(scout.userId),
        versionId: Number(scout.versionId),
        requirements,
    };
}

export interface ScoutOutcome {
    /** Requirement ids Scoutbook said were saved. */
    saved: string[];
    /** Requirement ids that failed, with Scoutbook's message. */
    failed: { id: string; message: string }[];
    /** Don't send the rest: signed out, refused, a server error or no answer. */
    stop: boolean;
}

/** How one Scout's write went, requirement by requirement. */
export function scoutOutcome(response: ApiResponse, ids: string[]): ScoutOutcome {
    const result: ScoutOutcome = { saved: [], failed: [], stop: false };

    for (const id of ids) {
        const outcome = readOutcome(response, id);

        if (outcome.ok) {
            result.saved.push(id);
        } else {
            result.failed.push({ id, message: outcome.message });
        }

        result.stop ||= outcome.stop;
    }

    return result;
}

/**
 * Splits one Scout's sign-off into writes of at most `size` requirements, in
 * grid order. A badge such as Emergency Preparedness has dozens of them, and
 * Scoutbook is quicker to answer a few at a time.
 */
export function signOffParts(element: ScoutSignOff, size: number): ScoutSignOff[] {
    const parts: ScoutSignOff[] = [];

    for (let start = 0; start < element.requirements.length; start += size) {
        parts.push({ ...element, requirements: element.requirements.slice(start, start + size) });
    }

    return parts;
}

/**
 * A Scout's record with the requirements Scoutbook just saved moved up, so
 * the grid shows them before the record is read again.
 */
export function withSaved(recorded: Recorded, ids: string[], approve: boolean): Recorded {
    const completed = new Set(recorded.completed);
    const approved = new Set(recorded.approved);

    for (const id of ids) {
        if (approve) {
            approved.add(id);
            completed.delete(id);
        } else if (!approved.has(id) && !recorded.leader.has(id)) {
            completed.add(id);
        }
    }

    return { ...recorded, completed, approved };
}

/**
 * The body for POST /advancements/v2/meritBadges/counselors/assignToYouth,
 * shaped like the counselor's own "Bulk Actions → Add Youths": one counselor,
 * one badge, any number of Scouts by member ID and last name.
 */
/** Sections whose Scouts aren't linked yet, so their typed details still matter. */
export const EDITABLE: ReadonlySet<Section> = new Set(['unlinked', 'notFound', 'assigned']);

export type EditResult =
    | { roster: PastedScout[]; scout: PastedScout }
    | { problem: string };

/**
 * Tidies a typed last name and member ID, or says what's wrong with them.
 * Spaces and dashes in the member ID are dropped, so "123 456-789" works.
 */
export function checkScoutDetails(change: {
    lastName: string;
    memberId: string;
}): { scout: PastedScout } | { problem: string } {
    const lastName = change.lastName.trim().replace(/\s+/g, ' ');
    const memberId = change.memberId.replace(/[\s-]+/g, '');

    if (!lastName) {
        return { problem: 'Enter their last name.' };
    }

    if (/\d/.test(lastName)) {
        return { problem: "A last name can't have digits in it." };
    }

    if (!MEMBER_ID.test(memberId)) {
        return { problem: 'A member ID is all digits, usually 7 to 10 of them.' };
    }

    return { scout: { memberId, lastName } };
}

/**
 * Fixes a typo in one Scout's last name or member ID, keeping their place in
 * the class. See checkScoutDetails for the checks.
 */
export function editScout(
    roster: PastedScout[],
    memberId: string,
    change: { lastName: string; memberId: string }
): EditResult {
    const index = roster.findIndex(scout => scout.memberId === memberId);

    if (index < 0) {
        return { problem: "That Scout isn't in the class any more." };
    }

    const checked = checkScoutDetails(change);

    if ('problem' in checked) {
        return checked;
    }

    const scout = checked.scout;
    const other = roster.find((item, i) => i !== index && item.memberId === scout.memberId);

    if (other) {
        return {
            problem: `Member ID ${scout.memberId} is already in the class, as ${other.lastName}.`,
        };
    }

    return { roster: roster.map((item, i) => (i === index ? scout : item)), scout };
}

export function linkBody(
    counselorMemberId: string,
    badgeId: string,
    scouts: PastedScout[]
): Record<string, unknown>[] {
    return [
        {
            counselorMemberId: Number(counselorMemberId),
            youths: scouts.map(scout => ({
                youthLastName: scout.lastName,
                youthMemberId: Number(scout.memberId),
                meritBadgesCounseling: [{ meritBadgeId: Number(badgeId) }],
            })),
        },
    ];
}

/**
 * How Scoutbook treats a change of requirements version, given the badge's
 * versions newest first. Its version picker says moving ahead one version
 * carries progress over ("next"), while skipping a version ("skip") or going
 * back to an earlier one ("back") loses progress.
 */
export type VersionMove = 'next' | 'skip' | 'back' | 'same' | 'unknown';

export function versionMove(
    versions: { versionId: string }[],
    fromId: string,
    toId: string
): VersionMove {
    const from = versions.findIndex(version => version.versionId === fromId);
    const to = versions.findIndex(version => version.versionId === toId);

    if (from < 0 || to < 0) {
        return 'unknown';
    }

    const steps = from - to;

    return steps === 0 ? 'same' : steps === 1 ? 'next' : steps > 1 ? 'skip' : 'back';
}

/**
 * Scoutbook won't change the version of a badge that's marked complete
 * (its version picker is disabled then), so neither does this page.
 */
export function badgeMarkedComplete(body: unknown): boolean {
    const record = body as Record<string, unknown> | null;

    return !!dateOnly(record?.markedCompletedDate) || !!dateOnly(record?.dateCompleted);
}

export interface SectionGroup {
    key: string;
    section: Section;
    title: string;
    /** For the version section: which version these Scouts are on. */
    versionId: string;
    version: string;
    scouts: ClassScout[];
}

const SECTION_TITLES: Record<Exclude<Section, 'ready' | 'version' | 'finished'>, string> = {
    unlinked: 'Not linked to you for this badge yet',
    assigned: 'Linked to another counselor',
    notFound: "Couldn't be linked",
};

/**
 * The Scouts outside the grid, in the order they're shown: one group per
 * other version, then not linked and refused. Finished Scouts are in the
 * grid.
 */
export function sectionGroups(scouts: ClassScout[]): SectionGroup[] {
    const result: SectionGroup[] = [];
    const versions = new Map<string, ClassScout[]>();

    for (const scout of scouts) {
        if (scout.section === 'version') {
            const list = versions.get(scout.versionId) || [];

            list.push(scout);
            versions.set(scout.versionId, list);
        }
    }

    for (const [versionId, list] of versions) {
        const version = list[0].version;

        result.push({
            key: `version-${versionId}`,
            section: 'version',
            title: version ? `On the ${version} requirements` : 'On another version',
            versionId,
            version,
            scouts: [...list].sort(byName),
        });
    }

    for (const section of ['unlinked', 'assigned', 'notFound'] as const) {
        const list = scouts.filter(scout => scout.section === section);

        if (list.length) {
            result.push({
                key: section,
                section,
                title: SECTION_TITLES[section],
                versionId: '',
                version: '',
                scouts: [...list].sort(byName),
            });
        }
    }

    return result;
}

/** Sorts by last name, then first name. */
export function byName(a: ClassScout, b: ClassScout): number {
    return (
        a.lastName.localeCompare(b.lastName) ||
        a.firstName.localeCompare(b.firstName) ||
        a.memberId.localeCompare(b.memberId)
    );
}
