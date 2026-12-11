/**
 * The first two steps every counselor tool shares: the counselor
 * registration and the merit badge. Emits "badge" with a BadgeChoice when a
 * badge is chosen, and with null when the choice goes away (a different
 * counselor signed in, or the registration was cleared).
 */
import { component, css, emit, html } from 'fudgel';
import type { ApiResponse, Claims } from './bridge-client';
import { api } from './scoutbook-api';
import { holdPicker, openPicker } from './select-picker';
import { plural, why } from './text';
import {
    badgeImages,
    counselorBadges,
    counselorRegistrations,
    today,
    type CounselorBadge,
    type Registration,
} from './merit-badge-signoff/setup-data';

export interface BadgeChoice {
    memberId: string;
    registrationKey: string;
    badgeId: string;
    badgeName: string;
    /**
     * The counselor profile read when the counselor loaded. Its `youths` list
     * is every Scout linked to the counselor, by badge, in every status.
     */
    profile: ApiResponse | null;
    /** The merit badge catalog. Asks Scoutbook again if the first try failed. */
    catalog: () => Promise<ApiResponse>;
}

interface BadgeTile {
    id: string;
    name: string;
    image: string;
    cls: string;
}

component(
    'sbt-badge-picker',
    {
        prop: ['claims'],
        style: css`
            .step {
                margin: 1em 0;
            }

            .step label,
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

            .tiles {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(8em, 1fr));
                gap: 0.5em;
                margin-top: 0.3em;
            }

            .tile {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 0.3em;
                margin: 0;
                padding: 0.5em 0.3em;
                border: 2px solid var(--palette-very-light);
                border-radius: 0.5em;
                background: var(--palette-white);
                color: var(--palette-black);
                font: inherit;
                line-height: 1.2;
                text-align: center;
            }

            button.tile {
                cursor: pointer;
            }

            button.tile:hover,
            button.tile:focus-visible {
                border-color: var(--palette-light);
                background: var(--tile-hover-background);
            }

            .tile.selected {
                border: var(--tile-border);
                background: var(--palette-very-light);
            }

            .tile img,
            .no-logo {
                width: 5em;
                height: 5em;
                object-fit: contain;
            }

            .no-logo {
                border-radius: 50%;
                background: var(--palette-very-light);
            }

            .chosen {
                display: flex;
                align-items: center;
                gap: 1em;
                margin-top: 0.3em;
            }

            .chosen .tile {
                width: 9em;
            }

            .problem {
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .note {
                font-style: italic;
            }
        `,
        template: html`
            <div>
                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *for="problem of problems">{{ problem }}</p>

                <div class="step" *if="loaded">
                    <label>1. Your counselor registration</label>
                    <select
                        *if="registrations.length > 1"
                        #ref="registrationSelect"
                        @mousedown="holdPicker($event)"
                        @click="openPicker($event)"
                        @change="pickRegistration($event.target.value)"
                    >
                        <option value="">Choose a registration…</option>
                        <option *for="reg of registrations" value="{{ reg.key }}">
                            {{ reg.label }}
                        </option>
                    </select>
                    <p *if="registrationText">{{ registrationText }}</p>
                </div>

                <div class="step" *if="showBadges">
                    <div class="heading">2. Merit badge</div>
                    <div class="tiles" *if="choosingBadge">
                        <button
                            type="button"
                            *for="tile of badgeTiles"
                            class="tile {{ tile.cls }}"
                            @click="pickBadge(tile.id)"
                        >
                            <img *if="tile.image" .src="tile.image" alt="" />
                            <span *if="!tile.image" class="no-logo"></span>
                            <span>{{ tile.name }}</span>
                        </button>
                    </div>
                    <div class="chosen" *if="chosenTile">
                        <div class="tile selected">
                            <img *if="chosenTile.image" .src="chosenTile.image" alt="" />
                            <span *if="!chosenTile.image" class="no-logo"></span>
                            <span>{{ chosenTile.name }}</span>
                        </div>
                        <button
                            type="button"
                            *if="badgeTiles.length > 1"
                            @click="changeBadge()"
                        >
                            Choose a different badge
                        </button>
                    </div>
                    <p class="note" *if="badgeNote">{{ badgeNote }}</p>
                </div>
            </div>
        `,
    },
    class {
        claims: Claims | null = null;
        badgeNote = '';
        badgeTiles: BadgeTile[] = [];
        choosingBadge = true;
        chosenTile: BadgeTile | null = null;
        loaded = false;
        loadingText = '';
        problems: string[] = [];
        registrationText = '';
        registrations: Registration[] = [];
        showBadges = false;
        registrationSelect?: HTMLSelectElement;
        private announced = '';
        private badgeId = '';
        private badges: CounselorBadge[] = [];
        private catalog: Promise<ApiResponse> | null = null;
        private profile: ApiResponse | null = null;
        private images = new Map<string, string>();
        private memberId = '';
        private registrationKey = '';
        private token = 0;
        private announceToken = 0;

        onInit() {
            this.claimsChanged();
        }

        onChange(propName: string) {
            if (propName === 'claims') {
                this.claimsChanged();
            }
        }

        holdPicker(event: MouseEvent) {
            holdPicker(event);
        }

        openPicker(event: MouseEvent) {
            openPicker(event);
        }

        pickRegistration(key: string) {
            this.registrationKey = key;
            this.showBadges = !!key;
            this.syncSelect();

            if (key && this.badges.length === 1 && !this.badgeId) {
                this.pickBadge(this.badges[0].id);
            } else {
                this.announce();
            }
        }

        /** Shows the badge tiles again; the current badge stays chosen. */
        changeBadge() {
            this.choosingBadge = true;
            this.chosenTile = null;
        }

        pickBadge(id: string) {
            this.badgeId = id;
            this.showChosenBadge();
            this.announce();
        }

        private claimsChanged() {
            const memberId = this.claims?.mid ? String(this.claims.mid) : '';

            if (memberId && memberId !== this.memberId) {
                this.memberId = memberId;
                this.load();
            }
        }

        private async load() {
            const token = ++this.token;
            const personGuid = this.claims?.pgu;

            this.reset();
            this.announce();
            this.loadingText =
                'Reading your counselor registrations and badges from Scoutbook…';
            // The catalog has each badge's logo and requirement versions
            const [roles, profile] = await Promise.all([
                personGuid ? api.roleTypes(personGuid) : Promise.resolve(null),
                api.counselorProfile(this.memberId),
                this.loadCatalog(),
            ]);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';
            this.profile = profile;
            this.setRegistrations(roles);
            this.setBadges(profile);
            this.loaded = true;
            this.syncSelect();

            if (this.showBadges && this.badges.length === 1) {
                this.pickBadge(this.badges[0].id);
            }
        }

        private setRegistrations(roles: ApiResponse | null) {
            if (!roles?.ok) {
                this.problems = [
                    ...this.problems,
                    `Couldn't read your registrations (${why(roles)}). You can still choose a badge.`,
                ];
                this.showBadges = true;

                return;
            }

            this.registrations = counselorRegistrations(roles.body, today());

            if (this.registrations.length === 1) {
                this.registrationKey = this.registrations[0].key;
                this.registrationText = this.registrations[0].label;
                this.showBadges = true;
            } else if (!this.registrations.length) {
                this.registrationText =
                    "Scoutbook didn't list a Merit Badge Counselor registration for you, so the badges below come straight from your counselor profile. If that seems wrong, copy the response shapes at the bottom of the page and send them in.";
                this.showBadges = true;
            }
        }

        private setBadges(profile: ApiResponse) {
            if (!profile.ok) {
                this.problems = [
                    ...this.problems,
                    `Couldn't read your counselor profile (${why(profile)}).`,
                ];

                return;
            }

            const all = counselorBadges(profile.body, today());
            const hidden = all.length - all.filter(badge => badge.active).length;

            this.badges = all.filter(badge => badge.active);
            this.showChosenBadge();

            if (!this.badges.length) {
                this.badgeNote = 'Your counselor profile lists no active merit badges.';
            }

            if (hidden) {
                this.badgeNote += ` ${plural(hidden, 'expired badge')} not shown.`;
            }

            this.badgeNote = this.badgeNote.trim();
        }

        /**
         * Tells the tool about the current choice, once per change. The
         * profile is asked for again first: it's normally kept from the first
         * read, but a tool that linked Scouts made it be read again, and the
         * new Scouts must show when coming back to a badge.
         */
        private async announce() {
            const badge = this.badges.find(item => item.id === this.badgeId);
            const ready = this.showBadges && !!badge;
            const key = ready ? `${this.registrationKey}|${this.badgeId}` : '';

            if (key === this.announced) {
                return;
            }

            const token = ++this.announceToken;

            this.announced = key;

            if (!ready) {
                emit(this, 'badge', null);

                return;
            }

            if (this.profile?.ok) {
                const profile = await api.counselorProfile(this.memberId);

                if (token !== this.announceToken) {
                    return;
                }

                if (profile.ok) {
                    this.profile = profile;
                }
            }

            const choice: BadgeChoice = {
                memberId: this.memberId,
                registrationKey: this.registrationKey,
                badgeId: badge!.id,
                badgeName: badge!.name,
                profile: this.profile,
                catalog: () => this.loadCatalog(),
            };

            emit(this, 'badge', choice);
        }

        private loadCatalog(): Promise<ApiResponse> {
            if (!this.catalog) {
                this.catalog = api.meritBadgeCatalog().then(response => {
                    if (response.ok) {
                        this.images = badgeImages(response.body);
                        this.showChosenBadge();
                    } else {
                        // The next call tries again
                        this.catalog = null;
                    }

                    return response;
                });
            }

            return this.catalog;
        }

        /**
         * Rebuilds the tiles. Once a badge is chosen, the tiles close and
         * only the chosen badge shows.
         */
        private showChosenBadge() {
            this.badgeTiles = this.badges.map(badge => ({
                id: badge.id,
                name: badge.name,
                image: this.images.get(badge.id) || '',
                cls: badge.id === this.badgeId ? 'selected' : '',
            }));
            this.choosingBadge = !this.badgeId;
            this.chosenTile = this.badgeId
                ? this.badgeTiles.find(tile => tile.id === this.badgeId) || null
                : null;
        }

        private reset() {
            this.badgeId = '';
            this.badgeNote = '';
            this.badges = [];
            this.badgeTiles = [];
            this.choosingBadge = true;
            this.chosenTile = null;
            this.profile = null;
            this.loaded = false;
            this.problems = [];
            this.registrationKey = '';
            this.registrationText = '';
            this.registrations = [];
            this.showBadges = false;
        }

        /** Options re-render, so set the drop-down's value after a change. */
        private syncSelect() {
            if (this.registrationSelect) {
                this.registrationSelect.value = this.registrationKey;
            }
        }
    }
);
