/**
 * Merit Badges by Scout: every Scout linked to you, each with the badges
 * they're linked to you for. Open a badge to see that Scout's requirements
 * (Single Merit Badge, embedded with a preset), or link a Scout to more of
 * the badges you counsel.
 */
import { component, css, html } from 'fudgel';
import type { ApiResponse, Claims } from '../bridge-client';
import type { ProgressPreset } from '../scout-progress/sbt-scout-progress';
import { api } from '../scoutbook-api';
import { plural, why } from '../text';
import { linkBody, linkOutcomes } from '../merit-badge-signoff/class-roster';
import {
    counselorBadges,
    today,
    type CounselorBadge,
} from '../merit-badge-signoff/setup-data';
import {
    linkOptions,
    listNames,
    scoutsWithBadges,
    theirBadges,
    type LinkChoice,
    type ScoutBadge,
    type ScoutEntry,
    type TheirBadge,
} from './scout-badges-data';

interface BadgeChip {
    badgeId: string;
    name: string;
    detail: string;
    title: string;
    cls: string;
}

interface ScoutRow {
    memberId: string;
    name: string;
    badges: BadgeChip[];
}

interface OtherBadge {
    name: string;
    detail: string;
}

interface LinkPick extends LinkChoice {
    checked: boolean;
}

type TheirState = 'loading' | 'loaded' | 'failed';

/** A short rest between writes. */
const PAUSE_MS = 500;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function chip(badge: ScoutBadge, selected: boolean): BadgeChip {
    const version = badge.version ? `${badge.version} requirements` : '';

    return {
        badgeId: badge.badgeId,
        name: badge.name,
        detail: badge.notStarted ? 'Not started' : badge.status || 'No status',
        title: badge.notStarted
            ? `${badge.name}, not started yet`
            : [badge.name, version, badge.status].filter(Boolean).join(', '),
        cls: [badge.finished ? 'finished' : '', selected ? 'selected' : '']
            .join(' ')
            .trim(),
    };
}

