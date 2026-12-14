/**
 * Scoutbook calls used by Scoutbook Tools. Every call goes through a
 * Transport (the bookmarklet bridge, or a fake one for demos). Paths and
 * shapes are documented in docs/api.scouting.org.
 */
import {
    BridgeClient,
    type ApiResponse,
    type Method,
    type Transport,
} from './bridge-client';
import { shapeOf } from './shape';

/**
 * One call as shown in the "Response shapes" panel. Only the path template
 * is kept, such as `/persons/{personGuid}/roleTypes`, so no IDs are shown.
 */
export interface CallRecord {
    method: Method;
    template: string;
    status: number;
    error: string;
    shape: string;
}

type Params = Record<string, number | string>;

/**
 * Cached answers that a write may change: linking Scouts or moving their
 * version changes who's linked and on which version.
 */
const CHANGED_BY_WRITES = new Set([
    '/advancements/v2/meritBadges/counselors/{memberId}/profile',
    '/advancements/v2/meritBadges/counselors/{memberId}/dashboard',
]);

export class ScoutbookApi {
    /** The latest call for each method and path template. */
    calls = new Map<string, CallRecord>();
    private listeners = new Set<() => void>();
    /**
     * Answers shared by every tool on the page, by path, so switching tools
     * doesn't ask Scoutbook again. Only successful answers are kept.
     */
    private cache = new Map<string, { template: string; response: Promise<ApiResponse> }>();

    constructor(private transport: Transport) {}

    /** Sends later calls through another transport, such as the demo. */
    useTransport(transport: Transport) {
        this.transport = transport;
        this.cache.clear();
    }

    /** Forgets every cached answer. */
    clearCache() {
        this.cache.clear();
    }

    /** Forgets cached answers a write may have changed. */
    private forgetChanged() {
        for (const [path, entry] of this.cache) {
            if (CHANGED_BY_WRITES.has(entry.template)) {
                this.cache.delete(path);
            }
        }
    }

    /** Calls listener after every call; returns a function to stop. */
    onCall(listener: () => void): () => void {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    }

    /** The signed-in person's profile; holds `profile.firstName`/`lastName`. */
    personProfile(userId: number | string): Promise<ApiResponse<any>> {
        return this.cached('/persons/v2/{userId}/personprofile', { userId });
    }

    /** The person's roles in each organization (their registrations). */
    roleTypes(personGuid: string): Promise<ApiResponse<any>> {
        return this.cached(
            '/persons/{personGuid}/roleTypes?includeParentRoles=true&includeScoutbookRoles=true',
            { personGuid }
        );
    }

    /**
     * The badges a counselor counsels, and every Scout linked to them. Kept
     * until a write, which may change who's linked.
     */
    counselorProfile(memberId: number | string): Promise<ApiResponse<any>> {
        return this.cached(
            '/advancements/v2/meritBadges/counselors/{memberId}/profile',
            { memberId }
        );
    }

    /** The Scouts linked to a counselor, with each badge's version and status. */
    counselorDashboard(memberId: number | string): Promise<ApiResponse<any>> {
        return this.cached(
            '/advancements/v2/meritBadges/counselors/{memberId}/dashboard',
            { memberId }
        );
    }

    /** Every merit badge with its requirement versions. Public. */
    meritBadgeCatalog(): Promise<ApiResponse<any>> {
        return this.cached('/advancements/v2/meritBadges?status=all');
    }

    /** One version of a badge's requirements, as flat rows. Public. */
    requirements(
        badgeId: number | string,
        versionId: number | string
    ): Promise<ApiResponse<any>> {
        return this.cached(
            '/advancements/meritBadges/{badgeId}/requirements?versionId={versionId}',
            { badgeId, versionId }
        );
    }

    /**
     * Every merit badge on a Scout's record, with any counselor. A counselor
     * can read it for a Scout linked to them.
     */
    youthBadges(userId: number | string): Promise<ApiResponse<any>> {
        return this.call('GET', '/advancements/v2/youth/{userId}/meritBadges', { userId });
    }

