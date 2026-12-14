/**
 * Merit Badge Class: pick a badge and version, add the Scouts in the class
 * (pasted member IDs and last names, or Scouts already linked to you), link
 * any that aren't linked yet, then tick what each Scout finished in a grid
 * and sign it off: a few Scouts at a time, each in small writes, each read
 * again as soon as it's sent.
 */
import { component, css, html } from 'fudgel';
import type { ApiResponse, Claims } from '../bridge-client';
import type { BadgeChoice } from '../sbt-badge-picker';
import { api } from '../scoutbook-api';
import { debugMode } from '../debug';
import { bodyMessage, readOutcome } from '../write-outcome';
import { holdPicker, openPicker } from '../select-picker';
import { plural, why } from '../text';
import {
    badgeVersions,
    defaultVersion,
    linkedSummary,
    today,
    type BadgeVersion,
} from './setup-data';
import {
    buildRequirementTree,
    flattenRequirements,
    leafRequirements,
} from './requirement-tree';
import { parseScouts, type PasteProblem, type PastedScout } from './paste-parser';
import {
    applyRecord,
    badgeMarkedComplete,
    byName,
    canTick,
    columnState,
    dropLocked,
    editScout,
    EDITABLE,
    recordNotStarted,
    gridColumns,
    inGrid,
    isFinished,
    isLocked,
    linkBody,
    linkedYouths,
    linkOutcomes,
    needsCompletionDate,
    placeScout,
    recordedRequirements,
    refusedSection,
    requirementState,
    rowState,
    scoutOutcome,
    scoutSignOff,
    sectionGroups,
    signOffBody,
    signOffCounts,
    signOffParts,
    ticksFor,
    toggleCell,
    toggleColumn,
    toggleRow,
    versionMove,
    withSaved,
    type ClassScout,
    type Column,
    type ColumnState,
    type HeaderGroup,
    type LinkedYouth,
    type RecordState,
    type RequirementState,
    type Section,
} from './class-roster';

interface RequirementRow {
    label: string;
    text: string;
    indent: number;
    cls: string;
}

interface HeaderCell {
    id: string;
    /** Under the group heading: "a(1)", or "" when the heading says it all. */
    label: string;
    fullLabel: string;
    title: string;
    state: ColumnState;
}

interface GridCell {
    id: string;
    cls: string;
    mark: string;
    title: string;
    tickable: boolean;
    checked: boolean;
}

interface GridRow {
    memberId: string;
    userId: string;
    name: string;
    cls: string;
    canTick: boolean;
    state: ColumnState;
    status: string;
    canRetry: boolean;
    cells: GridCell[];
}

interface SectionScout {
    memberId: string;
    name: string;
    detail: string;
    /** Not linked yet, so a typo in the last name or member ID can be fixed. */
    canEdit: boolean;
    editing: boolean;
    /** Scoutbook's refusal, shown again while fixing the details. */
    message: string;
}

interface SectionView {
    key: string;
    title: string;
    note: string;
    scouts: SectionScout[];
    canLink: boolean;
    versionId: string;
    /** What a version move would do for this group, in Scoutbook's terms. */
    moveNote: string;
    canMove: boolean;
    moveLabel: string;
    confirming: boolean;
    confirmText: string;
}

interface PastePreview {
    name: string;
    detail: string;
    cls: string;
}

interface LinkedChoice {
    memberId: string;
    name: string;
    detail: string;
    cls: string;
    checked: boolean;
    disabled: boolean;
}

type ResultState = 'queued' | 'saving' | 'saved' | 'failed' | 'skipped';

interface Result {
    state: ResultState;
    message: string;
}

/** One run of Process, shared by the Scouts being signed off at once. */
interface SignOffRun {
    badgeId: string;
    /** The badge choice when the run started; a later choice drops late answers. */
    badgeToken: number;
    settings: { approve: boolean; completionDate: string; today: string };
    labels: Map<string, string>;
    saved: number;
    failed: number;
    notSent: number;
    scoutsDone: number;
    /** Set when a write says the rest would fail too: signed out, refused, no answer. */
    stopReason: string;
    /** Scouts being signed off right now. */
    active: Set<string>;
}

/** How one Scout's sign-off went, for the grid's status column. */
function scoutResult(
    saved: string[],
    failed: { id: string; message: string }[],
    notSent: number,
    labels: Map<string, string>
): Result {
    const tail = notSent ? `${notSent} not sent` : '';

    if (failed.length) {
        const messages = [...new Set(failed.map(item => item.message))];
        const which = failed.map(item => labels.get(item.id) || item.id);

        return {
            state: 'failed',
            message: [
                saved.length ? `${saved.length} saved` : '',
                `${which.join(', ')} failed: ${messages.join('; ')}`,
                tail,
            ]
                .filter(Boolean)
                .join('; '),
        };
    }

    if (!saved.length) {
        return { state: 'skipped', message: '' };
    }

    return {
        state: 'saved',
        message: [plural(saved.length, 'requirement'), tail].filter(Boolean).join('; '),
    };
}

const RESULT_TEXT: Record<ResultState, string> = {
    queued: 'Waiting',
    saving: 'Saving…',
    saved: 'Saved',
    failed: 'Failed',
    skipped: 'Not sent',
};

const SECTION_NOTES: Record<Exclude<Section, 'ready' | 'finished'>, string> = {
    version:
        'Scoutbook signs off one requirements version at a time. To sign these Scouts off, choose their version in step 3.',
    unlinked:
        'Link them to you for this badge first. Scoutbook checks each member ID against the last name, so fix any typo with Edit before linking.',
    assigned:
        'Scoutbook refused to link them. Its answer is shown for each Scout. If a member ID was mistyped, fix it with Edit and link them again.',
    notFound:
        'Scoutbook refused to link them, most often because of a mistyped member ID or last name. Fix it with Edit, then link them again.',
};

/** Records read at once. */
const READERS = 3;

/** Scouts signed off at once. Each Scout's own writes go one after another. */
const SENDERS = 5;

/** Requirements in one write, so a long badge goes in several quick writes. */
const PART_SIZE = 10;

/** Where each Scout stands while a class is being linked. */
type LinkState = 'queued' | 'linking' | 'linked' | 'noAnswer';

const LINK_STATE_TEXT: Record<LinkState, string> = {
    queued: 'waiting to be linked',
    linking: 'linking…',
    linked: 'linked ✓',
    noAnswer: 'no answer from Scoutbook',
};

const MARKS: Record<RequirementState, string> = {
    none: '',
    completed: 'C',
    leader: '✓',
    approved: '✓',
};

const STATE_TEXT: Record<RequirementState, string> = {
    none: 'nothing recorded',
    completed: 'completed, waiting for approval',
    leader: "leader approved; Scoutbook doesn't let a counselor approve it",
    approved: 'counselor approved (done)',
};

/**
 * Records are kept by Scout and version: requirement IDs belong to one
 * version, so a record read before a version change must never be used after.
 */
function recordKey(scout: { userId: string; versionId: string }): string {
    return `${scout.userId}-${scout.versionId}`;
}

/** "Example, Avery", or the pasted last name alone before they're linked. */
function nameOf(scout: { firstName: string; lastName: string }): string {
    return scout.firstName ? `${scout.lastName}, ${scout.firstName}` : scout.lastName;
}

