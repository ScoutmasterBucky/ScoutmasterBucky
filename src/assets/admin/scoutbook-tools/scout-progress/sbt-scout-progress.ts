/**
 * Single Merit Badge: pick a badge, then one of the Scouts linked to you for it,
 * and see their record requirement by requirement, with anything that looks
 * wrong called out (most often "Approved" used instead of "Counselor
 * Approved"). Requirements can be marked completed or counselor approved
 * here, then saved one at a time.
 *
 * Other tools embed it with `.preset` (a badge and a Scout) to show one
 * record without the pickers. It emits `saving` (true or false) around saves.
 */
import { component, css, emit, html } from 'fudgel';
import type { ApiResponse, Claims } from '../bridge-client';
import type { BadgeChoice } from '../sbt-badge-picker';
import { api } from '../scoutbook-api';
import { debugMode } from '../debug';
import { plural, why } from '../text';
import {
    linkedYouths,
    recordedRequirements,
    type LinkedYouth,
    type Recorded,
} from '../merit-badge-signoff/class-roster';
import {
    changeBody,
    choicesFor,
    columnState,
    planChanges,
    readOutcome,
    toggleColumn,
    togglePick,
    type Kind,
    type PlannedChange,
    type Upgrade,
} from './progress-changes';
import {
    buildRequirementTree,
    type RequirementNode,
} from '../merit-badge-signoff/requirement-tree';
import {
    progressReport,
    SERIOUS_ISSUES,
    type Finding,
    type RequirementLine,
    type Signoff,
} from './progress-data';

interface ScoutButton {
    memberId: string;
    name: string;
    detail: string;
    search: string;
    cls: string;
}

interface SummaryRow {
    name: string;
    value: string;
}

type SaveState = 'queued' | 'saving' | 'saved' | 'failed' | 'skipped';

interface SaveResult {
    state: SaveState;
    message: string;
}

interface LineView {
    id: string;
    label: string;
    text: string;
    fullText: string;
    indent: number;
    cls: string;
    completed: string;
    marked: string;
    counselor: string;
    leader: string;
    issues: string;
    canComplete: boolean;
    canApprove: boolean;
    completeChecked: boolean;
    /** Ticked because approving it completes it too. */
    completeImplied: boolean;
    approveChecked: boolean;
    change: string;
}

/** Opens one Scout's record for one badge, with no pickers. */
export interface ProgressPreset {
    choice: BadgeChoice;
    memberId: string;
}

const MAX_TEXT = 120;

/** A short rest between writes, so a long list doesn't hammer Scoutbook. */
const PAUSE_MS = 500;

const SAVE_TEXT: Record<SaveState, string> = {
    queued: 'Waiting',
    saving: 'Saving…',
    saved: 'Saved',
    failed: 'Failed',
    skipped: 'Not sent',
};

const UPGRADE_TEXT: Record<Upgrade, string> = {
    completed: 'Mark completed',
    approved: 'Counselor approve',
};

