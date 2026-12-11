/**
 * Unlink Scouts: every Scout linked to you, one row per badge. Filter by
 * badge and name, pick rows (or all of them), and unlink them, one Scout at
 * a time with a progress bar, as Merit Badge Class saves.
 */
import { component, css, html } from 'fudgel';
import type { ApiResponse, Claims } from '../bridge-client';
import { debugMode } from '../debug';
import { api } from '../scoutbook-api';
import { plural, why } from '../text';
import type { Outcome } from '../write-outcome';
import { listNames, scoutsWithBadges, type ScoutEntry } from '../scout-badges/scout-badges-data';
import {
    badgeOptions,
    filterRows,
    removeBadgesBody,
    removeYouthBody,
    unlinkOutcome,
    unlinkPlan,
    unlinkRows,
    type UnlinkRow,
    type UnlinkStep,
} from './unlink-data';

type RowState = 'queued' | 'working' | 'unlinked' | 'failed' | 'skipped';

interface ShownRow {
    key: string;
    memberId: string;
    name: string;
    badgeName: string;
    status: string;
    checked: boolean;
    cls: string;
    stateText: string;
    stateTitle: string;
}

interface Choice {
    value: string;
    label: string;
    selected: boolean;
}

interface Line {
    text: string;
    cls: string;
}

/** A short rest between writes. */
const PAUSE_MS = 500;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const STATE_TEXT: Record<RowState, string> = {
    queued: 'Waiting',
    working: 'Unlinking…',
    unlinked: 'Unlinked',
    failed: 'Failed',
    skipped: 'Not sent',
};