/** "December 10, 2026" for a YYYY-MM-DD date. */
function longDate(date: string): string {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

component(
    'mbs-signoff',
    {
        prop: ['claims'],
        style: css`
            .step {
                margin: 1em 0;
            }

            .step > label,
            .heading {
                display: block;
                font-weight: bold;
            }

            select {
                display: block;
                margin-top: 0.3em;
                max-width: 100%;
                font-size: 1em;
            }

            button {
                font: inherit;
            }

            .problem {
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .note {
                font-style: italic;
            }

            .locked {
                pointer-events: none;
                opacity: 0.6;
            }

            .actions {
                display: flex;
                flex-wrap: wrap;
                gap: 0.5em;
                margin: 0.5em 0;
            }

            .actions button {
                padding: 0.3em 0.9em;
            }

            .req {
                margin: 0.25em 0;
            }

            .req.note {
                font-style: italic;
            }

            .scroll {
                overflow: auto;
                max-height: 75vh;
                border: 1px solid var(--palette-very-light);
            }

            table.grid {
                border-collapse: separate;
                border-spacing: 0;
                font-size: 0.9em;
            }

            .grid th,
            .grid td {
                padding: 0.2em 0.35em;
                border-right: 1px solid var(--palette-very-light);
                border-bottom: 1px solid var(--palette-very-light);
                background: var(--palette-white);
                text-align: center;
                white-space: nowrap;
            }

            .grid thead th {
                position: sticky;
                z-index: 2;
            }

            .grid thead tr.groups th {
                top: 0;
                height: 1.4em;
            }

            .grid thead tr.columns th {
                top: 1.85em;
            }

            .grid .name {
                position: sticky;
                left: 0;
                z-index: 1;
                text-align: left;
                font-weight: normal;
            }

            .grid thead .name {
                z-index: 3;
            }

            .grid .name label {
                display: inline-flex;
                align-items: center;
                gap: 0.3em;
            }

            .grid .col {
                min-width: 2.2em;
                vertical-align: bottom;
            }

            .grid .col div {
                font-weight: bold;
            }

            .grid td.completed {
                background: #fff3c4;
            }

            .grid td.approved {
                background: #e3f5e1;
                color: green;
                font-weight: bold;
            }

            .grid td.leader {
                background: #d6e4f7;
                color: #1d4ed8;
                font-weight: bold;
            }

            .grid td.unknown {
                background: #f2f2f2;
            }

            .grid td.ticked {
                background: #d6e9ff;
            }

            .grid td.status {
                text-align: left;
                font-size: 0.9em;
            }

            .grid tr.saving th,
            .grid tr.saving .status {
                background: #fff3c4;
                font-weight: bold;
            }

            .grid tr.saved .status {
                background: #e3f5e1;
            }

            .grid tr.failed .status {
                background: #ffd6d6;
            }

            .grid tr.queued .status,
            .grid tr.skipped .status {
                color: #555;
            }

            .remove {
                padding: 0 0.4em;
                border: none;
                background: none;
                color: var(--palette-severe);
                cursor: pointer;
            }

            .edit {
                margin-left: 0.4em;
                padding: 0 0.5em;
                font-size: 0.85em;
            }

            .edit-scout {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.3em 0.8em;
                margin: 0.3em 0;
                padding: 0.4em 0.6em;
                border: 1px solid var(--palette-light);
                background: white;
            }

            .edit-scout input {
                margin-left: 0.3em;
            }

            .edit-scout .detail,
            .edit-scout .bad {
                flex-basis: 100%;
            }

            .legend span {
                display: inline-block;
                margin-right: 1em;
            }

            .legend b {
                display: inline-block;
                min-width: 1.4em;
                margin-right: 0.3em;
                border: 1px solid var(--palette-very-light);
                text-align: center;
            }

            .legend .completed {
                background: #fff3c4;
            }

            .legend .approved {
                background: #e3f5e1;
                color: green;
            }

            .legend .leader {
                background: #d6e4f7;
                color: #1d4ed8;
            }

            .legend .ticked {
                background: #d6e9ff;
            }

            .section {
                margin: 1em 0;
                padding: 0.5em 0.9em;
                border-left: 4px solid var(--palette-light);
                background: var(--palette-soft-background);
            }

            .section h4 {
                margin: 0.2em 0;
            }

            .section ul {
                margin: 0.3em 0;
                padding-left: 1.2em;
            }

            .detail {
                font-size: 0.85em;
                color: #444;
            }

            .savebar {
                position: sticky;
                bottom: 0;
                z-index: 4;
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
                padding: 0.3em 1em;
            }

            .savebar .save {
                font-weight: bold;
            }

            .confirm,
            .progress {
                display: flex;
                flex: 1 1 100%;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.8em;
            }

            .confirm span {
                font-weight: bold;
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

            /* The site's reset (* { margin: 0; position: relative }) undoes
               the browser's centering of modal dialogs, so put it back */
            dialog {
                position: fixed;
                inset: 0;
                margin: auto;
                width: min(40em, 92vw);
                height: fit-content;
                max-height: 85vh;
                overflow: auto;
                padding: 1em 1.3em;
                border: 2px solid var(--palette-light);
                border-radius: 0.6em;
            }

            dialog::backdrop {
                background: rgba(0, 0, 0, 0.4);
            }

            dialog h3 {
                margin-top: 0;
            }

            dialog textarea {
                box-sizing: border-box;
                width: 100%;
                min-height: 8em;
                font: inherit;
            }

            dialog ul {
                max-height: 40vh;
                overflow: auto;
                padding-left: 1.2em;
            }

            dialog .choices {
                padding-left: 0;
                list-style: none;
            }

            dialog .choices label {
                display: flex;
                gap: 0.5em;
                align-items: baseline;
                padding: 0.15em 0;
            }

            dialog .old {
                color: #666;
            }

            dialog .bad {
                color: var(--palette-severe);
            }
        `,
        template: html`
            <section>
                <h2>Merit Badge Class</h2>
                <div class="{{ lockCls }}">
                    <sbt-badge-picker
                        .claims="claims"
                        @badge="setBadge($event.detail)"
                    ></sbt-badge-picker>

                    <div class="step" *if="versions.length">
                        <label>3. Requirements version</label>
                        <select
                            #ref="versionSelect"
                            @mousedown="holdPicker($event)"
                            @click="openPicker($event)"
                            @change="pickVersion($event.target.value)"
                        >
                            <option
                                *for="version of versions"
                                value="{{ version.versionId }}"
                            >
                                {{ version.label }}
                            </option>
                        </select>
                    </div>
                </div>
                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *for="problem of problems">{{ problem }}</p>
                <p *if="canRetry">
                    <button type="button" @click="retry()">Try again</button>
                </p>

                <div class="step" *if="columnCount">
                    <div class="heading">4. Scouts in the class</div>
                    <p *if="linkedText">{{ linkedText }}</p>
                    <p class="problem" *if="profileProblem">
                        {{ profileProblem }}
                        <button type="button" @click="reloadProfile()">Try again</button>
                    </p>
                    <p>{{ classText }}</p>
                    <div class="actions {{ lockCls }}">
                        <button type="button" @click="openPaste()">
                            Add Scouts by member ID…
                        </button>
                        <button
                            type="button"
                            .disabled="!linkedCount"
                            @click="openLinked()"
                        >
                            Add Scouts linked to you…
                        </button>
                        <button type="button" *if="classSize" @click="clearClass()">
                            Clear the class
                        </button>
                    </div>

                    <div class="section" *for="group of sectionViews track group.key">
                        <h4>{{ group.title }} ({{ group.scouts.length }})</h4>
                        <p class="note">{{ group.note }}</p>
                        <ul>
                            <li *for="scout of group.scouts track scout.memberId">
                                <span *if="!scout.editing">
                                    {{ scout.name }}
                                    <span class="detail">{{ scout.detail }}</span>
                                    <button
                                        type="button"
                                        class="edit"
                                        *if="scout.canEdit"
                                        title="Fix their last name or member ID"
                                        .disabled="busy"
                                        @click="startEdit(scout.memberId)"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        class="remove"
                                        title="Remove from the class"
                                        .disabled="busy"
                                        @click="removeScout(scout.memberId)"
                                    >
                                        ✕
                                    </button>
                                </span>
                                <form
                                    class="edit-scout"
                                    *if="scout.editing"
                                    #ref="editForm"
                                    @submit="saveEdit($event)"
                                    @keydown="editKey($event)"
                                >
                                    <label>
                                        Last name
                                        <input
                                            name="lastName"
                                            autocomplete="off"
                                            spellcheck="false"
                                        />
                                    </label>
                                    <label>
                                        Member ID
                                        <input
                                            name="memberId"
                                            inputmode="numeric"
                                            autocomplete="off"
                                            size="12"
                                        />
                                    </label>
                                    <button type="submit" class="save">Save</button>
                                    <button type="button" @click="cancelEdit()">
                                        Cancel
                                    </button>
                                    <span class="detail" *if="scout.message">
                                        Scoutbook said: {{ scout.message }}
                                    </span>
                                    <span class="bad" *if="editProblem">
                                        {{ editProblem }}
                                    </span>
                                </form>
                            </li>
                        </ul>
                        <button
                            type="button"
                            *if="group.canLink"
                            .disabled="busy || !linkReady"
                            @click="linkUnlinked()"
                        >
                            {{ linkLabel }}
                        </button>
                        <p *if="group.moveNote">{{ group.moveNote }}</p>
                        <button
                            type="button"
                            *if="group.canMove && !group.confirming"
                            .disabled="busy"
                            @click="askMove(group.versionId)"
                        >
                            {{ group.moveLabel }}
                        </button>
                        <div class="confirm" *if="group.confirming">
                            <span>{{ group.confirmText }}</span>
                            <button
                                type="button"
                                class="save"
                                @click="moveVersion(group.versionId)"
                            >
                                Yes, move them
                            </button>
                            <button type="button" @click="cancelMove()">Back</button>
                        </div>
                    </div>
                    <p *if="moveProgress">{{ moveProgress }}</p>
                    <p class="outcome {{ moveOutcomeCls }}" *if="moveOutcome">
                        {{ moveOutcome }}
                    </p>
                    <div class="progress" *if="linking">
                        <progress .max="linkTotal" .value="linkDone"></progress>
                        <span>{{ linkProgressText }}</span>
                        <button type="button" .disabled="linkStopping" @click="stopLinking()">
                            {{ linkStopping ? 'Stopping after this one…' : 'Stop after this one' }}
                        </button>
                    </div>
                    <p class="outcome {{ linkOutcomeCls }}" *if="linkOutcome">
                        {{ linkOutcome }}
                    </p>
                </div>

                <div class="step" *if="gridRows.length">
                    <div class="heading">5. Sign off</div>
                    <p>
                        Tick what each Scout finished. A column's box ticks it for
                        everyone, and the box by a name ticks everything for that
                        Scout. Only requirements without parts are listed; Scoutbook
                        works out the rest from them. Nothing already recorded is
                        ever taken away.
                    </p>
                    <p class="note" *if="hasOptions">
                        This badge has options. Ticking a whole row ticks every option,
                        so untick the ones each Scout didn't do.
                    </p>
                    <p class="legend">
                        <span><b class="approved">✓</b>counselor approved (done)</span>
                        <span>
                            <b class="leader">✓</b>leader approved (a counselor can't approve it)
                        </span>
                        <span><b class="completed">C</b>completed, still needs approval</span>
                        <span><b class="ticked">☑</b>ticked to sign off</span>
                    </p>
                    <div class="scroll">
                        <table class="grid">
                            <thead>
                                <tr class="groups">
                                    <th class="name"></th>
                                    <th
                                        *for="group of headerGroups"
                                        colspan="{{ group.span }}"
                                    >
                                        {{ group.label }}
                                    </th>
                                    <th></th>
                                </tr>
                                <tr class="columns">
                                    <th class="name">Scout</th>
                                    <th
                                        *for="head of headerCells"
                                        class="col"
                                        title="{{ head.title }}"
                                    >
                                        <div>{{ head.label }}</div>
                                        <input
                                            type="checkbox"
                                            title="Tick or clear {{ head.fullLabel }} for everyone"
                                            .checked="head.state === 'all'"
                                            .indeterminate="head.state === 'some'"
                                            .disabled="busy || head.state === 'empty'"
                                            @change="toggleHeader(head.id)"
                                        />
                                    </th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr *for="row of gridRows" class="{{ row.cls }}">
                                    <th class="name">
                                        <label>
                                            <input
                                                type="checkbox"
                                                *if="row.canTick"
                                                title="Tick or clear everything for this Scout"
                                                .checked="row.state === 'all'"
                                                .indeterminate="row.state === 'some'"
                                                .disabled="busy || row.state === 'empty'"
                                                @change="toggleRowClick(row.memberId)"
                                            />
                                            {{ row.name }}
                                        </label>
                                        <button
                                            type="button"
                                            class="remove"
                                            title="Remove from the class"
                                            .disabled="busy"
                                            @click="removeScout(row.memberId)"
                                        >
                                            ✕
                                        </button>
                                    </th>
                                    <td
                                        *for="cell of row.cells"
                                        class="{{ cell.cls }}"
                                        title="{{ cell.title }}"
                                    >
                                        <input
                                            type="checkbox"
                                            *if="cell.tickable"
                                            .checked="cell.checked"
                                            .disabled="busy"
                                            @change="toggleCellClick(row.memberId, cell.id)"
                                        />
                                        <span *if="!cell.tickable">{{ cell.mark }}</span>
                                    </td>
                                    <td class="status">
                                        {{ row.status }}
                                        <button
                                            type="button"
                                            *if="row.canRetry"
                                            @click="retryRecord(row.memberId)"
                                        >
                                            Try again
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <p class="outcome {{ outcomeCls }}" *if="outcome">{{ outcome }}</p>

                    <details>
                        <summary>Requirement text</summary>
                        <div
                            *for="row of requirementRows"
                            class="req {{ row.cls }}"
                            style="padding-left: {{ row.indent }}em"
                        >
                            <strong>{{ row.label }}</strong> {{ row.text }}
                        </div>
                    </details>

                    <div class="savebar">
                        <label
                            title="Ticked: approve as the counselor, completing anything not yet completed. Unticked: only mark completed, to approve later."
                        >
                            <input
                                type="checkbox"
                                .checked="approve"
                                .disabled="busy || confirming"
                                @change="setApprove($event.target.checked)"
                            />
                            Counselor approved
                        </label>
                        <label *if="needsDate">
                            Completion date
                            <input
                                type="date"
                                max="{{ today }}"
                                .value="completionDate"
                                .disabled="busy || confirming"
                                @change="setDate($event.target.value)"
                            />
                        </label>
                        <span class="summary-text">{{ summary }}</span>
                        <button
                            type="button"
                            class="save"
                            *if="!busy && !confirming"
                            .disabled="!canProcess"
                            @click="askProcess()"
                        >
                            {{ processLabel }}
                        </button>
                        <div class="confirm" *if="confirming">
                            <span>{{ confirmText }}</span>
                            <button type="button" class="save" @click="process()">
                                Yes, sign them off
                            </button>
                            <button type="button" @click="cancelProcess()">Back</button>
                        </div>
                        <div class="progress" *if="processing">
                            <progress .max="progressTotal" .value="progressDone"></progress>
                            <span>{{ progressText }}</span>
                            <button type="button" .disabled="stopping" @click="stop()">
                                {{ stopping ? 'Stopping after the writes in progress…' : 'Stop' }}
                            </button>
                        </div>
                        <details class="preview" *if="debug && !processing && preview">
                            <summary>What will be sent</summary>
                            <pre>{{ preview }}</pre>
                        </details>
                        <details class="preview" *if="debug && !processing && log">
                            <summary>What was sent and what came back</summary>
                            <pre>{{ log }}</pre>
                        </details>
                    </div>
                </div>
            </section>

            <dialog #ref="pasteDialog">
                <h3>Add Scouts by member ID</h3>
                <p>
                    Paste or type each Scout's last name and member ID, one Scout per
                    line, in either order. Rows copied from a spreadsheet work, and so
                    do commas.
                </p>
                <textarea
                    placeholder="Example 123456789"
                    .value="pasteText"
                    @input="pasteInput($event.target.value)"
                ></textarea>
                <ul *if="pastePreview.length">
                    <li *for="item of pastePreview" class="{{ item.cls }}">
                        {{ item.name }} <span class="detail">{{ item.detail }}</span>
                    </li>
                </ul>
                <ul *if="pasteProblems.length">
                    <li *for="problem of pasteProblems" class="bad">
                        "{{ problem.text }}": {{ problem.reason }}
                    </li>
                </ul>
                <div class="actions">
                    <button type="button" .disabled="!pasteAddCount" @click="addPasted()">
                        {{ pasteAddLabel }}
                    </button>
                    <button type="button" @click="closePaste()">Cancel</button>
                </div>
            </dialog>

            <dialog #ref="linkedDialog">
                <h3>Scouts linked to you for {{ badgeName }}</h3>
                <label *if="linkedChoices.length > 1">
                    <input
                        type="checkbox"
                        .checked="linkedAll === 'all'"
                        .indeterminate="linkedAll === 'some'"
                        .disabled="linkedAll === 'empty'"
                        @change="toggleAllLinked()"
                    />
                    Select all
                </label>
                <ul class="choices">
                    <li *for="choice of linkedChoices">
                        <label class="{{ choice.cls }}">
                            <input
                                type="checkbox"
                                .checked="choice.checked"
                                .disabled="choice.disabled"
                                @change="toggleLinked(choice.memberId)"
                            />
                            <span>
                                {{ choice.name }}
                                <span class="detail">{{ choice.detail }}</span>
                            </span>
                        </label>
                    </li>
                </ul>
                <div class="actions">
                    <button type="button" .disabled="!linkedAddCount" @click="addLinked()">
                        {{ linkedAddLabel }}
                    </button>
                    <button type="button" @click="closeLinked()">Cancel</button>
                </div>
            </dialog>
        `,
    },
    class {
        claims: Claims | null = null;
        canRetry = false;
        columnCount = 0;
        linkedText = '';
        loadingText = '';
        problems: string[] = [];
        requirementRows: RequirementRow[] = [];
        versions: BadgeVersion[] = [];
        versionSelect?: HTMLSelectElement;
        // The class
        badgeName = '';
        classSize = 0;
        classText = '';
        gridRows: GridRow[] = [];
        headerCells: HeaderCell[] = [];
        headerGroups: HeaderGroup[] = [];
        hasOptions = false;
        linkedCount = 0;
        linkLabel = '';
        linkOutcome = '';
        linkOutcomeCls = '';
        linkReady = false;
        moveOutcome = '';
        moveOutcomeCls = '';
        moveProgress = '';
        moving = false;
        profileProblem = '';
        sectionViews: SectionView[] = [];
        // Fixing one Scout's details
        editForm?: HTMLFormElement;
        editProblem = '';
        /** The member ID of the Scout being fixed, or ''. */
        private editing = '';
        // Paste dialog
        pasteDialog?: HTMLDialogElement;
        pasteAddCount = 0;
        pasteAddLabel = 'Add';
        pasteProblems: PasteProblem[] = [];
        pastePreview: PastePreview[] = [];
        pasteText = '';
        // Linked dialog
        linkedDialog?: HTMLDialogElement;
        linkedAddCount = 0;
        linkedAddLabel = 'Add';
        linkedAll: ColumnState = 'empty';
        linkedChoices: LinkedChoice[] = [];
        // Sign off
        approve = true;
        busy = false;
        canProcess = false;
        completionDate = today();
        confirmText = '';
        confirming = false;
        /** Shows the request bodies and answers; see debug.ts. */
        debug = debugMode();
        linking = false;
        linkDone = 0;
        linkProgressText = '';
        linkStopping = false;
        linkTotal = 0;
        lockCls = '';
        log = '';
        needsDate = false;
        outcome = '';
        outcomeCls = '';
        preview = '';
        processLabel = '';
        processing = false;
        progressDone = 0;
        progressText = '';
        progressTotal = 0;
        stopping = false;
        summary = '';
        today = today();
        private choice: BadgeChoice | null = null;
        private columns: Column[] = [];
        private linked = new Map<string, LinkedYouth>();
        private linkedPicks = new Set<string>();
        /** The version group whose move is waiting for a yes. */
        private moveConfirm = '';
        /** Why a Scout wasn't moved to another version, by member ID. */
        private moveNotes = new Map<string, string>();
        private profile: ApiResponse | null = null;
        private records = new Map<string, RecordState>();
        private refusals = new Map<string, string>();
        /** While linking: where each Scout stands, by member ID. */
        private linkStates = new Map<string, LinkState>();
        private results = new Map<string, Result>();
        /** The class, in the order Scouts were added. Kept across badges. */
        private roster: PastedScout[] = [];
        private scouts: ClassScout[] = [];
        /** Changes with the badge, so late record reads are dropped. */
        private badgeToken = 0;
        private token = 0;
        private versionId = '';

        private onLeave = (event: BeforeUnloadEvent) => {
            if (this.busy) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        onInit() {
            window.addEventListener('beforeunload', this.onLeave);
        }

        onDestroy() {
            window.removeEventListener('beforeunload', this.onLeave);
        }

        holdPicker(event: MouseEvent) {
            holdPicker(event);
        }

        openPicker(event: MouseEvent) {
            openPicker(event);
        }

        /** A badge was chosen in the shared steps (or the choice went away). */
        async setBadge(choice: BadgeChoice | null) {
            if (this.busy) {
                return;
            }

            const token = ++this.token;

            this.badgeToken += 1;
            this.choice = choice;
            this.badgeName = choice?.badgeName || '';
            this.profile = choice?.profile || null;
            this.versions = [];
            this.versionId = '';
            this.records = new Map();
            this.refusals = new Map();
            this.results = new Map();
            this.linkOutcome = '';
            this.moveOutcome = '';
            this.moveConfirm = '';
            this.moveNotes = new Map();
            this.editing = '';
            this.outcome = '';
            this.log = '';
            this.readLinked();
            this.clearRequirements();

            if (!choice) {
                return;
            }

            this.loadingText = 'Loading the requirement versions…';
            const catalog = await choice.catalog();

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';

            if (!catalog.ok) {
                this.addProblem(
                    `Couldn't load the merit badge list (${why(catalog)}).`
                );

                return;
            }

            this.versions = badgeVersions(catalog.body, choice.badgeId, today());

            if (!this.versions.length) {
                this.addProblem(
                    'Scoutbook lists no requirement versions for this badge.'
                );

                return;
            }

            await this.pickVersion(defaultVersion(this.versions));
        }

        async pickVersion(versionId: string) {
            const choice = this.choice;

            if (!choice || this.busy) {
                this.syncSelect();

                return;
            }

            const token = ++this.token;

            this.versionId = versionId;
            this.results = new Map();
            this.outcome = '';
            this.clearRequirements();
            this.syncSelect();
            this.loadingText = 'Loading the requirements…';
            const response = await api.requirements(choice.badgeId, versionId);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';
            const rows = response.body?.requirements;

            if (!response.ok || !Array.isArray(rows) || !rows.length) {
                this.addProblem(
                    `Couldn't load the requirements (${why(response)}).`
                );

                return;
            }

            const tree = buildRequirementTree(rows);
            const { columns, groups } = gridColumns(leafRequirements(tree));

            this.columns = columns;
            this.headerGroups = groups;
            this.hasOptions = groups.some(group => /Option/i.test(group.label));
            this.requirementRows = flattenRequirements(tree).map(
                ({ node, depth }) => ({
                    label: node.label,
                    text: node.text,
                    indent: depth * 1.5,
                    cls: node.note ? 'note' : '',
                })
            );
            this.linkedText = this.describeLinked();
            this.columnCount = columns.length;
            this.rebuild();
            this.loadRecords();
        }

        /** Repeats whichever load failed. */
        retry() {
            if (this.versionId) {
                this.pickVersion(this.versionId);
            } else {
                this.setBadge(this.choice);
            }
        }

        /** Reads the counselor profile again, for who's linked to you. */
        async reloadProfile() {
            const choice = this.choice;

            if (!choice) {
                return;
            }

            const badgeToken = this.badgeToken;
            const profile = await api.counselorProfile(choice.memberId);

            if (badgeToken !== this.badgeToken) {
                return;
            }

            this.profile = profile;
            this.readLinked();
            this.linkedText = this.describeLinked();
            this.rebuild();
            this.loadRecords();
        }

        // ----- Adding and removing Scouts -----

        openPaste() {
            this.pasteInput('');
            this.pasteDialog?.showModal();
        }

        closePaste() {
            this.pasteDialog?.close();
        }

        pasteInput(text: string) {
            const result = parseScouts(text);
            const inClass = new Set(this.roster.map(scout => scout.memberId));

            this.pasteText = text;
            this.pasteProblems = result.problems;
            this.pastePreview = result.scouts.map(scout => {
                const youth = this.linked.get(scout.memberId);
                const already = inClass.has(scout.memberId);
                const parts = [scout.memberId];

                if (already) {
                    parts.push('already in the class');
                } else if (youth) {
                    parts.push(`linked to you, ${youth.version || 'unknown'} requirements`);

                    if (youth.lastName.toLowerCase() !== scout.lastName.toLowerCase()) {
                        parts.push(`Scoutbook has the last name ${youth.lastName}`);
                    }
                } else {
                    parts.push('not linked to you for this badge yet');
                }

                return {
                    name: youth ? nameOf(youth) : scout.lastName,
                    detail: parts.join(', '),
                    cls: already ? 'old' : '',
                };
            });
            this.pasteAddCount = result.scouts.filter(
                scout => !inClass.has(scout.memberId)
            ).length;
            this.pasteAddLabel = this.pasteAddCount
                ? `Add ${plural(this.pasteAddCount, 'Scout')}`
                : 'Add';
        }

        addPasted() {
            this.addToRoster(parseScouts(this.pasteText).scouts);
            this.closePaste();
        }

        openLinked() {
            this.linkedPicks = new Set();
            this.renderLinked();
            this.linkedDialog?.showModal();
        }

        closeLinked() {
            this.linkedDialog?.close();
        }

        toggleLinked(memberId: string) {
            const picks = new Set(this.linkedPicks);

            if (picks.has(memberId)) {
                picks.delete(memberId);
            } else {
                picks.add(memberId);
            }

            this.linkedPicks = picks;
            this.renderLinked();
        }

        toggleAllLinked() {
            const open = this.linkedChoices.filter(choice => !choice.disabled);

            this.linkedPicks =
                this.linkedAll === 'all'
                    ? new Set()
                    : new Set(open.map(choice => choice.memberId));
            this.renderLinked();
        }

        addLinked() {
            this.addToRoster(
                this.linkedChoices
                    .filter(choice => !choice.disabled && this.linkedPicks.has(choice.memberId))
                    .map(choice => ({
                        memberId: choice.memberId,
                        lastName: this.linked.get(choice.memberId)?.lastName || '',
                    }))
            );
            this.closeLinked();
        }

        // ----- Fixing a Scout's last name or member ID -----

        startEdit(memberId: string) {
            const pasted = this.roster.find(scout => scout.memberId === memberId);

            if (this.busy || !pasted) {
                return;
            }

            this.editing = memberId;
            this.editProblem = '';
            this.render();

            const form = this.editForm;
            const lastName = form?.elements.namedItem('lastName') as HTMLInputElement | null;
            const id = form?.elements.namedItem('memberId') as HTMLInputElement | null;

            if (!lastName || !id) {
                return;
            }

            lastName.value = pasted.lastName;
            id.value = pasted.memberId;

            // Start where Scoutbook's answer points, if it does
            const refusal = this.refusals.get(memberId) || '';
            const field =
                /not found|not a registered|member id/i.test(refusal) &&
                !/last ?name/i.test(refusal)
                    ? id
                    : lastName;

            field.focus();
            field.select();
        }

        cancelEdit() {
            this.editing = '';
            this.editProblem = '';
            this.render();
        }

        editKey(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                event.preventDefault();
                this.cancelEdit();
            }
        }

        saveEdit(event: SubmitEvent) {
            event.preventDefault();

            const memberId = this.editing;
            const form = event.target as HTMLFormElement;
            const value = (name: string) =>
                (form.elements.namedItem(name) as HTMLInputElement | null)?.value || '';

            if (!memberId || this.busy) {
                return;
            }

            const result = editScout(this.roster, memberId, {
                lastName: value('lastName'),
                memberId: value('memberId'),
            });

            if ('problem' in result) {
                this.editProblem = result.problem;

                return;
            }

            // New details: whatever Scoutbook said about the old ones no longer applies
            if (this.refusals.has(memberId)) {
                this.linkOutcome = '';
            }

            this.roster = result.roster;
            this.refusals.delete(memberId);
            this.refusals.delete(result.scout.memberId);
            this.results.delete(memberId);
            this.moveNotes.delete(memberId);
            this.editing = '';
            this.editProblem = '';
            this.rebuild();
            this.loadRecords();
        }

        removeScout(memberId: string) {
            if (this.busy) {
                return;
            }

            this.confirming = false;

            if (this.editing === memberId) {
                this.editing = '';
            }

            this.roster = this.roster.filter(scout => scout.memberId !== memberId);
            this.results.delete(memberId);
            this.refusals.delete(memberId);
            this.rebuild();
        }

        clearClass() {
            if (this.busy) {
                return;
            }

            this.roster = [];
            this.results = new Map();
            this.refusals = new Map();
            this.editing = '';
            this.linkOutcome = '';
            this.outcome = '';
            this.rebuild();
        }

        stopLinking() {
            this.linkStopping = true;
            this.render();
        }

        /**
         * Links the class's unlinked Scouts to you for this badge, one Scout
         * per request, so every answer (and every refusal) is that Scout's
         * own. Each request goes as soon as the one before it is answered.
         * No answer, signed out or a server error stops the run.
         */
        async linkUnlinked() {
            const choice = this.choice;
            const unlinked = this.scouts.filter(scout => scout.section === 'unlinked');

            if (!choice || this.busy || !unlinked.length || !this.linkReady) {
                return;
            }

            // An unsaved fix would be lost under the old details: close it
            this.editing = '';
            this.editProblem = '';

            const badgeToken = this.badgeToken;
            const list = unlinked.map(scout => ({
                memberId: scout.memberId,
                lastName: scout.lastName,
                name: nameOf(scout),
            }));
            const said = new Set<string>();
            let refused = 0;
            let stopReason = '';

            this.linking = true;
            this.linkStopping = false;
            this.linkOutcome = '';
            this.linkTotal = list.length;
            this.linkDone = 0;
            this.linkStates = new Map(list.map(scout => [scout.memberId, 'queued' as LinkState]));
            this.linkLabel = `Linking ${plural(list.length, 'Scout')}…`;
            this.rebuild();

            for (const [index, scout] of list.entries()) {
                if (this.linkStopping || stopReason || badgeToken !== this.badgeToken) {
                    break;
                }

                this.linkStates.set(scout.memberId, 'linking');
                this.linkProgressText = `Linking ${scout.name} (${index + 1} of ${list.length})…`;
                this.rebuild();

                const body = linkBody(choice.memberId, choice.badgeId, [scout]);
                const response = await api.assignToYouth(body);
                const outcome = linkOutcomes(response.body, [scout.memberId], response.status).get(
                    scout.memberId
                );

                this.addLog(`Link ${scout.name}`, body, response);

                if (
                    !outcome &&
                    !response.ok &&
                    (!response.status || response.status === 401 || response.status >= 500)
                ) {
                    // It may or may not have happened, and the rest would
                    // likely go the same way
                    this.linkStates.set(scout.memberId, 'noAnswer');
                    stopReason = `Scoutbook didn't answer about ${scout.name} (${why(response)}), so they may or may not be linked`;
                } else if (outcome ? !outcome.processed : !response.ok) {
                    const detail = bodyMessage(response.body);

                    refused += 1;
                    this.linkStates.delete(scout.memberId);
                    this.refusals = new Map(this.refusals).set(
                        scout.memberId,
                        outcome?.message ||
                            `Refused (${why(response)}${detail ? ': ' + detail : ''})`
                    );
                } else {
                    said.add(scout.memberId);
                    this.linkStates.set(scout.memberId, 'linked');

                    if (this.refusals.has(scout.memberId)) {
                        const refusals = new Map(this.refusals);

                        refusals.delete(scout.memberId);
                        this.refusals = refusals;
                    }
                }

                // The next one goes as soon as this answer is in: one at a
                // time, never two at once
                this.linkDone = index + 1;
                this.rebuild();
            }

            const notSent = list.filter(
                scout => this.linkStates.get(scout.memberId) === 'queued'
            );

            // Read who is linked again: the linked ones move into the grid
            this.linkProgressText = 'Reading your linked Scouts again…';
            this.render();
            const profile = await api.counselorProfile(choice.memberId);

            this.linking = false;
            this.linkStopping = false;
            this.linkProgressText = '';
            this.linkStates = new Map();

            if (badgeToken !== this.badgeToken) {
                return;
            }

            if (profile.ok) {
                this.profile = profile;
            }

            this.readLinked();
            this.linkedText = this.describeLinked();
            this.rebuild();

            const missing = list.filter(
                scout =>
                    said.has(scout.memberId) &&
                    this.scouts.find(item => item.memberId === scout.memberId)?.section ===
                        'unlinked'
            ).length;
            const parts = [`Linked ${said.size} of ${plural(list.length, 'Scout')}.`];

            if (refused) {
                parts.push(
                    `Scoutbook refused ${refused}; each one's reason is by their name, with Edit to fix a typo.`
                );
            }

            if (stopReason) {
                parts.push(`Stopped early: ${stopReason}.`);
            } else if (notSent.length) {
                parts.push(`Stopped as asked; ${plural(notSent.length, 'Scout')} not sent.`);
            }

            if (!profile.ok) {
                parts.push(
                    `Couldn't read your linked Scouts again (${why(profile)}), so the class may be out of date.`
                );
            } else if (missing) {
                parts.push(
                    `Scoutbook said yes, but ${plural(missing, 'Scout')} ${missing === 1 ? "doesn't" : "don't"} show as linked yet.`
                );
            }

            this.linkOutcome = parts.join(' ');
            this.linkOutcomeCls =
                refused || stopReason || notSent.length || !profile.ok || missing ? 'bad' : '';
            this.render();
            this.loadRecords();
        }

        // ----- Moving Scouts to the chosen version -----

        askMove(fromVersionId: string) {
            this.moveConfirm = fromVersionId;
            this.render();
        }

        cancelMove() {
            this.moveConfirm = '';
            this.render();
        }

        /**
         * Moves Scouts on the version just before the chosen one up to it,
         * one at a time, as Scoutbook's version picker would. Scouts whose
         * badge is marked complete are skipped, since Scoutbook's picker is
         * disabled for them.
         */
        async moveVersion(fromVersionId: string) {
            const choice = this.choice;
            const toVersionId = this.versionId;
            const list = this.scouts
                .filter(
                    scout => scout.section === 'version' && scout.versionId === fromVersionId
                )
                .sort(byName);

            if (
                !choice ||
                this.busy ||
                !list.length ||
                versionMove(this.versions, fromVersionId, toVersionId) !== 'next'
            ) {
                return;
            }

            const toYear = this.yearOf(toVersionId);
            const notes = new Map(this.moveNotes);
            let moved = 0;
            let skipped = 0;
            let failed = 0;
            let stopReason = '';

            this.moveConfirm = '';
            this.moving = true;
            this.moveOutcome = '';

            for (const [index, scout] of list.entries()) {
                if (stopReason) {
                    notes.set(scout.memberId, 'not sent');
                    continue;
                }

                notes.set(scout.memberId, 'moving…');
                this.moveNotes = new Map(notes);
                this.moveProgress = `Moving ${nameOf(scout)} (${index + 1} of ${list.length})…`;
                this.render();
                const record = await api.youthBadgeRequirements(scout.userId, choice.badgeId);
                let outcome = readOutcome(record, '');

                if (outcome.ok && badgeMarkedComplete(record.body)) {
                    skipped += 1;
                    notes.set(
                        scout.memberId,
                        "not moved: the badge is marked complete, and Scoutbook doesn't change the version then"
                    );
                } else {
                    if (outcome.ok) {
                        const response = await api.changeBadgeVersion(
                            scout.userId,
                            choice.badgeId,
                            toVersionId
                        );

                        this.addLog(`Move ${nameOf(scout)}`, { versionId: Number(toVersionId) }, response);
                        outcome = readOutcome(response, '');
                    }

                    if (outcome.ok) {
                        moved += 1;
                        notes.delete(scout.memberId);
                    } else {
                        failed += 1;
                        notes.set(scout.memberId, `not moved: ${outcome.message}`);

                        if (outcome.stop) {
                            stopReason = outcome.message;
                        }
                    }
                }
            }

            this.moveNotes = notes;
            this.moveProgress = 'Reading your linked Scouts again…';
            this.render();
            const profile = await api.counselorProfile(choice.memberId);

            this.moving = false;
            this.moveProgress = '';

            if (profile.ok) {
                this.profile = profile;
            }

            const parts = [
                `Moved ${moved} of ${plural(list.length, 'Scout')} to the ${toYear} requirements.`,
            ];

            if (skipped) {
                parts.push(`${skipped} skipped because the badge is marked complete.`);
            }

            if (failed) {
                parts.push(`${failed} failed; the reasons are by each name.`);
            }

            if (stopReason) {
                parts.push('Stopped early, because the rest would likely fail the same way.');
            }

            if (!profile.ok) {
                parts.push(
                    `Couldn't read your linked Scouts again (${why(profile)}), so the class may be out of date.`
                );
            }

            this.moveOutcome = parts.join(' ');
            this.moveOutcomeCls = skipped || failed || !profile.ok ? 'bad' : '';
            this.readLinked();
            this.linkedText = this.describeLinked();
            this.rebuild();
            this.loadRecords();
        }

        // ----- Ticking -----

        toggleHeader(columnId: string) {
            this.confirming = false;
            this.scouts = toggleColumn(this.scouts, columnId, this.approve);
            this.render();
        }

        toggleCellClick(memberId: string, columnId: string) {
            this.confirming = false;
            this.scouts = toggleCell(this.scouts, memberId, columnId, this.approve);
            this.render();
        }

        toggleRowClick(memberId: string) {
            this.confirming = false;
            this.scouts = toggleRow(
                this.scouts,
                memberId,
                this.columns.map(column => column.id),
                this.approve
            );
            this.render();
        }

        setApprove(approve: boolean) {
            this.approve = approve;
            this.scouts = dropLocked(this.scouts, approve);
            this.render();
        }

        setDate(value: string) {
            this.completionDate = value;
            this.render();
        }

        retryRecord(memberId: string) {
            const scout = this.scouts.find(item => item.memberId === memberId);

            if (scout) {
                this.records.delete(recordKey(scout));
            }

            this.rebuild();
            this.loadRecords();
        }

        // ----- Process -----

        askProcess() {
            if (!this.canProcess) {
                return;
            }

            const counts = signOffCounts(this.scouts, this.approve);
            const what = `${plural(counts.requirements, 'requirement')} for ${plural(counts.scouts, 'Scout')}`;
            const date = this.needsDate
                ? `, with ${longDate(this.completionDate)} as the completion date for any not yet completed`
                : '';

            this.confirmText = this.approve
                ? `Counselor approve ${what}${date}?`
                : `Mark ${what} completed on ${longDate(this.completionDate)}, to approve later?`;
            this.confirming = true;
            this.render();
        }

        cancelProcess() {
            this.confirming = false;
            this.render();
        }

        stop() {
            this.stopping = true;
            this.render();
        }

        /**
         * Signs off up to SENDERS Scouts at once, in grid order. Each Scout's
         * requirements go in writes of PART_SIZE, one after another, and the
         * grid shows each part as it's saved. A Scout's record is read again
         * as soon as their last part is answered, then the next Scout starts.
         */
        async process() {
            const choice = this.choice;

            if (!choice || this.busy || !this.canProcess) {
                return;
            }

            const settings = {
                approve: this.approve,
                completionDate: this.completionDate,
                today: today(),
            };
            const targets = this.gridScouts().filter(
                scout => ticksFor(scout, settings.approve).length
            );
            const total = targets.reduce(
                (sum, scout) => sum + ticksFor(scout, settings.approve).length,
                0
            );
            const run: SignOffRun = {
                badgeId: choice.badgeId,
                badgeToken: this.badgeToken,
                settings,
                labels: new Map(this.columns.map(column => [column.id, column.label])),
                saved: 0,
                failed: 0,
                notSent: 0,
                scoutsDone: 0,
                stopReason: '',
                active: new Set(),
            };

            this.confirming = false;
            this.processing = true;
            this.stopping = false;
            this.outcome = '';
            this.log = '';
            this.progressTotal = total;
            this.progressDone = 0;
            this.results = new Map(
                targets.map(scout => [scout.memberId, { state: 'queued', message: '' }])
            );
            this.showProgress(run, targets.length);

            const queue = [...targets];
            const sender = async () => {
                while (queue.length && !this.stopping && !run.stopReason) {
                    const target = queue.shift()!;
                    // The latest copy, in case a record was read since
                    const scout =
                        this.scouts.find(item => item.memberId === target.memberId) || target;

                    run.active.add(scout.memberId);
                    this.showProgress(run, targets.length);
                    await this.signOffScout(scout, run, targets.length);
                    run.active.delete(scout.memberId);
                    run.scoutsDone += 1;
                    this.showProgress(run, targets.length);
                }
            };

            await Promise.all(Array.from({ length: Math.min(SENDERS, targets.length) }, sender));

            const skipped = targets.filter(
                scout => this.results.get(scout.memberId)?.state === 'queued'
            );

            for (const scout of skipped) {
                this.results.set(scout.memberId, { state: 'skipped', message: '' });
                run.notSent += ticksFor(scout, settings.approve).length;
            }

            const parts = [
                `Saved ${run.saved} of ${plural(total, 'requirement')} for ${plural(targets.length, 'Scout')}.`,
            ];

            if (run.failed) {
                parts.push(`${run.failed} failed; the reasons are by each Scout's name.`);
            }

            if (run.stopReason) {
                parts.push(
                    `Stopped early (${run.stopReason}), because the rest would likely fail the same way; ${plural(run.notSent, 'requirement')} not sent.`
                );
            } else if (run.notSent) {
                parts.push(`Stopped as asked; ${plural(run.notSent, 'requirement')} not sent.`);
            }

            if (run.failed || run.notSent) {
                parts.push(
                    "What wasn't saved is still ticked, so you can check and sign off again."
                );
            }

            this.outcome = parts.join(' ');
            this.outcomeCls = run.failed || run.stopReason ? 'bad' : '';
            this.processing = false;
            this.stopping = false;
            this.progressText = '';
            this.render();
        }

        /**
         * One Scout's sign-off, part by part, then their record read again.
         * Stops between parts when asked to, or when another Scout's write
         * says the rest would fail too.
         */
        private async signOffScout(scout: ClassScout, run: SignOffRun, scoutCount: number) {
            const element = scoutSignOff(scout, run.settings);

            if (!element) {
                this.results.set(scout.memberId, { state: 'skipped', message: '' });

                return;
            }

            const parts = signOffParts(element, PART_SIZE);
            const count = element.requirements.length;
            const saved: string[] = [];
            const failed: { id: string; message: string }[] = [];
            let sent = 0;

            for (const [index, part] of parts.entries()) {
                if (this.stopping || run.stopReason) {
                    break;
                }

                const ids = part.requirements.map(item => String(item.id));

                this.results.set(scout.memberId, {
                    state: 'saving',
                    message: sent ? `${sent} of ${count} sent` : '',
                });
                this.render();

                const response = await api.saveBadgeRequirements(run.badgeId, [part]);
                const outcome = scoutOutcome(response, ids);

                sent += ids.length;
                this.addLog(
                    parts.length > 1
                        ? `${nameOf(scout)}, part ${index + 1} of ${parts.length}`
                        : nameOf(scout),
                    [part],
                    response
                );
                saved.push(...outcome.saved);
                failed.push(...outcome.failed);
                run.saved += outcome.saved.length;
                run.failed += outcome.failed.length;
                this.progressDone += ids.length;
                this.markSaved(scout, outcome.saved, run);

                if (outcome.stop && !run.stopReason) {
                    run.stopReason =
                        outcome.failed[0]?.message || 'Scoutbook stopped answering';
                }

                this.showProgress(run, scoutCount);
            }

            const notSent = count - sent;

            run.notSent += notSent;
            this.results.set(scout.memberId, scoutResult(saved, failed, notSent, run.labels));

            if (!sent) {
                this.render();

                return;
            }

            // Read their record again, so the grid shows what Scoutbook has now
            const result = this.results.get(scout.memberId)!;

            this.results.set(scout.memberId, {
                ...result,
                message: [result.message, 'reading their record again…'].filter(Boolean).join('; '),
            });
            this.render();

            const record = await this.readRecord(scout, run.badgeId);

            this.results.set(scout.memberId, result);

            if (run.badgeToken === this.badgeToken) {
                this.records.set(recordKey(scout), record);
            }

            this.rebuild();
        }

        /**
         * Shows saved requirements as recorded straight away, and drops their
         * ticks. Failed ones stay ticked.
         */
        private markSaved(scout: ClassScout, ids: string[], run: SignOffRun) {
            if (!ids.length || run.badgeToken !== this.badgeToken) {
                return;
            }

            const key = recordKey(scout);
            const record = this.records.get(key);

            if (record?.progress === 'loaded') {
                this.records.set(key, {
                    progress: 'loaded',
                    recorded: withSaved(record.recorded, ids, run.settings.approve),
                });
            }

            const done = new Set(ids);

            this.scouts = this.scouts.map(item =>
                item.memberId === scout.memberId
                    ? { ...item, checked: new Set([...item.checked].filter(id => !done.has(id))) }
                    : item
            );
            this.rebuild();
        }

        private showProgress(run: SignOffRun, scoutCount: number) {
            const names = this.scouts
                .filter(scout => run.active.has(scout.memberId))
                .sort(byName)
                .map(nameOf);

            this.progressText = names.length
                ? `Signing off ${names.join(', ')} (${run.scoutsDone} of ${plural(scoutCount, 'Scout')} done)…`
                : `${run.scoutsDone} of ${plural(scoutCount, 'Scout')} done.`;
            this.render();
        }

        // ----- Building the view -----

        private addToRoster(scouts: PastedScout[]) {
            const known = new Set(this.roster.map(scout => scout.memberId));
            const added = scouts.filter(scout => !known.has(scout.memberId));

            if (!added.length) {
                return;
            }

            this.roster = [...this.roster, ...added];

            // Added again, perhaps with a corrected last name: may be linked again
            for (const scout of added) {
                this.refusals.delete(scout.memberId);
            }

            this.rebuild();
            this.loadRecords();
        }

        private readLinked() {
            const profile = this.profile;
            const badgeId = this.choice?.badgeId || '';

            this.linked =
                profile?.ok && badgeId ? linkedYouths(profile.body, badgeId) : new Map();
            this.linkReady = !!profile?.ok;
            this.profileProblem =
                this.choice && !profile?.ok
                    ? `Couldn't read the Scouts linked to you (${why(profile)}), so every Scout shows as not linked, and linking is off until it loads.`
                    : '';
        }

        /** Places every Scout in the class again, keeping ticks where they still fit. */
        private rebuild() {
            const before = new Map(this.scouts.map(scout => [scout.memberId, scout]));

            this.scouts = this.roster.map(pasted => {
                let scout = placeScout(pasted, this.linked, this.versionId);
                const refusal = this.refusals.get(pasted.memberId);

                if (scout.section === 'unlinked' && refusal) {
                    scout = { ...scout, section: refusedSection(refusal), message: refusal };
                }

                const record = scout.userId ? this.records.get(recordKey(scout)) : undefined;

                if (record && scout.section === 'ready') {
                    scout = applyRecord(scout, record);
                }

                const old = before.get(pasted.memberId);

                if (
                    old &&
                    old.section === 'ready' &&
                    scout.section === 'ready' &&
                    old.versionId === scout.versionId
                ) {
                    scout.checked = old.checked;
                }

                return scout;
            });
            this.render();
        }

        /** Reads the record of every Scout in the grid that hasn't been read. */
        private async loadRecords() {
            const choice = this.choice;
            const badgeToken = this.badgeToken;
            const queue = this.scouts
                .filter(
                    scout =>
                        scout.section === 'ready' &&
                        scout.userId &&
                        !this.records.has(recordKey(scout))
                )
                .map(scout => ({ userId: scout.userId, versionId: scout.versionId }));

            if (!choice || !queue.length) {
                return;
            }

            for (const item of queue) {
                this.records.set(recordKey(item), { progress: 'loading' });
            }

            this.rebuild();

            const reader = async () => {
                while (queue.length) {
                    const item = queue.shift()!;
                    const record = await this.readRecord(item, choice.badgeId);

                    if (badgeToken !== this.badgeToken) {
                        return;
                    }

                    this.records.set(recordKey(item), record);
                    this.rebuild();
                }
            };

            await Promise.all(Array.from({ length: READERS }, reader));
        }

        /** Reads one Scout's record for the badge, as the grid needs it. */
        private async readRecord(
            item: { userId: string; versionId: string },
            badgeId: string
        ): Promise<RecordState> {
            const response = await api.youthBadgeRequirements(item.userId, badgeId);

            if (!response.ok) {
                return {
                    progress: 'failed',
                    message: `Couldn't read their record (${why(response)}).`,
                };
            }

            // The record names the version it's on; ticks are only safe when
            // that's the version the grid shows. A badge not started yet is
            // on no version, and has nothing recorded, whatever version it
            // names.
            if (recordNotStarted(response.body)) {
                return {
                    progress: 'loaded',
                    recorded: {
                        all: false,
                        completed: new Set(),
                        leader: new Set(),
                        approved: new Set(),
                    },
                };
            }

            const onVersion = String(response.body?.versionId ?? '');

            if (onVersion && onVersion !== item.versionId) {
                return {
                    progress: 'failed',
                    message:
                        'Their record is on another requirements version than your linked Scouts list says. Reload this page to read both again.',
                };
            }

            return { progress: 'loaded', recorded: recordedRequirements(response.body) };
        }

        private gridScouts(): ClassScout[] {
            return this.scouts.filter(inGrid).sort(byName);
        }

        /** Rebuilds everything shown from the class, ticks and results. */
        private render() {
            const approve = this.approve;
            const columnIds = this.columns.map(column => column.id);
            const grid = this.gridScouts();

            this.busy = this.processing || this.linking || this.moving;
            this.lockCls = this.busy ? 'locked' : '';
            this.classSize = this.roster.length;
            this.linkedCount = this.linked.size;
            this.classText = this.describeClass();
            this.headerCells = this.columns.map(column => ({
                id: column.id,
                label: column.sub,
                fullLabel: column.label,
                title: `${column.label}: ${column.text}`.slice(0, 300),
                state: columnState(this.scouts, column.id, approve),
            }));
            this.gridRows = this.columns.length
                ? grid.map(scout => this.gridRow(scout, columnIds))
                : [];
            this.sectionViews = sectionGroups(this.scouts).map(group => ({
                key: group.key,
                title: group.title,
                note: SECTION_NOTES[group.section as Exclude<Section, 'ready' | 'finished'>],
                canLink: group.section === 'unlinked',
                scouts: group.scouts.map(scout => ({
                    memberId: scout.memberId,
                    name: nameOf(scout),
                    detail: this.sectionDetail(scout),
                    canEdit: EDITABLE.has(scout.section),
                    editing: scout.memberId === this.editing,
                    message: scout.message || '',
                })),
                versionId: group.versionId,
                ...this.moveView(group.section, group.versionId, group.version, group.scouts.length),
            }));

            if (!this.linking) {
                const unlinked = this.scouts.filter(
                    scout => scout.section === 'unlinked'
                ).length;

                this.linkLabel = `Link ${unlinked === 1 ? 'this Scout' : `these ${unlinked} Scouts`} to you for ${this.badgeName}`;
            }

            // Footer
            const counts = signOffCounts(this.scouts, approve);
            const dateNeeded = needsCompletionDate(this.scouts, approve);
            const badDate =
                dateNeeded && (!this.completionDate || this.completionDate > today());

            this.needsDate = dateNeeded;
            this.canProcess = counts.requirements > 0 && !badDate && !this.busy;
            this.summary = counts.requirements
                ? `${plural(counts.requirements, 'requirement')} ticked for ${plural(counts.scouts, 'Scout')}.${badDate ? ' Choose a completion date that isn’t in the future.' : ''}`
                : 'Nothing ticked yet.';
            this.processLabel = approve ? 'Counselor approve…' : 'Mark completed…';

            if (!counts.requirements) {
                this.confirming = false;
            }

            this.preview =
                this.debug && counts.requirements
                    ? JSON.stringify(
                          signOffBody(grid, {
                              approve,
                              completionDate: this.completionDate,
                              today: today(),
                          }),
                          null,
                          2
                      )
                    : '';
        }

        private gridRow(scout: ClassScout, columnIds: string[]): GridRow {
            const approve = this.approve;
            const result = this.results.get(scout.memberId);
            const loaded = scout.progress === 'loaded';
            let status = '';

            if (result) {
                // "Saving… 10 of 36 sent", "Saved: 36 requirements"
                status = [RESULT_TEXT[result.state], result.message]
                    .filter(Boolean)
                    .join(result.state === 'saving' ? ' ' : ': ');
            } else if (scout.section === 'finished') {
                status = this.finishedText(scout);
            } else if (scout.progress === 'failed') {
                status = scout.message;
            } else if (!loaded) {
                status = 'Reading their record…';
            } else {
                const ticks = ticksFor(scout, approve).length;

                status = ticks ? `${plural(ticks, 'requirement')} to sign off` : '';
            }

            return {
                memberId: scout.memberId,
                userId: scout.userId,
                name: nameOf(scout),
                cls: result?.state || '',
                canTick: canTick(scout),
                state: rowState(scout, columnIds, approve),
                status,
                canRetry: scout.progress === 'failed' && !this.busy,
                cells: this.columns.map(column => {
                    if (!loaded) {
                        return {
                            id: column.id,
                            cls: 'unknown',
                            mark: '',
                            title: `${column.label}: not read yet`,
                            tickable: false,
                            checked: false,
                        };
                    }

                    const state = requirementState(scout, column.id);
                    const tickable = !isLocked(scout, column.id, approve);
                    const checked = tickable && scout.checked.has(column.id);
                    const stateText = scout.allRecorded
                        ? 'done, because the badge itself is finished'
                        : STATE_TEXT[state];

                    return {
                        id: column.id,
                        cls: `${state}${checked ? ' ticked' : ''}`,
                        mark: MARKS[state],
                        title: `${nameOf(scout)}, ${column.label}: ${stateText}`,
                        tickable,
                        checked,
                    };
                }),
            };
        }

        /** "Already finished: Awarded, on the 2023 requirements" */
        private finishedText(scout: ClassScout): string {
            const status = isFinished(scout.status) ? scout.status : '';
            const otherVersion =
                scout.version && scout.versionId !== this.versionId
                    ? `on the ${scout.version} requirements`
                    : '';
            const detail = [status, otherVersion].filter(Boolean).join(', ');

            return `Already finished${detail ? ': ' + detail : ''}`;
        }

        private sectionDetail(scout: ClassScout): string {
            const parts = [`member ID ${scout.memberId}`];
            const linkState = scout.section === 'unlinked' && this.linkStates.get(scout.memberId);

            if (linkState) {
                parts.push(LINK_STATE_TEXT[linkState]);
            }

            if (scout.message) {
                parts.push(`Scoutbook said: ${scout.message}`);
            }

            const moveNote = scout.section === 'version' && this.moveNotes.get(scout.memberId);

            if (moveNote) {
                parts.push(moveNote);
            }

            return parts.join(', ');
        }

        private yearOf(versionId: string): string {
            return this.versions.find(version => version.versionId === versionId)?.year || 'chosen';
        }

        /** The version group's move button and notes, by Scoutbook's rule. */
        private moveView(
            section: Section,
            fromVersionId: string,
            fromYear: string,
            count: number
        ): Pick<SectionView, 'moveNote' | 'canMove' | 'moveLabel' | 'confirming' | 'confirmText'> {
            const none = {
                moveNote: '',
                canMove: false,
                moveLabel: '',
                confirming: false,
                confirmText: '',
            };

            if (section !== 'version') {
                return none;
            }

            const toYear = this.yearOf(this.versionId);
            const from = fromYear || 'their';
            const move = versionMove(this.versions, fromVersionId, this.versionId);
            const these = count === 1 ? 'this Scout' : `these ${count} Scouts`;

            if (move === 'skip') {
                return {
                    ...none,
                    moveNote: `Moving ${these} to the ${toYear} requirements would skip a version, and Scoutbook warns that loses progress. Move them one version at a time in Scoutbook, or choose the ${from} requirements in step 3.`,
                };
            }

            if (move === 'back') {
                return {
                    ...none,
                    moveNote: `Scoutbook warns that moving to an earlier version loses progress, so this page won't. Choose the ${from} requirements in step 3 to sign them off.`,
                };
            }

            if (move !== 'next') {
                return none;
            }

            return {
                moveNote: `Or move ${these} up to the ${toYear} requirements. Scoutbook says moving ahead one version carries over applicable progress. A Scout whose badge is marked complete is skipped, as Scoutbook does.`,
                canMove: true,
                moveLabel: `Move ${these} to the ${toYear} requirements…`,
                confirming: this.moveConfirm === fromVersionId,
                confirmText: `Move ${plural(count, 'Scout')} from the ${from} to the ${toYear} requirements in Scoutbook?`,
            };
        }

        private describeClass(): string {
            const total = this.roster.length;

            if (!total) {
                return 'Add the Scouts in your class: paste their member IDs and last names, or pick from the Scouts already linked to you.';
            }

            const count = (section: Section) =>
                this.scouts.filter(scout => scout.section === section).length;
            const refused = count('assigned') + count('notFound');
            const parts = [
                `${count('ready')} ready to sign off`,
                count('version') ? `${count('version')} on another version` : '',
                count('unlinked') ? `${count('unlinked')} not linked yet` : '',
                refused ? `${refused} refused` : '',
                count('finished') ? `${count('finished')} already finished` : '',
            ].filter(Boolean);

            return `${plural(total, 'Scout')} in the class: ${parts.join(', ')}.`;
        }

        private renderLinked() {
            const inClass = new Set(this.roster.map(scout => scout.memberId));
            const youths = [...this.linked.values()].sort(
                (a, b) =>
                    a.lastName.localeCompare(b.lastName) ||
                    a.firstName.localeCompare(b.firstName)
            );

            this.linkedChoices = youths.map(youth => {
                const already = inClass.has(youth.memberId);
                const finished = isFinished(youth.status);
                const version = youth.notStarted
                    ? ''
                    : youth.versionId === this.versionId
                      ? 'this version'
                      : `${youth.version || 'unknown'} requirements`;

                return {
                    memberId: youth.memberId,
                    name: nameOf(youth),
                    detail: [
                        youth.notStarted ? 'not started yet' : youth.status || 'no status',
                        version,
                        already ? 'already in the class' : '',
                        finished && !already ? 'nothing left to sign off' : '',
                    ]
                        .filter(Boolean)
                        .join(', '),
                    cls: already ? 'old' : '',
                    checked: already || this.linkedPicks.has(youth.memberId),
                    // Finished Scouts can join the class; the grid shows them done
                    disabled: already,
                };
            });
            const open = this.linkedChoices.filter(choice => !choice.disabled);
            const picked = open.filter(choice => choice.checked).length;

            this.linkedAll = !open.length
                ? 'empty'
                : picked === open.length
                  ? 'all'
                  : picked
                    ? 'some'
                    : 'none';
            this.linkedAddCount = picked;
            this.linkedAddLabel = picked ? `Add ${plural(picked, 'Scout')}` : 'Add';
        }

        private addLog(what: string, body: unknown, response: ApiResponse) {
            if (!this.debug) {
                return;
            }

            const entry = JSON.stringify(
                { what, sent: body, status: response.status, answer: response.body },
                null,
                2
            );

            this.log = this.log ? `${this.log}\n${entry}` : entry;
        }

        private describeLinked(): string {
            const profile = this.profile;

            if (!profile?.ok || !this.choice) {
                return '';
            }

            const summary = linkedSummary(profile.body, this.choice.badgeId);

            if (!summary.total) {
                return 'No Scouts are linked to you for this badge yet.';
            }

            const parts = summary.byVersion.map(group => {
                const known = this.versions.find(
                    version => version.versionId === group.versionId
                );
                const name =
                    group.versionId === this.versionId
                        ? 'this version'
                        : `the ${group.year || known?.year || 'version ' + group.versionId} requirements`;

                return `${group.count} on ${name}`;
            });

            if (summary.notStarted) {
                parts.push(`${summary.notStarted} not started yet`);
            }

            return `${plural(summary.total, 'Scout is', 'Scouts are')} linked to you for this badge: ${parts.join(', ')}.`;
        }

        private addProblem(problem: string) {
            this.problems = [...this.problems, problem];
            this.canRetry = true;
        }

        private clearRequirements() {
            this.canRetry = false;
            this.columnCount = 0;
            this.columns = [];
            this.headerGroups = [];
            this.requirementRows = [];
            this.linkedText = '';
            this.problems = [];
            this.loadingText = '';
            this.confirming = false;
            this.rebuild();
        }

        /** Options re-render, so set the drop-down's value after a change. */
        private syncSelect() {
            if (this.versionSelect) {
                this.versionSelect.value = this.versionId;
            }
        }
    }
);