    /**
     * One Scout's record for one badge: the badge's status and approvals,
     * plus each requirement's completion and approvals.
     */
    youthBadgeRequirements(
        userId: number | string,
        badgeId: number | string
    ): Promise<ApiResponse<any>> {
        return this.call(
            'GET',
            '/advancements/v2/youth/{userId}/meritBadges/{badgeId}/requirements',
            { userId, badgeId }
        );
    }

    /**
     * Records requirement work on one merit badge: the counselor Bulk Entry
     * write, a list of `{userId, versionId, requirements}`. Scoutbook answers
     * with a `status` for each requirement, which may say "Fail" even on 200.
     * Merit Badge Class sends one Scout and at most 10 requirements per call.
     */
    saveBadgeRequirements(
        badgeId: number | string,
        body: unknown
    ): Promise<ApiResponse<any>> {
        return this.call(
            'POST',
            '/advancements/v2/youth/meritBadges/{badgeId}/requirements',
            { badgeId },
            body
        );
    }

    /**
     * Moves one Scout's badge to another requirements version. Scoutbook
     * carries progress over when moving ahead one version; skipping a
     * version or going back loses it.
     */
    changeBadgeVersion(
        userId: number | string,
        badgeId: number | string,
        versionId: number | string
    ): Promise<ApiResponse<any>> {
        return this.call(
            'PUT',
            '/advancements/v2/{userId}/meritBadges/{badgeId}/version',
            { userId, badgeId },
            { versionId: Number(versionId) }
        );
    }

    /**
     * Links Scouts to a counselor for badges, by member ID and last name.
     * Scoutbook answers with `{youthMemberId, processed, message}` for each
     * Scout; a status of 207 means some were refused.
     */
    assignToYouth(body: unknown): Promise<ApiResponse<any>> {
        return this.call(
            'POST',
            '/advancements/v2/meritBadges/counselors/assignToYouth',
            {},
            body
        );
    }

    /**
     * Unlinks a counselor from some badges of some Scouts:
     * `{counselorMemberId, youths: [{youthMemberId, meritBadges: [ids]}]}`.
     */
    removeYouthBadges(body: unknown): Promise<ApiResponse<any>> {
        return this.call(
            'POST',
            '/advancements/v2/meritBadges/counselors/youths/removeMeritBadges',
            {},
            body
        );
    }

    /**
     * Takes Scouts off a counselor's list entirely:
     * `[{counselorMemberId, youths: [{youthMemberId}]}]`. Scoutbook's own
     * page does this after removing a Scout's last badge.
     */
    removeFromYouth(body: unknown): Promise<ApiResponse<any>> {
        return this.call(
            'POST',
            '/advancements/v2/meritBadges/counselors/removeFromYouth',
            {},
            body
        );
    }

    /** A GET answered from the cache when an earlier one succeeded. */
    private cached(template: string, params: Params = {}): Promise<ApiResponse> {
        const path = fill(template, params);
        const hit = this.cache.get(path);

        if (hit) {
            return hit.response;
        }

        const response = this.call('GET', template, params).then(answer => {
            if (!answer.ok && this.cache.get(path)?.response === response) {
                this.cache.delete(path);
            }

            return answer;
        });

        this.cache.set(path, { template, response });

        return response;
    }

    private async call(
        method: Method,
        template: string,
        params: Params = {},
        body?: unknown
    ): Promise<ApiResponse> {
        const path = fill(template, params);

        if (method !== 'GET') {
            this.forgetChanged();
        }

        const response = await this.transport.request(method, path, body);

        if (method !== 'GET') {
            // Again, in case a read started while the write was on its way
            this.forgetChanged();
        }

        this.calls.set(`${method} ${template}`, {
            method,
            template,
            status: response.status,
            error: response.error || '',
            shape: shapeOf(response.body),
        });

        for (const listener of this.listeners) {
            listener();
        }

        return response;
    }
}

function fill(template: string, params: Params): string {
    return template.replace(/\{(\w+)\}/g, (_, name) =>
        encodeURIComponent(String(params[name]))
    );
}

/** One bridge and API for the whole page. */
export const bridge = new BridgeClient();
export const api = new ScoutbookApi(bridge);
