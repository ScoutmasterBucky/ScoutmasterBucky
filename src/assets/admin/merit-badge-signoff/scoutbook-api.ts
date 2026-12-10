/**
 * Scoutbook calls used by the Merit Badge Sign-Off tool. Every call goes
 * through a Transport (the bookmarklet bridge, or a fake one for demos).
 * Paths and shapes are documented in docs/api.scouting.org.
 */
import { BridgeClient, type ApiResponse, type Transport } from './bridge-client';

export class ScoutbookApi {
    constructor(private transport: Transport) {}

    /** Public reference list; proves the bridge works without a token. */
    ranks(): Promise<ApiResponse<any[]>> {
        return this.transport.request('GET', '/lookups/advancements/ranks');
    }

    /** The signed-in person's profile; holds `profile.firstName`/`lastName`. */
    personProfile(userId: number | string): Promise<ApiResponse<any>> {
        return this.transport.request(
            'GET',
            `/persons/v2/${encodeURIComponent(String(userId))}/personprofile`
        );
    }

    /** The badges a counselor counsels. */
    counselorProfile(memberId: number | string): Promise<ApiResponse<any>> {
        return this.transport.request(
            'GET',
            `/advancements/v2/meritBadges/counselors/${encodeURIComponent(
                String(memberId)
            )}/profile`
        );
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