component(
    'sbt-unlink-scouts',
    {
        prop: ['claims'],
        style: css`
            .problem {
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .note {
                font-style: italic;
            }

            .detail {
                font-size: 0.85em;
                color: #444;
            }

            .filters {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.5em 1.5em;
                margin: 0.6em 0;
            }

            .filters select,
            .filters input[type='search'] {
                max-width: 100%;
                padding: 0.3em 0.5em;
                font: inherit;
            }

            .filters input[type='search'] {
                width: 18em;
            }

            .table-wrap {
                overflow-x: auto;
                max-height: 60vh;
                overflow-y: auto;
                border: 1px solid var(--palette-very-light);
            }

            table {
                width: 100%;
                border-collapse: collapse;
            }

            th,
            td {
                padding: 0.3em 0.6em;
                border-bottom: 1px solid var(--palette-very-light);
                text-align: left;
                vertical-align: top;
            }

            thead th {
                position: sticky;
                top: 0;
                z-index: 1;
                background: var(--palette-soft-background);
            }

            th.pick,
            td.pick {
                width: 2em;
            }

            tr.checked td {
                background: #eef4ff;
            }

            .status.finished {
                color: #276227;
            }

            .state.unlinked {
                color: #276227;
                font-weight: bold;
            }

            .state.failed {
                color: var(--palette-severe);
                font-weight: bold;
            }

            .option {
                margin: 0.8em 0 0;
            }

            .option .detail {
                display: block;
                margin-left: 1.6em;
            }

            .actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.8em;
                margin: 0.8em 0;
            }

            .confirm,
            .progress {
                display: flex;
                flex: 1 1 100%;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.8em;
            }

            .confirm-box {
                margin: 0.8em 0;
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .confirm-box ul {
                max-height: 14em;
                overflow-y: auto;
                margin: 0.4em 0;
            }

            .confirm span,
            .save,
            .heading {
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

            .results li.bad {
                color: var(--palette-severe);
            }

            details.preview pre {
                max-height: 20em;
                overflow: auto;
                font-size: 0.8em;
                white-space: pre-wrap;
            }
        `,
        template: html`
            <section>
                <h2>Unlink Scouts</h2>
                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *if="problem">
                    {{ problem }}
                    <button type="button" *if="canRetry" @click="load()">
                        Try again
                    </button>
                </p>

                <div *if="loaded">
                    <p>{{ summary }}</p>
                    <div class="filters" *if="hasRows">
                        <label>
                            Merit badge
                            <select @change="setBadge($event.target.value)">
                                <option
                                    *for="choice of badgeChoices track choice.value"
                                    value="{{ choice.value }}"
                                    .selected="choice.selected"
                                >
                                    {{ choice.label }}
                                </option>
                            </select>
                        </label>
                        <input
                            type="search"
                            placeholder="Filter by name or member ID"
                            @input="setName($event.target.value)"
                        />
                        <span class="detail" *if="shownText">{{ shownText }}</span>
                    </div>
                    <p class="note" *if="hasRows && !rows.length">
                        No Scouts match.
                    </p>
                    <div class="table-wrap" *if="rows.length">
                        <table>
                            <thead>
                                <tr>
                                    <th class="pick">
                                        <input
                                            type="checkbox"
                                            title="Select or clear every Scout shown"
                                            .checked="allState === 'all'"
                                            .indeterminate="allState === 'some'"
                                            .disabled="busy"
                                            @change="toggleAll()"
                                        />
                                    </th>
                                    <th>Scout</th>
                                    <th>Member ID</th>
                                    <th>Merit badge</th>
                                    <th>Status</th>
                                    <th *if="showStates">Unlinking</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr *for="row of rows track row.key" class="{{ row.cls }}">
                                    <td class="pick">
                                        <input
                                            type="checkbox"
                                            title="Select {{ row.name }}, {{ row.badgeName }}"
                                            .checked="row.checked"
                                            .disabled="busy"
                                            @change="toggleRow(row.key, $event.target.checked)"
                                        />
                                    </td>
                                    <td>{{ row.name }}</td>
                                    <td>{{ row.memberId }}</td>
                                    <td>{{ row.badgeName }}</td>
                                    <td class="status {{ row.statusCls }}">{{ row.status }}</td>
                                    <td *if="showStates" class="state {{ row.stateCls }}" title="{{ row.stateTitle }}">
                                        {{ row.stateText }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="option" *if="hasRows">
                        <label>
                            <input
                                type="checkbox"
                                .checked="takeOffList"
                                .disabled="busy"
                                @change="setTakeOffList($event.target.checked)"
                            />
                            Take Scouts off my list when they have no badges left with me
                        </label>
                        <span class="detail">
                            Ticked, this works like Scoutbook's Remove Youth. Unticked,
                            it works like its Unassign button, which leaves them on your
                            list under "No badges with you".
                        </span>
                    </div>

                    <div class="actions" *if="hasRows">
                        <button
                            type="button"
                            class="save"
                            *if="!busy && !confirming"
                            .disabled="!pickedCount"
                            @click="askUnlink()"
                        >
                            {{ unlinkLabel }}
                        </button>
                        <span *if="!busy && !confirming && pickedCount">{{ pickedText }}</span>
                        <button
                            type="button"
                            *if="!busy && !confirming && pickedCount"
                            @click="clearPicks()"
                        >
                            Clear the selection
                        </button>
                        <div class="progress" *if="processing">
                            <progress .max="progressTotal" .value="progressDone"></progress>
                            <span>{{ progressText }}</span>
                            <button type="button" .disabled="stopping" @click="stop()">
                                {{ stopping ? 'Stopping after this one…' : 'Stop after this one' }}
                            </button>
                        </div>
                    </div>

                    <div class="confirm-box" *if="confirming">
                        <div class="heading">{{ confirmText }}</div>
                        <ul>
                            <li *for="line of confirmLines">{{ line.text }}</li>
                        </ul>
                        <p *if="takeOffList">
                            Scouts left with no badges with you come off your list too, as
                            when you remove a youth in Scoutbook. To counsel them again,
                            link them again.
                        </p>
                        <p *if="!takeOffList">
                            Scouts left with no badges with you stay on your list, as with
                            Scoutbook's Unassign button. To counsel them again, link them
                            again.
                        </p>
                        <div class="confirm">
                            <button type="button" class="save" @click="unlink()">
                                Yes, unlink them
                            </button>
                            <button type="button" @click="cancelUnlink()">Back</button>
                        </div>
                    </div>

                    <p class="outcome {{ outcomeCls }}" *if="outcome">{{ outcome }}</p>
                    <ul class="results" *if="results.length">
                        <li *for="line of results" class="{{ line.cls }}">{{ line.text }}</li>
                    </ul>
                    <details class="preview" *if="debug && log">
                        <summary>What was sent and what came back</summary>
                        <pre>{{ log }}</pre>
                    </details>
                </div>
            </section>
        `,
    },
    class {
        claims?: Claims | null;
        allState: 'all' | 'some' | 'none' = 'none';
        badgeChoices: Choice[] = [];
        busy = false;
        canRetry = false;
        confirmLines: Line[] = [];
        confirmText = '';
        confirming = false;
        debug = debugMode();
        hasRows = false;
        loaded = false;
        loadingText = '';
        log = '';
        outcome = '';
        outcomeCls = '';
        pickedCount = 0;
        pickedText = '';
        problem = '';
        processing = false;
        progressDone = 0;
        progressText = '';
        progressTotal = 0;
        results: Line[] = [];
        rows: (ShownRow & { statusCls: string; stateCls: string })[] = [];
        showStates = false;
        shownText = '';
        stopping = false;
        summary = '';
        takeOffList = true;
        unlinkLabel = 'Unlink';
        private allRows: UnlinkRow[] = [];
        private badge = '';
        private entries: ScoutEntry[] = [];
        private memberId = '';
        private name = '';
        private picked = new Set<string>();
        private states = new Map<string, { state: RowState; message: string }>();
        private token = 0;

        private onLeave = (event: BeforeUnloadEvent) => {
            if (this.processing) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        onInit() {
            window.addEventListener('beforeunload', this.onLeave);
            this.claimsChanged();
        }

        onDestroy() {
            window.removeEventListener('beforeunload', this.onLeave);
        }

        onChange(propName: string) {
            if (propName === 'claims') {
                this.claimsChanged();
            }
        }

        private claimsChanged() {
            const memberId = this.claims?.mid ? String(this.claims.mid) : '';

            if (memberId && memberId !== this.memberId && !this.busy) {
                this.memberId = memberId;
                this.picked = new Set();
                this.states = new Map();
                this.load();
            }
        }

        async load() {
            const token = ++this.token;

            this.problem = '';
            this.canRetry = false;
            this.loadingText = 'Reading the Scouts linked to you from Scoutbook…';
            const profile = await api.counselorProfile(this.memberId);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';

            if (!profile.ok) {
                this.problem = `Couldn't read the Scouts linked to you (${why(profile)}).`;
                this.canRetry = true;

                return;
            }

            this.setProfile(profile);
        }

        // ----- Filters and picks -----

        setBadge(value: string) {
            this.badge = value;
            this.renderRows();
        }

        setName(text: string) {
            this.name = text;
            this.renderRows();
        }

        toggleRow(key: string, checked: boolean) {
            if (this.busy) {
                return;
            }

            if (checked) {
                this.picked.add(key);
            } else {
                this.picked.delete(key);
            }

            this.confirming = false;
            this.renderRows();
        }

        toggleAll() {
            if (this.busy) {
                return;
            }

            const shown = filterRows(this.allRows, this.badge, this.name);
            const pickAll = this.allState !== 'all';

            for (const row of shown) {
                if (pickAll) {
                    this.picked.add(row.key);
                } else {
                    this.picked.delete(row.key);
                }
            }

            this.confirming = false;
            this.renderRows();
        }

        setTakeOffList(on: boolean) {
            if (this.busy) {
                return;
            }

            this.takeOffList = !!on;
            this.confirming = false;
        }

        clearPicks() {
            this.picked = new Set();
            this.confirming = false;
            this.renderRows();
        }

        // ----- Unlinking -----

        askUnlink() {
            const steps = unlinkPlan(this.entries, this.picked, this.takeOffList);

            if (!steps.length || this.busy) {
                return;
            }

            const badges = steps.reduce((sum, step) => sum + step.badgeIds.length, 0);
            const leaving = steps.filter(step => step.removeYouth).length;

            this.confirmText = `Unlink ${plural(steps.length, 'Scout')}${badges ? ` from ${plural(badges, 'badge')}` : ''}${leaving ? `, taking ${leaving} off your list` : ''}?`;
            this.confirmLines = steps.map(step => ({
                text: step.badgeIds.length
                    ? `${step.name}: ${listNames(step.badgeNames)}${step.removeYouth ? ', then off your list' : step.emptied ? ' (stays on your list with no badges)' : ''}`
                    : `${step.name}: no badges with you, so off your list`,
                cls: '',
            }));
            this.confirming = true;
            this.outcome = '';
            this.results = [];
        }

        cancelUnlink() {
            this.confirming = false;
        }

        stop() {
            this.stopping = true;
        }

        /** Unlinks each Scout on their own, in name order. */
        async unlink() {
            const steps = unlinkPlan(this.entries, this.picked, this.takeOffList);

            if (!steps.length || this.busy) {
                return;
            }

            let unlinked = 0;
            let stopReason = '';
            const results: Line[] = [];
            const gone: UnlinkStep[] = [];

            this.confirming = false;
            this.processing = true;
            this.busy = true;
            this.stopping = false;
            this.outcome = '';
            this.results = [];
            this.log = '';
            this.progressTotal = steps.length;
            this.progressDone = 0;
            this.states = new Map(
                steps.flatMap(step =>
                    step.keys.map(key => [key, { state: 'queued' as RowState, message: '' }])
                )
            );
            this.renderRows();

            for (const [index, step] of steps.entries()) {
                if (this.stopping || stopReason) {
                    break;
                }

                this.setStates(step.keys, 'working', '');
                this.progressText = `Unlinking ${step.name} (${index + 1} of ${steps.length})…`;
                this.renderRows();

                let outcome: Outcome = { ok: true, message: '', stop: false };
                let badgesGone = false;

                if (step.badgeIds.length) {
                    const body = removeBadgesBody(this.memberId, step);
                    const response = await api.removeYouthBadges(body);

                    outcome = unlinkOutcome(response);
                    badgesGone = outcome.ok;
                    this.addLog(step.name, 'youths/removeMeritBadges', body, response);
                }

                if (outcome.ok && step.removeYouth) {
                    if (step.badgeIds.length) {
                        await pause(PAUSE_MS);
                    }

                    const body = removeYouthBody(this.memberId, step);
                    const response = await api.removeFromYouth(body);
                    const second = unlinkOutcome(response);

                    this.addLog(step.name, 'removeFromYouth', body, response);

                    if (!second.ok) {
                        outcome = {
                            ...second,
                            message: badgesGone
                                ? `unlinked from ${listNames(step.badgeNames)}, but taking them off your list failed: ${second.message}`
                                : second.message,
                        };
                    }
                }

                if (outcome.ok) {
                    unlinked += 1;
                    gone.push(step);
                    this.setStates(step.keys, 'unlinked', '');
                    results.push({
                        text: step.badgeIds.length
                            ? `${step.name}: unlinked from ${listNames(step.badgeNames)}${step.removeYouth ? ', and taken off your list' : step.emptied ? '; still on your list with no badges' : ''}.`
                            : `${step.name}: taken off your list.`,
                        cls: '',
                    });
                } else {
                    this.setStates(step.keys, badgesGone ? 'unlinked' : 'failed', outcome.message);

                    if (badgesGone) {
                        // The badges are gone even though the rest failed
                        for (const key of step.keys) {
                            this.picked.delete(key);
                        }
                    }

                    results.push({ text: `${step.name}: ${outcome.message}`, cls: 'bad' });
                }

                if (outcome.stop) {
                    stopReason = outcome.message;
                }

                this.progressDone = index + 1;
                this.results = [...results];
                this.renderRows();

                if (index < steps.length - 1 && !this.stopping && !stopReason) {
                    await pause(PAUSE_MS);
                }
            }

            const skipped = steps.filter(
                step => this.states.get(step.keys[0])?.state === 'queued'
            );

            for (const step of skipped) {
                this.setStates(step.keys, 'skipped', '');
            }

            for (const step of gone) {
                for (const key of step.keys) {
                    this.picked.delete(key);
                }
            }

            const failed = steps.length - unlinked - skipped.length;
            const parts = [`Unlinked ${unlinked} of ${plural(steps.length, 'Scout')}.`];

            if (failed) {
                parts.push(`${failed} didn't work; the reasons are below.`);
            }

            if (stopReason) {
                parts.push(
                    `Stopped early (${stopReason}), because the rest would likely fail the same way.`
                );
            } else if (skipped.length) {
                parts.push(`Stopped as asked; ${plural(skipped.length, 'Scout')} not sent.`);
            }

            if (failed || skipped.length) {
                parts.push('Those not unlinked are still selected, so you can try again.');
            }

            this.progressText = 'Reading your Scouts from Scoutbook again…';
            this.renderRows();

            // Read the list again, so it shows what Scoutbook has now
            const profile = await api.counselorProfile(this.memberId);

            if (profile.ok) {
                this.setProfile(profile, false);

                const still = gone.filter(step =>
                    step.keys.some(key => this.allRows.some(row => row.key === key))
                );

                if (still.length) {
                    parts.push(
                        `Scoutbook still lists ${listNames(still.map(step => step.name))} as linked; reload this page in a minute to check again.`
                    );
                }
            } else {
                parts.push(
                    `Couldn't read your Scouts again (${why(profile)}), so reload this page to see the list as Scoutbook has it now.`
                );
            }

            this.outcome = parts.join(' ');
            this.outcomeCls = failed || stopReason ? 'bad' : '';
            this.results = results;
            this.processing = false;
            this.busy = false;
            this.stopping = false;
            this.progressText = '';
            this.renderRows();
        }

        // ----- Building the view -----

        private setProfile(profile: ApiResponse, resetStates = true) {
            this.entries = scoutsWithBadges(profile.body);
            this.allRows = unlinkRows(this.entries);

            const keys = new Set(this.allRows.map(row => row.key));

            this.picked = new Set([...this.picked].filter(key => keys.has(key)));

            if (resetStates) {
                this.states = new Map();
            }

            const options = badgeOptions(this.allRows);

            if (!options.some(option => option.value === this.badge)) {
                this.badge = '';
            }

            const scouts = this.entries.length;
            const badges = this.allRows.filter(row => row.badgeId).length;

            this.loaded = true;
            this.hasRows = this.allRows.length > 0;
            this.summary = scouts
                ? `${plural(scouts, 'Scout is', 'Scouts are')} linked to you, for ${plural(badges, 'badge')} in all. Choose a merit badge or type a name to narrow the list, select the Scouts to unlink, then Unlink.`
                : 'No Scouts are linked to you.';
            this.badgeChoices = options.map(option => ({
                ...option,
                selected: option.value === this.badge,
            }));
            this.renderRows();
        }

        private setStates(keys: string[], state: RowState, message: string) {
            for (const key of keys) {
                this.states.set(key, { state, message });
            }
        }

        private renderRows() {
            const shown = filterRows(this.allRows, this.badge, this.name);
            const pickedShown = shown.filter(row => this.picked.has(row.key)).length;
            const pickedCount = [...this.picked].length;
            const hidden = pickedCount - pickedShown;

            this.badgeChoices = this.badgeChoices.map(choice => ({
                ...choice,
                selected: choice.value === this.badge,
            }));
            this.rows = shown.map(row => {
                const found = this.states.get(row.key);
                const checked = this.picked.has(row.key);

                return {
                    key: row.key,
                    memberId: row.memberId,
                    name: row.name,
                    badgeName: row.badgeName,
                    status: row.status,
                    statusCls: row.finished ? 'finished' : '',
                    checked,
                    cls: checked ? 'checked' : '',
                    stateText: found
                        ? found.message
                            ? `${STATE_TEXT[found.state]}: ${found.message}`
                            : STATE_TEXT[found.state]
                        : '',
                    stateCls: found?.state || '',
                    stateTitle: found?.message || '',
                };
            });
            this.showStates = this.rows.some(row => row.stateText);
            this.allState =
                shown.length && pickedShown === shown.length
                    ? 'all'
                    : pickedShown
                      ? 'some'
                      : 'none';
            this.shownText =
                shown.length < this.allRows.length
                    ? `Showing ${shown.length} of ${this.allRows.length}`
                    : '';
            this.pickedCount = pickedCount;
            this.pickedText = hidden
                ? `${pickedCount} selected; ${hidden} of them hidden by the filters.`
                : `${pickedCount} selected.`;
            this.unlinkLabel = pickedCount ? `Unlink the ${pickedCount} selected…` : 'Unlink';
        }

        private addLog(name: string, call: string, body: unknown, response: ApiResponse) {
            this.log += `${name}: POST …/counselors/${call}\n${JSON.stringify(body)}\n→ ${
                response.status || response.error || 'no answer'
            } ${JSON.stringify(response.body)}\n\n`;
        }
    }
);