/** Today in the browser's time zone, as YYYY-MM-DD. */
function localToday(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** "2026-11-02, Demo Counselor", or "" when there was no sign-off. */
function describe(signed: Signoff | null): string {
    if (!signed) {
        return '';
    }

    return [signed.date, signed.by].filter(Boolean).join(', ') || 'yes';
}

const versionText = (version: string) => (version ? `${version} requirements` : '');

component(
    'sbt-scout-progress',
    {
        prop: ['claims', 'preset'],
        style: css`
            .step {
                margin: 1em 0;
            }

            .heading {
                font-weight: bold;
            }

            .filter {
                display: block;
                margin: 0.3em 0;
                padding: 0.3em 0.5em;
                width: 20em;
                max-width: 100%;
                font: inherit;
            }

            .scouts {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(16em, 1fr));
                gap: 0.4em;
                margin-top: 0.3em;
            }

            .scout {
                display: flex;
                flex-direction: column;
                margin: 0;
                padding: 0.4em 0.6em;
                border: 2px solid var(--palette-very-light);
                border-radius: 0.5em;
                background: var(--palette-white);
                color: var(--palette-black);
                font: inherit;
                line-height: 1.3;
                text-align: left;
            }

            button.scout {
                cursor: pointer;
            }

            button.scout:hover,
            button.scout:focus-visible {
                border-color: var(--palette-light);
                background: var(--tile-hover-background);
            }

            .scout.selected {
                border: var(--tile-border);
                background: var(--palette-very-light);
            }

            .scout .detail {
                font-size: 0.85em;
            }

            .chosen {
                display: flex;
                align-items: center;
                gap: 1em;
                margin-top: 0.3em;
            }

            .problem {
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .note {
                font-style: italic;
            }

            table {
                border-collapse: collapse;
            }

            th,
            td {
                padding: 0.25em 0.5em;
                border: 1px solid var(--palette-very-light);
                text-align: left;
                vertical-align: top;
            }

            .summary th {
                font-weight: normal;
                white-space: nowrap;
            }

            .findings {
                padding-left: 0;
                list-style: none;
            }

            .findings li {
                margin: 0.3em 0;
                padding: 0.4em 0.7em;
                border-left: 4px solid var(--palette-light);
            }

            .findings .good {
                border-left-color: green;
            }

            .findings .warn {
                border-left-color: var(--palette-attention);
            }

            .findings .bad {
                border-left-color: var(--palette-severe);
                background: #fff0f0;
            }

            .scroll {
                overflow-x: auto;
            }

            .reqs {
                font-size: 0.9em;
            }

            .reqs .label {
                font-weight: bold;
                white-space: nowrap;
            }

            .reqs tr.note td {
                font-style: italic;
            }

            .reqs tr.issue td {
                background: #fff6e0;
            }

            .reqs tr.bad td {
                background: #fff0f0;
            }

            .reqs .pick {
                text-align: center;
                white-space: nowrap;
            }

            .reqs th.pick label {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 0.2em;
                font-weight: bold;
            }

            .reqs input[type='checkbox'] {
                width: 1.2em;
                height: 1.2em;
                margin: 0;
            }

            .reqs .change {
                white-space: nowrap;
            }

            .reqs tr.picked td {
                background: #eef6ff;
            }

            .reqs tr.queued td {
                background: #f2f2f2;
                color: #555;
            }

            .reqs tr.saving td {
                background: #fff3c4;
                font-weight: bold;
            }

            .reqs tr.saved td {
                background: #e3f5e1;
            }

            .reqs tr.failed td {
                background: #ffd6d6;
            }

            .reqs tr.skipped td {
                background: #f2f2f2;
            }

            .locked {
                pointer-events: none;
                opacity: 0.6;
            }

            .savebar {
                position: sticky;
                bottom: 0;
                z-index: 1;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.6em 1.2em;
                margin-top: 1em;
                padding: 0.7em 1em;
                border-top: 3px solid var(--palette-light);
                background: var(--palette-white);
                box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.15);
            }

            .savebar label {
                display: flex;
                align-items: center;
                gap: 0.4em;
            }

            .savebar input[type='date'] {
                font: inherit;
            }

            .savebar .summary-text {
                flex: 1 1 18em;
            }

            .savebar button {
                font: inherit;
                padding: 0.3em 1em;
            }

            .savebar .save {
                font-weight: bold;
            }

            .progress {
                display: flex;
                flex: 1 1 100%;
                align-items: center;
                gap: 0.8em;
            }

            .progress progress {
                flex: 1 1 auto;
                height: 1.2em;
            }

            .outcome {
                padding: 0.5em 0.8em;
                border-left: 4px solid green;
                background: #f0fff0;
            }

            .outcome.bad {
                border-left-color: var(--palette-severe);
                background: #fff0f0;
            }

            .preview pre {
                max-height: 20em;
                overflow: auto;
                font-size: 0.85em;
            }
        `,
        template: html`
            <section>
                <h2 *if="!preset">Single Merit Badge</h2>
                <div class="{{ lockCls }}" *if="!preset">
                    <sbt-badge-picker
                        .claims="claims"
                        @badge="setBadge($event.detail)"
                    ></sbt-badge-picker>
                </div>

                <div class="step" *if="showScouts && !preset">
                    <div class="heading">3. Scout</div>
                    <p class="note" *if="scoutNote">{{ scoutNote }}</p>
                    <div *if="choosingScout">
                        <input
                            type="search"
                            class="filter"
                            *if="scouts.length > 8"
                            placeholder="Filter by name or member ID"
                            @input="setFilter($event.target.value)"
                        />
                        <div class="scouts">
                            <button
                                type="button"
                                *for="scout of shownScouts"
                                class="scout {{ scout.cls }}"
                                @click="pickScout(scout.memberId)"
                            >
                                <strong>{{ scout.name }}</strong>
                                <span class="detail">{{ scout.detail }}</span>
                            </button>
                        </div>
                    </div>
                    <div class="chosen" *if="chosenScout">
                        <div class="scout selected">
                            <strong>{{ chosenScout.name }}</strong>
                            <span class="detail">{{ chosenScout.detail }}</span>
                        </div>
                        <button
                            type="button"
                            *if="scouts.length > 1"
                            .disabled="saving"
                            @click="changeScout()"
                        >
                            Choose a different Scout
                        </button>
                    </div>
                </div>

                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *for="problem of problems">{{ problem }}</p>
                <p *if="canRetry">
                    <button type="button" @click="retry()">Try again</button>
                </p>

                <div *if="lines.length">
                    <h3>What stands out</h3>
                    <ul class="findings">
                        <li *for="finding of findings" class="{{ finding.level }}">
                            {{ finding.text }}
                        </li>
                    </ul>

                    <h3>Badge record</h3>
                    <table class="summary">
                        <tr *for="row of summaryRows">
                            <th>{{ row.name }}</th>
                            <td>{{ row.value }}</td>
                        </tr>
                    </table>

                    <h3>Requirements</h3>
                    <p class="note" *if="lockedNote">{{ lockedNote }}</p>
                    <p *if="editable">
                        Tick what to mark <strong>Complete</strong> (done, still needs
                        approval) or <strong>Approve</strong> (counselor approved, which
                        completes it too), then press Save. Requirements with parts are
                        worked out by Scoutbook from their parts. Nothing already recorded
                        is ever removed.
                    </p>
                    <div class="scroll">
                        <table class="reqs">
                            <tr>
                                <th class="pick" *if="editable">
                                    <label>
                                        Complete
                                        <input
                                            type="checkbox"
                                            title="Tick or clear every requirement that can be marked complete"
                                            .checked="completeHeader === 'all'"
                                            .indeterminate="completeHeader === 'some'"
                                            .disabled="saving || completeHeader === 'empty'"
                                            @change="toggleAll('complete')"
                                        />
                                    </label>
                                </th>
                                <th class="pick" *if="editable">
                                    <label>
                                        Approve
                                        <input
                                            type="checkbox"
                                            title="Tick or clear every requirement that can be counselor approved"
                                            .checked="approveHeader === 'all'"
                                            .indeterminate="approveHeader === 'some'"
                                            .disabled="saving || approveHeader === 'empty'"
                                            @change="toggleAll('approve')"
                                        />
                                    </label>
                                </th>
                                <th *if="editable">Change</th>
                                <th>Req.</th>
                                <th>Requirement</th>
                                <th>Completed</th>
                                <th>Marked complete</th>
                                <th>Counselor approved</th>
                                <th>Approved (leader)</th>
                                <th>Notes</th>
                            </tr>
                            <tr *for="line of lines" class="{{ line.cls }}">
                                <td class="pick" *if="editable">
                                    <input
                                        type="checkbox"
                                        *if="line.canComplete"
                                        title="Mark {{ line.label }} complete"
                                        .checked="line.completeChecked"
                                        .disabled="saving || line.completeImplied"
                                        @change="toggle(line.id, 'complete')"
                                    />
                                </td>
                                <td class="pick" *if="editable">
                                    <input
                                        type="checkbox"
                                        *if="line.canApprove"
                                        title="Counselor approve {{ line.label }}"
                                        .checked="line.approveChecked"
                                        .disabled="saving"
                                        @change="toggle(line.id, 'approve')"
                                    />
                                </td>
                                <td class="change" *if="editable">{{ line.change }}</td>
                                <td class="label">{{ line.label }}</td>
                                <td
                                    style="padding-left: {{ line.indent }}em"
                                    title="{{ line.fullText }}"
                                >
                                    {{ line.text }}
                                </td>
                                <td>{{ line.completed }}</td>
                                <td>{{ line.marked }}</td>
                                <td>{{ line.counselor }}</td>
                                <td>{{ line.leader }}</td>
                                <td>{{ line.issues }}</td>
                            </tr>
                        </table>
                    </div>

                    <p class="outcome {{ outcomeCls }}" *if="outcome">{{ outcome }}</p>

                    <div class="savebar" *if="editable && (changes.length || saving)">
                        <label *if="needsDate">
                            Completion date
                            <input
                                type="date"
                                max="{{ today }}"
                                .value="completionDate"
                                .disabled="saving"
                                @change="setDate($event.target.value)"
                            />
                        </label>
                        <span class="summary-text">{{ changeSummary }}</span>
                        <button
                            type="button"
                            class="save"
                            *if="!saving"
                            .disabled="!canSave"
                            @click="save()"
                        >
                            {{ saveLabel }}
                        </button>
                        <button type="button" *if="!saving" @click="clearPicks()">
                            Clear
                        </button>
                        <div class="progress" *if="saving">
                            <progress .max="progressTotal" .value="progressDone"></progress>
                            <span>{{ progressText }}</span>
                            <button type="button" .disabled="stopping" @click="stop()">
                                {{ stopping ? 'Stopping after this one…' : 'Stop after this one' }}
                            </button>
                        </div>
                        <details class="preview" *if="debug && !saving">
                            <summary>What will be sent</summary>
                            <pre>{{ preview }}</pre>
                        </details>
                    </div>
                </div>
            </section>
        `,
    },
    class {
        claims: Claims | null = null;
        preset: ProgressPreset | null = null;
        canRetry = false;
        choosingScout = true;
        chosenScout: ScoutButton | null = null;
        findings: Finding[] = [];
        lines: LineView[] = [];
        loadingText = '';
        problems: string[] = [];
        scoutNote = '';
        scouts: ScoutButton[] = [];
        shownScouts: ScoutButton[] = [];
        showScouts = false;
        summaryRows: SummaryRow[] = [];
        // Changes
        approveHeader = 'empty';
        canSave = false;
        changeSummary = '';
        changes: PlannedChange[] = [];
        completeHeader = 'empty';
        completionDate = localToday();
        /** Shows the request bodies before saving; see debug.ts. */
        debug = debugMode();
        editable = false;
        lockCls = '';
        lockedNote = '';
        needsDate = false;
        outcome = '';
        outcomeCls = '';
        preview = '';
        progressDone = 0;
        progressText = '';
        progressTotal = 0;
        saveLabel = '';
        saving = false;
        stopping = false;
        today = localToday();
        private picks = new Map<string, Upgrade>();
        private recorded: Recorded | null = null;
        private reportLines: RequirementLine[] = [];
        private results = new Map<string, SaveResult>();
        private youth: LinkedYouth | null = null;
        private versionId = '';
        private choice: BadgeChoice | null = null;
        private filter = '';
        private linked = new Map<string, LinkedYouth>();
        private memberId = '';
        private token = 0;
        private trees = new Map<string, RequirementNode[]>();
        private appliedPreset: ProgressPreset | null = null;

        private onLeave = (event: BeforeUnloadEvent) => {
            if (this.saving) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        onInit() {
            window.addEventListener('beforeunload', this.onLeave);
            this.applyPreset();
        }

        onChange(propName: string) {
            if (propName === 'preset') {
                this.applyPreset();
            }
        }

        /** Opens the preset Scout's record, once per preset. */
        private applyPreset() {
            const preset = this.preset;

            if (!preset || preset === this.appliedPreset || this.saving) {
                return;
            }

            this.appliedPreset = preset;
            this.setBadge(preset.choice);

            if (!this.linked.size && this.problems.length) {
                return;
            }

            if (!this.linked.has(preset.memberId)) {
                this.scoutNote = '';
                this.addProblem(
                    `This Scout isn't linked to you for ${preset.choice.badgeName} any more.`
                );

                return;
            }

            if (this.memberId !== preset.memberId) {
                this.pickScout(preset.memberId);
            }
        }

        onDestroy() {
            window.removeEventListener('beforeunload', this.onLeave);
        }

        /** A badge was chosen in the shared steps (or the choice went away). */
        setBadge(choice: BadgeChoice | null) {
            if (this.saving) {
                return;
            }

            this.token += 1;
            this.choice = choice;
            this.memberId = '';
            this.filter = '';
            this.linked = new Map();
            this.scouts = [];
            this.scoutNote = '';
            this.showScouts = !!choice;
            this.clearRecord();

            if (!choice) {
                this.showChosenScout();

                return;
            }

            if (!choice.profile?.ok) {
                this.addProblem(
                    `Couldn't read the Scouts linked to you (${why(choice.profile)}).`
                );
                this.showChosenScout();

                return;
            }

            this.linked = linkedYouths(choice.profile.body, choice.badgeId);
            this.scouts = [...this.linked.values()]
                .sort(
                    (a, b) =>
                        a.lastName.localeCompare(b.lastName) ||
                        a.firstName.localeCompare(b.firstName)
                )
                .map(youth => {
                    const name = [youth.lastName, youth.firstName]
                        .filter(Boolean)
                        .join(', ');
                    const detail = [
                        youth.memberId,
                        versionText(youth.version),
                        youth.status,
                    ]
                        .filter(Boolean)
                        .join(' · ');

                    return {
                        memberId: youth.memberId,
                        name,
                        detail,
                        search: `${name} ${youth.memberId}`.toLowerCase(),
                        cls: '',
                    };
                });

            if (!this.scouts.length) {
                this.scoutNote = `No Scouts are linked to you for ${choice.badgeName}.`;
            }

            this.showChosenScout();

            if (this.scouts.length === 1) {
                this.pickScout(this.scouts[0].memberId);
            }
        }

        setFilter(text: string) {
            this.filter = text.trim().toLowerCase();
            this.showChosenScout();
            this.choosingScout = true;
        }

        changeScout() {
            if (this.saving) {
                return;
            }

            this.choosingScout = true;
            this.chosenScout = null;
        }

        async pickScout(memberId: string) {
            if (this.saving) {
                return;
            }

            this.memberId = memberId;
            this.clearRecord();
            this.showChosenScout();
            await this.loadRecord();
        }

        /** Reads the chosen Scout's record and shows it. */
        private async loadRecord() {
            const token = ++this.token;
            const choice = this.choice;
            const youth = this.linked.get(this.memberId);

            if (!choice || !youth) {
                return;
            }

            this.loadingText = `Reading ${youth.firstName || youth.lastName}'s ${choice.badgeName} record…`;
            const record = await api.youthBadgeRequirements(youth.userId, choice.badgeId);

            if (token !== this.token) {
                return;
            }

            if (!record.ok || !record.body) {
                this.loadingText = '';
                this.addProblem(
                    `Couldn't read this Scout's record (${why(record)}).`
                );

                return;
            }

            const versionId = String(record.body.versionId || youth.versionId || '');
            const tree = await this.loadTree(choice.badgeId, versionId);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';

            if (!tree) {
                return;
            }

            this.showReport(record, youth, tree);
        }

        retry() {
            if (this.memberId) {
                this.pickScout(this.memberId);
            } else if (this.preset) {
                this.appliedPreset = null;
                this.applyPreset();
            } else {
                this.setBadge(this.choice);
            }
        }

        private async loadTree(
            badgeId: string,
            versionId: string
        ): Promise<RequirementNode[] | null> {
            const key = `${badgeId}-${versionId}`;
            const known = this.trees.get(key);

            if (known) {
                return known;
            }

            if (!versionId) {
                this.addProblem("Scoutbook didn't say which requirements version this Scout is on.");

                return null;
            }

            const response = await api.requirements(badgeId, versionId);
            const rows = response.body?.requirements;

            if (!response.ok || !Array.isArray(rows) || !rows.length) {
                this.addProblem(
                    `Couldn't load the requirements for this Scout's version (${why(response)}).`
                );

                return null;
            }

            const tree = buildRequirementTree(rows);

            this.trees.set(key, tree);

            return tree;
        }

        private showReport(
            record: ApiResponse,
            youth: LinkedYouth,
            tree: RequirementNode[]
        ) {
            const report = progressReport(tree, record.body, [
                String(this.claims?.uid ?? ''),
                String(record.body?.assignedCounselorUserId ?? ''),
            ]);

            this.summaryRows = [
                { name: 'Status', value: report.status || youth.status },
                {
                    name: 'Requirements version',
                    value: versionText(report.version || youth.version),
                },
                { name: 'Started', value: report.started },
                { name: 'Completed', value: report.completed },
                { name: 'Counselor approved', value: describe(report.counselor) },
                { name: 'Approved (leader)', value: describe(report.leader) },
                { name: 'Leader signed', value: describe(report.leaderSigned) },
                { name: 'Awarded', value: describe(report.awarded) },
            ].map(row => ({ ...row, value: row.value || '—' }));
            this.findings = report.findings;
            this.youth = youth;
            this.versionId = String(record.body?.versionId || youth.versionId || '');
            this.reportLines = report.lines;
            this.recorded = recordedRequirements(record.body);
            this.editable = !this.recorded.all && report.lines.some(line => {
                const choices = choicesFor(line, this.recorded!);

                return choices.complete || choices.approve;
            });
            this.lockedNote = this.recorded.all
                ? `Scoutbook treats this badge as finished (${report.status || youth.status}), so requirements can't be changed here.`
                : this.editable
                  ? ''
                  : 'Every requirement is already counselor approved, so there is nothing to change.';
            this.renderLines();
        }

        toggle(id: string, kind: Kind) {
            if (this.saving) {
                return;
            }

            this.picks = togglePick(this.picks, id, kind);
            this.results = new Map();
            this.outcome = '';
            this.renderLines();
        }

        toggleAll(kind: Kind) {
            if (this.saving || !this.recorded) {
                return;
            }

            this.picks = toggleColumn(this.picks, this.reportLines, this.recorded, kind);
            this.results = new Map();
            this.outcome = '';
            this.renderLines();
        }

        clearPicks() {
            this.picks = new Map();
            this.results = new Map();
            this.renderLines();
        }

        setDate(value: string) {
            this.completionDate = value;
            this.renderLines();
        }

        stop() {
            this.stopping = true;
            this.renderLines();
        }

        /** Sends each change on its own, in table order, showing progress. */
        async save() {
            const choice = this.choice;
            const youth = this.youth;
            const changes = this.changes;

            if (!this.canSave || this.saving || !choice || !youth) {
                return;
            }

            const dates = { completionDate: this.completionDate, today: localToday() };
            let saved = 0;
            let failed = 0;
            let stopReason = '';

            this.saving = true;
            emit(this, 'saving', true);
            this.stopping = false;
            this.lockCls = 'locked';
            this.outcome = '';
            this.progressTotal = changes.length;
            this.progressDone = 0;
            this.results = new Map(
                changes.map(change => [change.id, { state: 'queued', message: '' }])
            );
            this.renderLines();

            for (const [index, change] of changes.entries()) {
                if (this.stopping || stopReason) {
                    break;
                }

                this.setResult(change.id, 'saving', '');
                this.progressText = `Saving ${change.label} (${index + 1} of ${changes.length})…`;
                this.renderLines();
                const response = await api.saveBadgeRequirements(
                    choice.badgeId,
                    changeBody(youth.userId, this.versionId, change, dates)
                );
                const outcome = readOutcome(response, change.id);

                if (outcome.ok) {
                    saved += 1;
                    this.setResult(change.id, 'saved', '');
                } else {
                    failed += 1;
                    this.setResult(change.id, 'failed', outcome.message);
                }

                if (outcome.stop) {
                    stopReason = outcome.message;
                }

                this.progressDone = index + 1;
                this.renderLines();

                if (index < changes.length - 1 && !this.stopping && !stopReason) {
                    await pause(PAUSE_MS);
                }
            }

            const skipped = changes.filter(
                change => this.results.get(change.id)?.state === 'queued'
            );

            for (const change of skipped) {
                this.setResult(change.id, 'skipped', '');
            }

            const failures = changes
                .filter(change => this.results.get(change.id)?.state === 'failed')
                .map(change => `${change.label}: ${this.results.get(change.id)!.message}`);
            const parts = [`Saved ${saved} of ${plural(changes.length, 'change')}.`];

            if (failed) {
                parts.push(`${failed} failed (${failures.join('; ')}).`);
            }

            if (stopReason) {
                parts.push('Stopped early, because the rest would likely fail the same way.');
            } else if (skipped.length) {
                parts.push(`Stopped as asked; ${plural(skipped.length, 'change')} not sent.`);
            }

            if (failed || skipped.length) {
                parts.push("What wasn't saved is still ticked, so you can check the record below and save again.");
            }

            this.outcome = parts.join(' ');
            this.outcomeCls = failed || stopReason ? 'bad' : '';

            // Saved picks drop away once the fresh record shows them recorded
            this.saving = false;
            emit(this, 'saving', false);
            this.stopping = false;
            this.lockCls = '';
            this.progressText = '';
            await this.loadRecord();
        }

        private setResult(id: string, state: SaveState, message: string) {
            const results = new Map(this.results);

            results.set(id, { state, message });
            this.results = results;
        }

        /** Rebuilds the table rows and the save bar from the picks and results. */
        private renderLines() {
            const recorded = this.recorded;

            if (!recorded) {
                return;
            }

            this.changes = this.saving
                ? this.changes
                : planChanges(this.reportLines, recorded, this.picks);
            const planned = new Map(this.changes.map(change => [change.id, change]));

            this.lines = this.reportLines.map(line => {
                const text = line.text.length > MAX_TEXT
                    ? line.text.slice(0, MAX_TEXT - 1) + '…'
                    : line.text;
                let cls = line.note ? 'note' : '';

                if (line.issues.length) {
                    cls = line.issues.some(issue => SERIOUS_ISSUES.has(issue))
                        ? 'bad'
                        : 'issue';
                }

                const choices = choicesFor(line, recorded);
                const pick = this.picks.get(line.id);
                const change = planned.get(line.id);
                const result = this.results.get(line.id);
                let changeText = change ? UPGRADE_TEXT[change.to] : '';

                if (result) {
                    cls = result.state;
                    changeText = result.message
                        ? `${SAVE_TEXT[result.state]}: ${result.message}`
                        : `${SAVE_TEXT[result.state]}${change ? ' · ' + UPGRADE_TEXT[change.to] : ''}`;
                } else if (change) {
                    cls = 'picked';
                }

                return {
                    id: line.id,
                    canComplete: choices.complete,
                    canApprove: choices.approve,
                    completeChecked: !!pick,
                    completeImplied: pick === 'approved',
                    approveChecked: pick === 'approved',
                    change: changeText,
                    label: line.label,
                    text,
                    fullText: line.text,
                    indent: line.depth * 1.2 + 0.5,
                    cls,
                    completed: line.completed,
                    marked: describe(line.marked),
                    counselor: describe(line.counselor),
                    leader: describe(line.leader),
                    issues: line.issues.join('. '),
                };
            });

            this.completeHeader = columnState(this.picks, this.reportLines, recorded, 'complete');
            this.approveHeader = columnState(this.picks, this.reportLines, recorded, 'approve');
            this.describeChanges();
        }

        private describeChanges() {
            const changes = this.changes;
            const completing = changes.filter(change => change.from === 'none');
            const approving = changes.filter(change => change.to === 'approved');
            const onlyComplete = changes.filter(change => change.to === 'completed');
            const dateOk =
                !!this.completionDate && this.completionDate <= localToday();

            this.needsDate = completing.length > 0;
            this.canSave = !!changes.length && (!this.needsDate || dateOk);
            this.saveLabel = `Save ${plural(changes.length, 'change')}`;

            const parts: string[] = [];

            if (onlyComplete.length) {
                parts.push(`Mark completed: ${onlyComplete.map(change => change.label).join(', ')}.`);
            }

            if (approving.length) {
                parts.push(`Counselor approve: ${approving.map(change => change.label).join(', ')}.`);
            }

            if (this.needsDate && !dateOk) {
                parts.push('Choose a completion date that isn\'t in the future.');
            }

            this.changeSummary = parts.join(' ');

            const youth = this.youth;
            const dates = { completionDate: this.completionDate, today: localToday() };

            this.preview = youth
                ? changes
                      .map(change =>
                          `POST /advancements/v2/youth/meritBadges/${this.choice?.badgeId}/requirements\n` +
                          JSON.stringify(changeBody(youth.userId, this.versionId, change, dates))
                      )
                      .join('\n\n')
                : '';
        }

        /** Rebuilds the Scout list; once a Scout is chosen, only they show. */
        private showChosenScout() {
            this.scouts = this.scouts.map(scout => ({
                ...scout,
                cls: scout.memberId === this.memberId ? 'selected' : '',
            }));
            this.shownScouts = this.filter
                ? this.scouts.filter(scout => scout.search.includes(this.filter))
                : this.scouts;
            this.choosingScout = !this.memberId;
            this.chosenScout = this.memberId
                ? this.scouts.find(scout => scout.memberId === this.memberId) || null
                : null;
        }

        private addProblem(problem: string) {
            this.problems = [...this.problems, problem];
            this.canRetry = true;
        }

        private clearRecord() {
            this.canRetry = false;
            this.findings = [];
            this.lines = [];
            this.loadingText = '';
            this.problems = [];
            this.summaryRows = [];
            this.changes = [];
            this.editable = false;
            this.lockedNote = '';
            this.outcome = '';
            this.picks = new Map();
            this.recorded = null;
            this.reportLines = [];
            this.results = new Map();
            this.youth = null;
        }
    }
);
