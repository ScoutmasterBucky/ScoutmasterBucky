import { component, css, html } from 'fudgel';
import type { ApiResponse, Claims } from '../bridge-client';
import { api } from '../scoutbook-api';
import {
    badgeVersions,
    counselorBadges,
    counselorRegistrations,
    defaultVersion,
    linkedSummary,
    today,
    type BadgeVersion,
    type CounselorBadge,
    type Registration,
} from './setup-data';
import {
    buildRequirementTree,
    flattenRequirements,
    leafRequirements,
} from './requirement-tree';

interface ColumnGroup {
    title: string;
    labels: string[];
}

interface RequirementRow {
    label: string;
    text: string;
    indent: number;
    cls: string;
}

/** "status 403", or the bridge's error, for messages. */
function why(response: ApiResponse | null): string {
    if (!response) {
        return 'your sign-in has no person ID';
    }

    return response.status
        ? `status ${response.status}`
        : response.error || 'no answer';
}

const plural = (count: number, one: string, many = one + 's') =>
    `${count} ${count === 1 ? one : many}`;

component(
    'mbs-signoff',
    {
        prop: ['claims'],
        style: css`
            .step {
                margin: 1em 0;
            }

            .step label {
                font-weight: bold;
            }

            select {
                display: block;
                margin-top: 0.3em;
                max-width: 100%;
                font-size: 1em;
            }

            .problem {
                padding: 0.5em 0.8em;
                border-left: 4px solid var(--palette-severe);
                background: var(--palette-soft-background);
            }

            .note {
                font-style: italic;
            }

            .group {
                display: inline-block;
                margin: 0 1em 0.5em 0;
            }

            .chip {
                display: inline-block;
                margin: 0.1em;
                padding: 0.05em 0.45em;
                border: 1px solid var(--tile-border);
                border-radius: 0.6em;
                font-size: 0.9em;
            }

            .req {
                margin: 0.25em 0;
            }

            .req.note {
                font-style: italic;
            }
        `,
        template: html`
            <section>
                <h2>Merit Badge Sign-Off</h2>
                <p *if="loadingText">{{ loadingText }}</p>
                <p class="problem" *for="problem of problems">{{ problem }}</p>

                <div class="step" *if="loaded">
                    <label>1. Your counselor registration</label>
                    <select
                        *if="registrations.length > 1"
                        #ref="registrationSelect"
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
                    <label>2. Merit badge</label>
                    <select
                        *if="badges.length"
                        #ref="badgeSelect"
                        @change="pickBadge($event.target.value)"
                    >
                        <option value="">Choose a merit badge…</option>
                        <option *for="badge of badges" value="{{ badge.id }}">
                            {{ badge.name }}
                        </option>
                    </select>
                    <p class="note" *if="badgeNote">{{ badgeNote }}</p>
                </div>

                <div class="step" *if="versions.length">
                    <label>3. Requirements version</label>
                    <select
                        #ref="versionSelect"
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

                <div class="step" *if="leafCount">
                    <p>{{ linkedText }}</p>
                    <p>
                        <strong>{{ leafCountText }}</strong> will be the columns
                        of the sign-off grid:
                    </p>
                    <div>
                        <span class="group" *for="group of columnGroups">
                            <span *if="group.title">{{ group.title }}:</span>
                            <span class="chip" *for="label of group.labels">{{
                                label
                            }}</span>
                        </span>
                    </div>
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
                    <p class="note">
                        Coming next: adding Scouts, linking them to you, and
                        the sign-off grid.
                    </p>
                </div>
            </section>
        `,
    },
    class {
        claims: Claims | null = null;
        badgeNote = '';
        badges: CounselorBadge[] = [];
        columnGroups: ColumnGroup[] = [];
        leafCount = 0;
        leafCountText = '';
        linkedText = '';
        loaded = false;
        loadingText = '';
        problems: string[] = [];
        registrationText = '';
        registrations: Registration[] = [];
        requirementRows: RequirementRow[] = [];
        showBadges = false;
        versions: BadgeVersion[] = [];
        registrationSelect?: HTMLSelectElement;
        badgeSelect?: HTMLSelectElement;
        versionSelect?: HTMLSelectElement;
        private badgeId = '';
        private catalog: Promise<ApiResponse> | null = null;
        private dashboard: ApiResponse | null = null;
        private memberId = '';
        private registrationKey = '';
        private token = 0;
        private versionId = '';

        onInit() {
            this.claimsChanged();
        }

        onChange(propName: string) {
            if (propName === 'claims') {
                this.claimsChanged();
            }
        }

        pickRegistration(key: string) {
            this.registrationKey = key;
            this.showBadges = !!key;
            this.syncSelects();

            if (key && this.badges.length === 1 && !this.badgeId) {
                this.pickBadge(this.badges[0].id);
            }
        }

        async pickBadge(id: string) {
            const token = ++this.token;

            this.badgeId = id;
            this.versions = [];
            this.clearRequirements();
            this.syncSelects();

            if (!id) {
                return;
            }

            this.loadingText = 'Loading the requirement versions…';
            const catalog = await this.loadCatalog();

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';

            if (!catalog.ok) {
                this.addProblem(
                    `Couldn't load the merit badge list (${why(catalog)}). Choose the badge again to retry.`
                );

                return;
            }

            this.versions = badgeVersions(catalog.body, id, today());

            if (!this.versions.length) {
                this.addProblem(
                    "Scoutbook lists no requirement versions for this badge."
                );

                return;
            }

            await this.pickVersion(defaultVersion(this.versions));
        }

        async pickVersion(versionId: string) {
            const token = ++this.token;

            this.versionId = versionId;
            this.clearRequirements();
            this.syncSelects();
            this.loadingText = 'Loading the requirements…';
            const response = await api.requirements(this.badgeId, versionId);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';
            const rows = response.body?.requirements;

            if (!response.ok || !Array.isArray(rows) || !rows.length) {
                this.addProblem(
                    `Couldn't load the requirements (${why(response)}). Choose the version again to retry.`
                );

                return;
            }

            const tree = buildRequirementTree(rows);
            const leaves = leafRequirements(tree);
            const groups: ColumnGroup[] = [];

            for (const leaf of leaves) {
                const last = groups[groups.length - 1];

                if (last && last.title === leaf.group) {
                    last.labels.push(leaf.label);
                } else {
                    groups.push({ title: leaf.group, labels: [leaf.label] });
                }
            }

            this.columnGroups = groups;
            this.requirementRows = flattenRequirements(tree).map(
                ({ node, depth }) => ({
                    label: node.label,
                    text: node.text,
                    indent: depth * 1.5,
                    cls: node.note ? 'note' : '',
                })
            );
            this.linkedText = this.describeLinked();
            this.leafCountText = plural(leaves.length, 'requirement');
            this.leafCount = leaves.length;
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
            this.loadingText =
                'Reading your counselor registrations and badges from Scoutbook…';
            const [roles, profile, dashboard] = await Promise.all([
                personGuid ? api.roleTypes(personGuid) : Promise.resolve(null),
                api.counselorProfile(this.memberId),
                api.counselorDashboard(this.memberId),
            ]);

            if (token !== this.token) {
                return;
            }

            this.loadingText = '';
            this.dashboard = dashboard;
            this.setRegistrations(roles);
            this.setBadges(profile);
            this.loaded = true;
            this.syncSelects();

            if (this.showBadges && this.badges.length === 1) {
                await this.pickBadge(this.badges[0].id);
            }
        }

        private setRegistrations(roles: ApiResponse | null) {
            if (!roles?.ok) {
                this.addProblem(
                    `Couldn't read your registrations (${why(roles)}). You can still choose a badge.`
                );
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
                this.addProblem(
                    `Couldn't read your counselor profile (${why(profile)}).`
                );

                return;
            }

            const all = counselorBadges(profile.body, today());
            const hidden = all.length - all.filter(badge => badge.active).length;

            this.badges = all.filter(badge => badge.active);

            if (!this.badges.length) {
                this.badgeNote = 'Your counselor profile lists no active merit badges.';
            }

            if (hidden) {
                this.badgeNote += ` ${plural(hidden, 'expired badge')} not shown.`;
            }

            this.badgeNote = this.badgeNote.trim();
        }

        private describeLinked(): string {
            const dashboard = this.dashboard;

            if (!dashboard?.ok) {
                return `Couldn't read the Scouts already linked to you (${why(dashboard)}).`;
            }

            const summary = linkedSummary(dashboard.body, this.badgeId);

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

            return `${plural(summary.total, 'Scout is', 'Scouts are')} already linked to you for this badge: ${parts.join(', ')}.`;
        }

        private loadCatalog(): Promise<ApiResponse> {
            if (!this.catalog) {
                this.catalog = api.meritBadgeCatalog().then(response => {
                    if (!response.ok) {
                        this.catalog = null;
                    }

                    return response;
                });
            }

            return this.catalog;
        }

        private addProblem(problem: string) {
            this.problems = [...this.problems, problem];
        }

        private clearRequirements() {
            this.leafCount = 0;
            this.columnGroups = [];
            this.requirementRows = [];
            this.linkedText = '';
            this.problems = [];
        }

        private reset() {
            this.badgeId = '';
            this.badgeNote = '';
            this.badges = [];
            this.dashboard = null;
            this.loaded = false;
            this.registrationKey = '';
            this.registrationText = '';
            this.registrations = [];
            this.showBadges = false;
            this.versionId = '';
            this.versions = [];
            this.clearRequirements();
        }

        /** Options re-render, so set each drop-down's value after a change. */
        private syncSelects() {
            const pairs: [HTMLSelectElement | undefined, string][] = [
                [this.registrationSelect, this.registrationKey],
                [this.badgeSelect, this.badgeId],
                [this.versionSelect, this.versionId],
            ];

            for (const [select, value] of pairs) {
                if (select) {
                    select.value = value;
                }
            }
        }
    }
);
