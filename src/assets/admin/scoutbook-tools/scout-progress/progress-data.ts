/**
 * Reads one Scout's record for one merit badge and explains it: who completed
 * and approved each requirement, whether the badge's rules are met, and
 * anything that looks wrong with the approvals.
 *
 * The record comes from
 * GET /advancements/v2/youth/{userId}/meritBadges/{badgeId}/requirements.
 * Its values are mostly strings ("true", "2026-11-01"). Each kind of sign-off
 * has a date, a user ID and the person's first and last name:
 *   markedCompleted*   the requirement was marked complete
 *   counselorApproved* the counselor approved it ("Counselor Approved")
 *   leaderApproved*    a unit leader approved it ("Approved"), with approved
 */
import type { RequirementNode } from '../merit-badge-signoff/requirement-tree';
import { dateOnly, findArray } from '../merit-badge-signoff/setup-data';
import { plural } from '../text';

export interface Signoff {
    date: string;
    /** "First Last", or "" when Scoutbook didn't say. */
    by: string;
    userId: string;
}

export interface RequirementLine {
    id: string;
    label: string;
    /** The label with its option, such as "6(1) (Option A)", for messages. */
    name: string;
    text: string;
    depth: number;
    note: boolean;
    /** No sub-requirements; only these are checked for problems. */
    leaf: boolean;
    /** For a parent: its parts meet its rules with counselor approvals alone. */
    partsApproved: boolean;
    /** Scoutbook has a record for this requirement. */
    recorded: boolean;
    completed: string;
    done: boolean;
    marked: Signoff | null;
    counselor: Signoff | null;
    leader: Signoff | null;
    status: string;
    issues: string[];
}

export interface Finding {
    level: 'good' | 'warn' | 'bad' | 'info';
    text: string;
}

export interface ProgressReport {
    status: string;
    version: string;
    versionId: string;
    started: string;
    completed: string;
    counselor: Signoff | null;
    leader: Signoff | null;
    /** The badge's "Leader Signed" sign-off. */
    leaderSigned: Signoff | null;
    awarded: Signoff | null;
    lines: RequirementLine[];
    /** The requirements meet the badge's rules, counting "do N of" choices. */
    met: boolean;
    /** Top-level requirements that aren't met, with what's missing. */
    missing: string[];
    /**
     * The rules are met counting only approved requirements, by the
     * counselor or a leader.
     */
    approvedMet: boolean;
    /** Top-level requirements short of approvals. */
    unapproved: string[];
    findings: Finding[];
}

const yes = (value: unknown) =>
    value === true || String(value).toLowerCase() === 'true';

/** IDs that mean "nobody": "", "0", "null". */
const someone = (value: unknown) => {
    const text = String(value ?? '').trim();

    return text && text !== '0' && text !== 'null' && text !== 'undefined'
        ? text
        : '';
};

/** One kind of sign-off, such as counselorApproved*, or null if absent. */
export function signoff(record: Record<string, any>, prefix: string): Signoff | null {
    const date = dateOnly(record[`${prefix}Date`]);
    // Requirement rows spell one of these counselorApproveUserId
    const userId = someone(
        record[`${prefix}UserId`] ??
            record[`${prefix.replace(/d$/, '')}UserId`] ??
            record[`${prefix}Id`]
    );
    const by = [record[`${prefix}FirstName`], record[`${prefix}LastName`]]
        .map(part => someone(part))
        .filter(Boolean)
        .join(' ');

    if (!date && !userId && !by && !yes(record[prefix])) {
        return null;
    }

    return { date, by, userId };
}

/** Leader approval also shows as approved: true without a date. */
function leaderSignoff(record: Record<string, any>): Signoff | null {
    return (
        signoff(record, 'leaderApproved') ||
        (yes(record.approved) ? { date: '', by: '', userId: '' } : null)
    );
}

function flatten(nodes: RequirementNode[], depth = 0, out: { node: RequirementNode; depth: number }[] = []) {
    for (const node of nodes) {
        out.push({ node, depth });
        flatten(node.children, depth + 1, out);
    }

    return out;
}