component(
    'sbt-scout-badges',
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

            .filters input[type='search'] {
                width: 22em;
                max-width: 100%;
                padding: 0.3em 0.5em;
                font: inherit;
            }

            .scout-row {
                display: flex;
                flex-wrap: wrap;
                gap: 0.3em 1em;
                padding: 0.45em 0;
                border-bottom: 1px solid var(--palette-very-light);
            }

            .who {
                flex: 0 0 15em;
                max-width: 100%;
            }

            .who button {
                padding: 0;
                border: none;
                background: none;
                color: inherit;
                font: inherit;
                font-weight: bold;
                text-align: left;
                text-decoration: underline;
                cursor: pointer;
            }

            .who .detail {
                display: block;
            }

            .badges {
                display: flex;
                flex: 1 1 20em;
                flex-wrap: wrap;
                align-items: flex-start;
                gap: 0.3em;
            }

            .badge {
                display: inline-flex;
                flex-direction: column;
                margin: 0;
                padding: 0.2em 0.6em;
                border: 1px solid var(--palette-light);
                border-radius: 0.4em;
                background: var(--palette-white);
                color: var(--palette-black);
                font: inherit;
                font-size: 0.9em;
                line-height: 1.25;
                text-align: left;
                cursor: pointer;
            }

            .badge small {
                color: #555;
            }

            .badge.finished {
                border-color: #9c9;
                background: #e3f5e1;
            }

            .badge.selected {
                outline: 3px solid var(--palette-dark);
                outline-offset: 1px;
            }

            .badge:disabled {
                cursor: default;
            }

            .scout-head {
                display: flex;
                flex-wrap: wrap;
                align-items: baseline;
                gap: 0.3em 1em;
                margin: 0.8em 0;
            }

            .scout-name {
                font-size: 1.25em;
            }

            .record-title {
                font-size: 1.1em;
                font-weight: bold;
            }

            .step {
                margin: 1em 0;
            }

            .heading {
                font-weight: bold;
            }

            .others {
                margin: 0.3em 0;
                padding-left: 1.2em;
            }

            details.link {
                margin: 1em 0;
                padding: 0.4em 0.8em;
                border-left: 4px solid var(--palette-light);
                background: var(--palette-soft-background);
            }

            details.link summary {
                font-weight: bold;
                cursor: pointer;
            }

            .picks {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(16em, 1fr));
                gap: 0.2em 1em;
                margin: 0.5em 0;
            }

            .confirm {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.8em;
                margin: 0.5em 0;
            }

            .confirm span,
            .save {
                font-weight: bold;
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

            .record {
                margin-top: 1.5em;
                padding-top: 0.5em;
                border-top: 2px solid var(--palette-very-light);
            }
        `,
        template: html`
            <section #ref="top">
                <h2>Merit Badges by Scout</h2>
                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *if="problem">
                    {{ problem }}
                    <button type="button" *if="canRetry" @click="load()">
                        Try again
                    </button>
                </p>

                <!-- Hidden, not removed, while a Scout is open, so the filter and
                     the place in the list are still there on the way back -->
                <div .hidden="!listing">
                    <p>{{ summary }}</p>
                    <div class="filters" *if="hasScouts">
                        <input
                            type="search"
                            placeholder="Filter by name, member ID or badge"
                            @input="setFilter($event.target.value)"
                        />
                        <label>
                            <input
                                type="checkbox"
                                .checked="hideFinished"
                                @change="setHideFinished($event.target.checked)"
                            />
                            Hide finished badges
                        </label>
                        <span class="detail" *if="shownText">{{ shownText }}</span>
                    </div>
                    <p class="note" *if="hasScouts && !rows.length">
                        No Scouts match.
                    </p>
                    <div #ref="list">
                        <div
                            class="scout-row"
                            *for="row of rows track row.memberId"
                            data-member="{{ row.memberId }}"
                        >
                            <div class="who">
                                <button
                                    type="button"
                                    title="See all their badges and link them to more of yours"
                                    @click="openScout(row.memberId, '')"
                                >
                                    {{ row.name }}
                                </button>
                                <span class="detail">member ID {{ row.memberId }}</span>
                            </div>
                            <div class="badges">
                                <button
                                    type="button"
                                    *for="badge of row.badges track badge.badgeId"
                                    class="badge {{ badge.cls }}"
                                    title="{{ badge.title }}"
                                    @click="openScout(row.memberId, badge.badgeId)"
                                >
                                    {{ badge.name }}
                                    <small>{{ badge.detail }}</small>
                                </button>
                                <span class="note" *if="!row.badges.length">
                                    No badges linked to you
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div *if="scout">
                    <div class="scout-head">
                        <button type="button" .disabled="busy" @click="backToList()">
                            ← All Scouts
                        </button>
                        <strong class="scout-name">{{ scout.name }}</strong>
                        <span class="detail">member ID {{ scout.memberId }}</span>
                    </div>

                    <div class="step">
                        <div class="heading">Linked to you</div>
                        <p class="note">{{ chipsNote }}</p>
                        <div class="badges">
                            <button
                                type="button"
                                *for="badge of chips track badge.badgeId"
                                class="badge {{ badge.cls }}"
                                title="{{ badge.title }}"
                                .disabled="busy"
                                @click="selectBadge(badge.badgeId)"
                            >
                                {{ badge.name }}
                                <small>{{ badge.detail }}</small>
                            </button>
                        </div>
                    </div>

                    <div class="step">
                        <div class="heading">Other merit badges on their record</div>
                        <p class="note" *if="theirText">{{ theirText }}</p>
                        <ul class="others" *if="otherBadges.length">
                            <li *for="badge of otherBadges">
                                {{ badge.name }}
                                <span class="detail">{{ badge.detail }}</span>
                            </li>
                        </ul>
                    </div>

                    <details class="link" .open="linkOpen" #ref="linkBox">
                        <summary>Link {{ scout.first }} to more of your badges</summary>
                        <p class="note" *if="linkNote">{{ linkNote }}</p>
                        <div class="picks" *if="linkPicks.length">
                            <label *for="pick of linkPicks track pick.badgeId">
                                <input
                                    type="checkbox"
                                    .checked="pick.checked"
                                    .disabled="busy"
                                    @change="togglePick(pick.badgeId)"
                                />
                                {{ pick.name }}
                                <span class="detail" *if="pick.note">{{ pick.note }}</span>
                            </label>
                        </div>
                        <button
                            type="button"
                            *if="linkPicks.length && !linkConfirm"
                            .disabled="!canLink"
                            @click="askLink()"
                        >
                            {{ linkLabel }}
                        </button>
                        <div class="confirm" *if="linkConfirm">
                            <span>{{ confirmText }}</span>
                            <button type="button" class="save" @click="link()">
                                Yes, link them
                            </button>
                            <button type="button" @click="cancelLink()">Back</button>
                        </div>
                        <p *if="linkProgress">{{ linkProgress }}</p>
                        <p class="outcome {{ linkOutcomeCls }}" *if="linkOutcome">
                            {{ linkOutcome }}
                        </p>
                    </details>

                    <div class="record" *if="preset">
                        <div class="record-title">{{ recordTitle }}</div>
                        <sbt-scout-progress
                            .claims="claims"
                            .preset="preset"
                            @saving="setSaving($event.detail)"
                        ></sbt-scout-progress>
                    </div>
                </div>
            </section>
        `,
    },
    class {
        claims: Claims | null = null;
        busy = false;
        canLink = false;
        canRetry = false;
        chips: BadgeChip[] = [];
        chipsNote = '';
        confirmText = '';
        hasScouts = false;
        hideFinished = false;
        linkConfirm = false;
        linkLabel = '';
        linkNote = '';
        linkOpen = false;
        linkOutcome = '';
        linkOutcomeCls = '';
        linkPicks: LinkPick[] = [];
        linkProgress = '';
        listing = false;
        loadingText = '';
        otherBadges: OtherBadge[] = [];
        preset: ProgressPreset | null = null;
        problem = '';
        recordTitle = '';
        rows: ScoutRow[] = [];
        scout: { memberId: string; name: string; first: string } | null = null;
        shownText = '';
        summary = '';
        theirText = '';
        // Refs
        list?: HTMLElement;
        linkBox?: HTMLDetailsElement;
        top?: HTMLElement;
        private badgeId = '';
        private entries: ScoutEntry[] = [];
        private filter = '';
        private linking = false;
        private memberId = '';
        private myBadges: CounselorBadge[] = [];
        private openId = '';
        private picks = new Set<string>();
        private profile: ApiResponse | null = null;
        private saving = false;
        private scoutToken = 0;
        private theirs: TheirBadge[] = [];
        private theirState: TheirState = 'loading';
        private theirWhy = '';
        private token = 0;

        private onLeave = (event: BeforeUnloadEvent) => {
            if (this.linking) {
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
                this.openId = '';
                this.badgeId = '';
                this.preset = null;
                this.scout = null;
                this.load();
            }
        }

        async load() {
            const token = ++this.token;

            this.problem = '';
            this.canRetry = false;
            this.listing = false;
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

            if (this.openId) {
                this.refreshScout();
            } else {
                this.listing = true;
            }
        }

        // ----- The list -----

        setFilter(text: string) {
            this.filter = text.trim().toLowerCase();
            this.renderList();
        }

        setHideFinished(hide: boolean) {
            this.hideFinished = hide;
            this.renderList();
        }

        openScout(memberId: string, badgeId: string) {
            if (this.busy) {
                return;
            }

            this.openId = memberId;
            this.badgeId = badgeId;
            this.listing = false;
            this.picks = new Set();
            this.linkConfirm = false;
            this.linkOutcome = '';
            this.linkOpen = !badgeId;

            if (this.linkBox) {
                this.linkBox.open = this.linkOpen;
            }

            this.refreshScout();
            this.loadTheirs();
            this.top?.scrollIntoView({ block: 'start' });
        }

        backToList() {
            const memberId = this.openId;

            if (this.busy) {
                return;
            }

            this.openId = '';
            this.badgeId = '';
            this.preset = null;
            this.scout = null;
            this.scoutToken += 1;
            this.listing = true;
            this.renderList();

            // Back to where they were in the list
            const row = this.list?.querySelector(`[data-member="${memberId}"]`);

            row?.scrollIntoView({ block: 'center' });
        }

        private setProfile(profile: ApiResponse) {
            this.profile = profile;
            this.entries = scoutsWithBadges(profile.body);
            this.myBadges = counselorBadges(profile.body, today()).filter(
                badge => badge.active
            );
            this.renderList();
        }

        private renderList() {
            const entries = this.entries;
            const all = entries.flatMap(entry => entry.badges);
            const open = all.filter(badge => !badge.finished).length;
            const shown = entries
                .filter(entry => !this.filter || entry.search.includes(this.filter))
                .map(entry => ({
                    entry,
                    badges: this.hideFinished
                        ? entry.badges.filter(badge => !badge.finished)
                        : entry.badges,
                }))
                .filter(item => !this.hideFinished || item.badges.length);

            this.hasScouts = entries.length > 0;
            this.summary = entries.length
                ? `${plural(entries.length, 'Scout')} linked to you, for ${plural(all.length, 'badge')} in all (${open} in progress). Click a badge to see its requirements, or a name to link that Scout to more of your badges.`
                : 'No Scouts are linked to you yet. Link a class with Merit Badge Class, or link Scouts in Scoutbook.';
            this.shownText =
                shown.length < entries.length
                    ? `Showing ${shown.length} of ${plural(entries.length, 'Scout')}`
                    : '';
            this.rows = shown.map(({ entry, badges }) => ({
                memberId: entry.memberId,
                name: entry.name,
                badges: badges.map(badge => chip(badge, false)),
            }));
        }

        // ----- One Scout -----

        selectBadge(badgeId: string) {
            if (this.busy || badgeId === this.badgeId) {
                return;
            }

            this.badgeId = badgeId;
            this.refreshScout();
        }

        setSaving(saving: boolean) {
            this.saving = !!saving;
            this.setBusy();
        }

        private entry(): ScoutEntry | undefined {
            return this.entries.find(entry => entry.memberId === this.openId);
        }

        /** Shows the open Scout from the latest profile. */
        private refreshScout() {
            const entry = this.entry();

            if (!entry) {
                this.scout = null;
                this.preset = null;
                this.problem = "That Scout isn't linked to you any more.";
                this.openId = '';
                this.listing = true;

                return;
            }

            this.problem = '';
            this.scout = {
                memberId: entry.memberId,
                name: entry.name,
                first: entry.firstName || entry.lastName,
            };

            const badge = entry.badges.find(item => item.badgeId === this.badgeId);

            if (!badge) {
                this.badgeId = '';
            }

            this.chips = entry.badges.map(item => chip(item, item.badgeId === this.badgeId));
            this.chipsNote = entry.badges.length
                ? badge
                    ? `Showing the ${badge.name} requirements below. Click another badge to switch.`
                    : 'Click a badge to see its requirements.'
                : 'No badges are linked to you for this Scout yet.';

            // A new preset only for another badge or Scout, so the open
            // record isn't read again after linking
            if (!badge) {
                this.preset = null;
            } else if (
                this.preset?.memberId !== entry.memberId ||
                this.preset?.choice.badgeId !== badge.badgeId
            ) {
                this.preset = {
                    memberId: entry.memberId,
                    choice: {
                        memberId: this.memberId,
                        registrationKey: '',
                        badgeId: badge.badgeId,
                        badgeName: badge.name,
                        profile: this.profile,
                        catalog: () => api.meritBadgeCatalog(),
                    },
                };
            }

            this.recordTitle = badge ? `${badge.name}: ${entry.name}` : '';
            this.renderTheirs();
            this.renderLink();
        }

        /** Reads every badge on the Scout's own record, with any counselor. */
        private async loadTheirs() {
            const token = ++this.scoutToken;
            const entry = this.entry();

            this.theirs = [];
            this.theirState = 'loading';
            this.renderTheirs();
            this.renderLink();

            if (!entry) {
                return;
            }

            const response = await api.youthBadges(entry.userId);

            if (token !== this.scoutToken) {
                return;
            }

            if (response.ok) {
                this.theirs = theirBadges(response.body);
                this.theirState = 'loaded';
            } else {
                this.theirState = 'failed';
                this.theirWhy = why(response);
            }

            this.renderTheirs();
            this.renderLink();
        }

        private renderTheirs() {
            const entry = this.entry();
            const linked = new Set(entry?.badges.map(badge => badge.badgeId));
            const myUserId = String(this.claims?.uid ?? '');

            this.otherBadges = [];

            if (this.theirState === 'loading') {
                this.theirText = 'Reading their record…';

                return;
            }

            if (this.theirState === 'failed') {
                this.theirText = `Couldn't read the other merit badges on their record (${this.theirWhy}), so only the badges linked to you show.`;

                return;
            }

            this.otherBadges = this.theirs
                .filter(badge => !linked.has(badge.badgeId))
                .map(badge => {
                    let counselor = '';

                    if (!badge.finished) {
                        counselor = !badge.counselorUserId
                            ? 'no counselor yet'
                            : badge.counselorUserId === myUserId
                              ? 'you'
                              : 'another counselor';
                    }

                    return {
                        name: badge.name,
                        detail: [
                            badge.status || 'Not started',
                            badge.version && `${badge.version} requirements`,
                            counselor,
                        ]
                            .filter(Boolean)
                            .join(', '),
                    };
                });
            this.theirText = this.otherBadges.length ? '' : 'None.';
        }

        // ----- Linking to more badges -----

        togglePick(badgeId: string) {
            if (this.busy) {
                return;
            }

            if (this.picks.has(badgeId)) {
                this.picks.delete(badgeId);
            } else {
                this.picks.add(badgeId);
            }

            this.linkConfirm = false;
            this.renderLink();
        }

        askLink() {
            if (this.canLink) {
                this.linkConfirm = true;
                this.linkOutcome = '';
            }
        }

        cancelLink() {
            this.linkConfirm = false;
        }

        /** Links the Scout to each ticked badge, one request per badge. */
        async link() {
            const entry = this.entry();
            const picked = this.linkPicks.filter(pick => this.picks.has(pick.badgeId));

            if (!entry || !picked.length || this.busy) {
                return;
            }

            const linked: string[] = [];
            const refused: string[] = [];
            let stopReason = '';

            this.linking = true;
            this.linkConfirm = false;
            this.linkOutcome = '';
            this.setBusy();

            for (const [index, pick] of picked.entries()) {
                if (index) {
                    await pause(PAUSE_MS);
                }

                this.linkProgress = `Linking ${pick.name} (${index + 1} of ${picked.length})…`;
                const response = await api.assignToYouth(
                    linkBody(this.memberId, pick.badgeId, [
                        { memberId: entry.memberId, lastName: entry.lastName },
                    ])
                );
                const outcome = linkOutcomes(response.body, [entry.memberId]).get(
                    entry.memberId
                );

                if (outcome ? outcome.processed : response.ok) {
                    linked.push(pick.name);
                    this.picks.delete(pick.badgeId);
                    continue;
                }

                // No answer, signed out or a server error: it may or may not
                // have happened, so stop rather than carry on
                if (
                    !outcome &&
                    (!response.status || response.status === 401 || response.status >= 500)
                ) {
                    stopReason = `Scoutbook didn't answer about ${pick.name} (${why(response)}), so it may or may not be linked. Stopped there.`;
                    break;
                }

                refused.push(`${pick.name} (${outcome?.message || why(response)})`);
            }

            this.linkProgress = 'Reading your linked Scouts again…';
            const profile = await api.counselorProfile(this.memberId);

            this.linking = false;
            this.linkProgress = '';

            if (profile.ok) {
                this.setProfile(profile);
            }

            const after = new Set(this.entry()?.badges.map(badge => badge.name));
            const missing = profile.ok ? linked.filter(name => !after.has(name)) : [];
            const parts: string[] = [];

            if (linked.length) {
                parts.push(`Linked ${entry.firstName || entry.lastName} to you for ${listNames(linked)}.`);
            }

            if (refused.length) {
                parts.push(`Scoutbook refused ${listNames(refused)}.`);
            }

            if (stopReason) {
                parts.push(stopReason);
            }

            if (!profile.ok) {
                parts.push(
                    `Couldn't read your linked Scouts again (${why(profile)}), so this page may be out of date.`
                );
            } else if (missing.length) {
                parts.push(
                    `Scoutbook said yes, but ${listNames(missing)} ${missing.length === 1 ? "doesn't" : "don't"} show as linked yet.`
                );
            }

            this.linkOutcome = parts.join(' ');
            this.linkOutcomeCls =
                refused.length || stopReason || !profile.ok || missing.length ? 'bad' : '';
            this.setBusy();
            this.refreshScout();
            this.loadTheirs();
        }

        private renderLink() {
            const entry = this.entry();

            if (!entry) {
                this.linkPicks = [];

                return;
            }

            const options = linkOptions(
                this.myBadges,
                entry,
                this.theirState === 'loaded' ? this.theirs : null,
                String(this.claims?.uid ?? '')
            );
            const choiceIds = new Set(options.choices.map(choice => choice.badgeId));

            for (const id of [...this.picks]) {
                if (!choiceIds.has(id)) {
                    this.picks.delete(id);
                }
            }

            const notes: string[] = [];

            if (this.theirState === 'loading') {
                notes.push('Checking their record for badges they already have…');
            } else if (this.theirState === 'failed') {
                notes.push(
                    "Their record couldn't be read, so this list may include badges they've already earned or that have another counselor. Scoutbook refuses a badge that already has a counselor."
                );
            }

            if (options.finished.length) {
                notes.push(`Not listed, as they've already earned it: ${listNames(options.finished)}.`);
            }

            if (options.otherCounselor.length) {
                notes.push(
                    `Not listed, as another counselor has it: ${listNames(options.otherCounselor)}.`
                );
            }

            if (!options.choices.length && this.theirState !== 'loading') {
                notes.push(
                    this.myBadges.length
                        ? 'There are no other active badges you counsel to link them to.'
                        : 'Your counselor profile lists no active merit badges.'
                );
            }

            const names = options.choices
                .filter(choice => this.picks.has(choice.badgeId))
                .map(choice => choice.name);
            const who = entry.firstName || entry.lastName;

            this.linkNote = notes.join(' ');
            this.linkPicks = options.choices.map(choice => ({
                ...choice,
                checked: this.picks.has(choice.badgeId),
            }));
            this.linkLabel = names.length
                ? `Link ${who} to you for ${names.length === 1 ? names[0] : plural(names.length, 'badge')}…`
                : 'Tick the badges to link';
            this.confirmText = `Link ${[entry.firstName, entry.lastName].filter(Boolean).join(' ')} to you for ${listNames(names)} in Scoutbook?`;
            this.canLink = names.length > 0 && this.theirState !== 'loading' && !this.busy;

            if (!names.length) {
                this.linkConfirm = false;
            }
        }

        private setBusy() {
            this.busy = this.linking || this.saving;
            this.renderLink();
        }
    }
);
