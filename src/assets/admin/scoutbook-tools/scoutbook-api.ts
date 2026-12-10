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

export class ScoutbookApi {
    /** The latest call for each method and path template. */
    calls = new Map<string, CallRecord>();
    private listeners = new Set<() => void>();

    constructor(private transport: Transport) {}

    /** Sends later calls through another transport, such as the demo. */
    useTransport(transport: Transport) {
        this.transport = transport;
    }

    /** Calls listener after every call; returns a function to stop. */
    onCall(listener: () => void): () => void {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    }

    /** Public reference list; proves the bridge works without a token. */
    ranks(): Promise<ApiResponse<any[]>> {
        return this.call('GET', '/lookups/advancements/ranks');
    }

    /** The signed-in person's profile; holds `profile.firstName`/`lastName`. */
    personProfile(userId: number | string): Promise<ApiResponse<any>> {
        return this.call('GET', '/persons/v2/{userId}/personprofile', {
            userId,
        });
    }

    /** The person's roles in each organization (their registrations). */
    roleTypes(personGuid: string): Promise<ApiResponse<any>> {
        return this.call(
            'GET',
            '/persons/{personGuid}/roleTypes?includeParentRoles=true&includeScoutbookRoles=true',
            { personGuid }
        );
    }

    /** The badges a counselor counsels. */
    counselorProfile(memberId: number | string): Promise<ApiResponse<any>> {
        return this.call(
            'GET',
            '/advancements/v2/meritBadges/counselors/{memberId}/profile',
            { memberId }
        );
    }

    /** The Scouts linked to a counselor, with each badge's version and status. */
    counselorDashboard(memberId: number | string): Promise<ApiResponse<any>> {
        return this.call(
            'GET',
            '/advancements/v2/meritBadges/counselors/{memberId}/dashboard',
            { memberId }
        );
    }

    /** Every merit badge with its requirement versions. Public. */
    meritBadgeCatalog(): Promise<ApiResponse<any>> {
        return this.call('GET', '/advancements/v2/meritBadges?status=all');
    }

    /** One version of a badge's requirements, as flat rows. Public. */
    requirements(
        badgeId: number | string,
        versionId: number | string
    ): Promise<ApiResponse<any>> {
        return this.call(
            'GET',
            '/advancements/meritBadges/{badgeId}/requirements?versionId={versionId}',
            { badgeId, versionId }
        );
    }

    private async call(
        method: Method,
        template: string,
        params: Params = {},
        body?: unknown
    ): Promise<ApiResponse> {
        const path = template.replace(/\{(\w+)\}/g, (_, name) =>
            encodeURIComponent(String(params[name]))
        );
        const response = await this.transport.request(method, path, body);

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

/**
 * A short, non-personal description of a response body, such as
 * "23 items" or "profile: object, meritBadges: 12 items". Used to show that a
 * call worked without printing anyone's details.
 */
export const describeBody = (body: unknown): string => {
    if (Array.isArray(body)) {
        return `${body.length} items`;
    }

    if (body && typeof body === 'object') {
        const parts = Object.entries(body as Record<string, unknown>)
            .slice(0, 6)
            .map(([key, value]) => {
                if (Array.isArray(value)) {
                    return `${key}: ${value.length} items`;
                }

                return `${key}: ${value === null ? 'null' : typeof value}`;
            });

        return parts.join(', ') || 'empty object';
    }

    if (body === null || body === undefined || body === '') {
        return 'no body';
    }

    return typeof body;
};

/** One bridge and API for the whole page. */
export const bridge = new BridgeClient();
export const api = new ScoutbookApi(bridge);