/** Text for a list of requirement labels: "1, 2a and 3". */
function list(labels: string[]): string {
    if (labels.length < 2) {
        return labels.join('');
    }

    return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** Options reuse numbers, so " (Option A)" tells 6(1) under A from 6(1) under B. */
const optionOf = (group: string) => {
    const option = group.match(/\((Option \w+)/);

    return option ? ` (${option[1]})` : '';
};

const who = (signed: Signoff) => signed.by || (signed.userId ? `user ${signed.userId}` : 'someone');

// A leader approval counts: Scoutbook doesn't let the counselor approve a
// requirement a leader already approved. These are only notes.
const AS_LEADER = 'Approved by the counselor as a leader approval, not as a counselor approval';
const BY_LEADER = 'Approved by a leader, not the counselor';
const PARTS_APPROVED = 'Only a leader approval here, but its parts are counselor approved';
const WAITING = 'Waiting for counselor approval';
const UNDATED = 'Approved without a completion date';

export function progressReport(
    tree: RequirementNode[],
    record: unknown,
    counselorUserIds: string[]
): ProgressReport {
    const badge: Record<string, any> =
        record && typeof record === 'object' && !Array.isArray(record)
            ? (record as Record<string, any>)
            : {};
    const rows =
        findArray(record, item => 'id' in item && ('dateCompleted' in item || 'completed' in item || 'counselorApprovedDate' in item)) ||
        [];
    const byId = new Map(rows.map(row => [String(row.id), row]));
    const counselors = new Set(counselorUserIds.filter(Boolean).map(String));
    const lines: RequirementLine[] = [];
    const lineByNode = new Map<RequirementNode, RequirementLine>();

    for (const { node, depth } of flatten(tree)) {
        const row = byId.get(node.id) || {};
        const completed = dateOnly(row.dateCompleted);
        const counselor = signoff(row, 'counselorApproved');
        const leader = leaderSignoff(row);
        const status = String(row.status ?? '');
        // Completed still needs approval; an approval means the work is done
        const done =
            !!completed ||
            yes(row.completed) ||
            !!counselor ||
            !!leader ||
            /complet|approv|award/i.test(status);
        const line: RequirementLine = {
            id: node.id,
            label: node.label,
            name: node.label + optionOf(node.group),
            text: node.text,
            depth,
            note: node.note,
            leaf: !node.children.length,
            partsApproved: false,
            recorded: byId.has(node.id),
            completed,
            done,
            marked: signoff(row, 'markedCompleted'),
            counselor,
            leader,
            status,
            issues: [],
        };

        lines.push(line);
        lineByNode.set(node, line);
    }

    // Does a node meet its rules, judging each leaf by `ok`? null for a plain
    // note, which doesn't count either way.
    const meets = (
        node: RequirementNode,
        ok: (line: RequirementLine) => boolean
    ): boolean | null => {
        if (!node.children.length) {
            return node.note ? null : ok(lineByNode.get(node)!);
        }

        const results = node.children
            .map(child => meets(child, ok))
            .filter((result): result is boolean => result !== null);
        const need = node.childrenRequired
            ? Math.min(node.childrenRequired, results.length)
            : results.length;

        return results.filter(Boolean).length >= need;
    };
    const isDone = (line: RequirementLine) => line.done;
    const isApproved = (line: RequirementLine) => !!line.counselor || !!line.leader;
    const isCounselorApproved = (line: RequirementLine) => !!line.counselor;
    // Top-level requirements that fall short, such as "3 (2 of 3 needed, 1 done)"
    const shortOf = (ok: (line: RequirementLine) => boolean, word: string) => {
        const result: string[] = [];

        for (const node of tree) {
            if (meets(node, ok) !== false) {
                continue;
            }

            const options = node.children.filter(child => meets(child, ok) !== null);
            const count = options.filter(child => meets(child, ok)).length;
            const name = node.label || node.text.slice(0, 40);
            const need = Math.min(node.childrenRequired || options.length, options.length);

            if (need < options.length) {
                result.push(`${name} (${need} of ${options.length} needed, ${count} ${word})`);
            } else if (count) {
                result.push(`${name} (${count} of ${need} parts ${word})`);
            } else {
                result.push(name);
            }
        }

        return result;
    };

    for (const [node, line] of lineByNode) {
        line.partsApproved = !line.leaf && meets(node, isCounselorApproved) === true;

        if ((line.counselor || line.leader) && !line.completed && line.leaf) {
            line.issues.push(UNDATED);
        }

        if (line.leader && !line.counselor) {
            if (line.partsApproved) {
                line.issues.push(PARTS_APPROVED);
            } else {
                line.issues.push(counselors.has(line.leader.userId) ? AS_LEADER : BY_LEADER);
            }
        } else if (line.done && !line.counselor && line.leaf) {
            line.issues.push(WAITING);
        }
    }

    const missing = shortOf(isDone, 'done');
    const unapproved = shortOf(isApproved, 'approved');
    const report: ProgressReport = {
        status: String(badge.status ?? ''),
        version: String(badge.version ?? ''),
        versionId: String(badge.versionId ?? ''),
        started: dateOnly(badge.dateStarted),
        completed: dateOnly(badge.dateCompleted),
        counselor: signoff(badge, 'counselorApproved'),
        leader: leaderSignoff(badge),
        leaderSigned: signoff(badge, 'leaderSigned'),
        awarded: signoff(badge, 'awarded'),
        lines,
        met: !missing.length,
        missing,
        approvedMet: !unapproved.length,
        unapproved,
        findings: [],
    };

    report.findings = findings(report);

    return report;
}

function findings(report: ProgressReport): Finding[] {
    const result: Finding[] = [];
    const recorded = report.lines.filter(line => !line.note && line.recorded);
    const leaves = recorded.filter(line => line.leaf);
    const withIssue = (issue: string) => recorded.filter(line => line.issues.includes(issue));
    const awarded = !!report.awarded || /awarded/i.test(report.status);

    if (awarded) {
        result.push({
            level: 'good',
            text: `The badge was awarded${report.awarded?.date ? ' on ' + report.awarded.date : ''}.`,
        });

        if (!report.lines.some(line => line.recorded)) {
            result.push({
                level: 'info',
                text: 'Scoutbook keeps no requirement details for this awarded badge, so there is nothing more to check.',
            });

            return result;
        }
    }

    if (!report.met) {
        result.push({
            level: awarded ? 'warn' : 'info',
            text: `Not every requirement is done yet. Still needed: ${list(report.missing)}.`,
        });

        const done = leaves.filter(line => line.done);

        if (done.length && done.every(line => line.counselor || line.leader)) {
            result.push({
                level: 'good',
                text: done.length === 1
                    ? 'The one requirement done so far is approved.'
                    : `All ${done.length} requirements done so far are approved.`,
            });
        }
    } else if (report.approvedMet) {
        result.push({
            level: 'good',
            text: 'Every requirement the badge needs is done and approved.',
        });
    } else {
        result.push({
            level: 'bad',
            text: `The work is done, but not all of it is approved, so it doesn't count yet. Short of approval: ${list(report.unapproved)}.`,
        });
    }

    const asLeader = withIssue(AS_LEADER);
    const byLeader = withIssue(BY_LEADER);
    const waiting = withIssue(WAITING);
    const undated = withIssue(UNDATED);
    const partsApproved = withIssue(PARTS_APPROVED);

    if (asLeader.length) {
        result.push({
            level: 'info',
            text: `${plural(asLeader.length, 'requirement was', 'requirements were')} approved by the counselor (${who(asLeader[0].leader!)}) as "Approved", a leader approval, rather than "Counselor Approved": ${list(asLeader.map(line => line.name))}. Scoutbook's Quick Entry does this when the counselor is also one of the Scout's unit leaders. ${asLeader.length === 1 ? 'It counts as approved' : 'They count as approved'}, and Scoutbook doesn't let a counselor approve ${asLeader.length === 1 ? 'it' : 'them'} again.`,
        });
    }

    if (byLeader.length) {
        const approvers = [...new Set(byLeader.map(line => who(line.leader!)))];

        result.push({
            level: 'info',
            text: `${plural(byLeader.length, 'requirement was', 'requirements were')} approved by a leader (${list(approvers)}) rather than the counselor: ${list(byLeader.map(line => line.name))}. ${byLeader.length === 1 ? 'It counts as approved' : 'They count as approved'}, and Scoutbook doesn't let a counselor approve ${byLeader.length === 1 ? 'it' : 'them'} as well.`,
        });
    }

    if (waiting.length) {
        result.push({
            level: 'info',
            text: `${plural(waiting.length, 'requirement is', 'requirements are')} complete and waiting for counselor approval: ${list(waiting.map(line => line.name))}.`,
        });
    }

    if (undated.length) {
        result.push({
            level: 'info',
            text: `${plural(undated.length, 'requirement is', 'requirements are')} approved but ${undated.length === 1 ? 'has' : 'have'} no completion date: ${list(undated.map(line => line.name))}.`,
        });
    }

    if (partsApproved.length) {
        result.push({
            level: 'info',
            text: `${plural(partsApproved.length, 'parent requirement has', 'parent requirements have')} only a leader approval, but ${partsApproved.length === 1 ? 'its' : 'their'} parts are counselor approved, so this probably doesn't matter: ${list(partsApproved.map(line => line.name))}.`,
        });
    }

    if (report.met && report.approvedMet && !report.counselor && !awarded) {
        result.push({
            level: 'warn',
            text: "The badge itself isn't counselor approved yet.",
        });
    }

    if (report.counselor && !report.approvedMet) {
        result.push({
            level: 'bad',
            text: `The badge is counselor approved, but these requirements aren't approved: ${list(report.unapproved)}.`,
        });
    }

    if (report.leader && !report.counselor) {
        result.push({
            level: 'warn',
            text: `The badge is leader approved (by ${who(report.leader)}) but not counselor approved.`,
        });
    }

    return result;
}
