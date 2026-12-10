/**
 * A fake Scoutbook for /admin/scoutbook-tools/?demo=1, so the tools can be
 * tried and tested without signing in. The counselor and Scouts are made up.
 * The merit badge list and requirements are real public responses, trimmed
 * to a few badges (public-fixtures.json). Nothing is sent anywhere.
 *
 * The shapes of the signed-in responses (roles, profile, dashboard) are
 * guesses based on docs/api.scouting.org, so treat them as examples only.
 */
import type { ApiResponse, Claims, Method, Transport } from '../bridge-client';
import fixtures from './public-fixtures.json';

export const DEMO_CLAIMS: Claims = {
    uid: 1000001,
    mid: '100000001',
    pgu: 'DEMO-PERSON-GUID',
    exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60,
};

// Like the real response, Scoutbook copies (sbRoleId, no dates) come before
// registration copies (dates, number added to the name)
const role = (
    role: string,
    org: string,
    name: string,
    dates: [string, string] | null
) =>
    dates
        ? {
              roleId: '1',
              role,
              effectiveDate: dates[0],
              expireDate: dates[1],
              status: 'current',
              organizationGuid: org,
              organizationName: name,
              roleTypes: [{ roleType: 'Council Registered' }],
          }
        : {
              roleId: '1',
              sbRoleId: '1',
              role,
              effectiveDate: '',
              expireDate: '',
              organizationGuid: org,
              organizationName: name,
              roleTypes: [],
          };

const ROLES = [
    role('Merit Badge Counselor', 'DEMO-COUNCIL-GUID', 'Example Council', null),
    role('Committee Member', 'DEMO-TROOP-GUID', 'Troop 1', null),
    role('Merit Badge Counselor', 'DEMO-COUNCIL-GUID', 'Example Council 123', ['2026-09-01', '2027-08-31']),
    role('Merit Badge Counselor', 'DEMO-OTHER-GUID', 'Sample Council 456', ['2026-09-01', '2027-08-31']),
    role('Committee Member', 'DEMO-TROOP-GUID', 'Troop 1', ['2026-09-01', '2027-08-31']),
];

const COUNSELOR_PROFILE = {
    memberId: Number(DEMO_CLAIMS.mid),
    personGuid: DEMO_CLAIMS.pgu,
    userId: DEMO_CLAIMS.uid,
    firstName: 'Demo',
    middleName: '',
    lastName: 'Counselor',
    meritBadges: [
        { meritBadgeId: 7, meritBadgeName: 'Animal Science', effectiveDt: '2024-01-01', expiryDt: null },
        { meritBadgeId: 20, meritBadgeName: 'Camping', effectiveDt: '2024-01-01', expiryDt: null },
        { meritBadgeId: 135, meritBadgeName: 'Chess', effectiveDt: '2024-01-01', expiryDt: null },
        { meritBadgeId: 51, meritBadgeName: 'First Aid', effectiveDt: '2020-01-01', expiryDt: '2025-06-30' },
    ],
};

/** Made-up Scouts. Member IDs start with 9 to stand out as fake. */
const youth = (
    n: number,
    firstName: string,
    lastName: string,
    badges: [number, string, string][]
) => ({
    memberId: 900000000 + n,
    userId: 9000000 + n,
    firstName,
    lastName,
    meritBadgesCounseling: badges.map(([meritBadgeId, versionId, version]) => ({
        meritBadgeId,
        versionId: Number(versionId),
        version,
        status: 'Started',
    })),
});

const DASHBOARD = {
    youths: [
        youth(1, 'Avery', 'Example', [[7, '415', '2025']]),
        youth(2, 'Blake', 'Sample', [[7, '415', '2025'], [20, '382', '2024']]),
        youth(3, 'Casey', 'Testcase', [[7, '347', '2023']]),
        youth(4, 'Devon', 'Placeholder', [[20, '382', '2024']]),
        youth(5, 'Emery', 'Van Demo', [[135, '143', '2013']]),
    ],
};

const respond = (status: number, body: unknown): ApiResponse => ({
    ok: status >= 200 && status < 300,
    status,
    body,
});

export class DemoTransport implements Transport {
    async request(method: Method, path: string): Promise<ApiResponse> {
        await new Promise(resolve => setTimeout(resolve, 150 + Math.random() * 250));
        const url = new URL(path, 'https://api.scouting.org');
        const route = `${method} ${url.pathname}`;
        let match: RegExpMatchArray | null;

        if (route === 'GET /lookups/advancements/ranks') {
            return respond(200, [{ id: 1, name: 'Scout' }]);
        }

        if (/^GET \/persons\/v2\/[^/]+\/personprofile$/.test(route)) {
            return respond(200, {
                profile: { firstName: 'Demo', lastName: 'Counselor' },
            });
        }

        if (/^GET \/persons\/[^/]+\/roleTypes$/.test(route)) {
            return respond(200, ROLES);
        }

        if (/^GET \/advancements\/v2\/meritBadges\/counselors\/[^/]+\/profile$/.test(route)) {
            return respond(200, COUNSELOR_PROFILE);
        }

        if (/^GET \/advancements\/v2\/meritBadges\/counselors\/[^/]+\/dashboard$/.test(route)) {
            return respond(200, DASHBOARD);
        }

        if (route === 'GET /advancements/v2/meritBadges') {
            return respond(200, fixtures.catalog);
        }

        if ((match = route.match(/^GET \/advancements\/meritBadges\/(\d+)\/requirements$/))) {
            const key = `${match[1]}-${url.searchParams.get('versionId')}`;
            const found = (fixtures.requirements as Record<string, unknown>)[key];

            return found
                ? respond(200, found)
                : respond(404, { errorDesc: 'This version is not in the demo' });
        }

        return respond(404, { errorDesc: `The demo doesn't know ${route}` });
    }
}
