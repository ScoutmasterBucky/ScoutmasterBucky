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
import {
    buildRequirementTree,
    leafRequirements,
} from '../merit-badge-signoff/requirement-tree';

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

/**
 * Made-up Scouts and the badges they're linked to you for, with each badge's
 * status. Member IDs start with 9 to stand out as fake.
 */
type LinkedBadge = [number, number | null, string | null, string | null];

const SCOUTS: [number, string, string, LinkedBadge[]][] = [
    [1, 'Avery', 'Example', [[7, 415, '2025', 'Started']]],
    [2, 'Blake', 'Sample', [[7, 415, '2025', 'Started'], [20, 382, '2024', 'Started']]],
    // Camping is linked but not started: Scoutbook gives it no version or
    // status until something is recorded, as with any newly linked badge
    [3, 'Casey', 'Testcase', [[7, 347, '2023', 'Started'], [20, null, null, null]]],
    [4, 'Devon', 'Placeholder', [[20, 382, '2024', 'Started']]],
    [5, 'Emery', 'Van Demo', [[135, 143, '2013', 'Awarded']]],
    [6, 'Finley', 'Mockup', [[20, 382, '2024', 'Started']]],
    [7, 'Gray', 'Fixture', [[7, 415, '2025', 'Counselor Approved']]],
    // Still on your list with no badges, as after a badge is unlinked
    // without removing the Scout
    [11, 'Kendall', 'Prototype', []],
];

/**
 * Scouts whose unlinking the demo refuses, to show a failure. The message
 * is made up; Scoutbook's real wording isn't known.
 */
const UNLINK_REFUSED = new Set([900000006]);

/**
 * Made-up Scouts not linked to you yet, for trying Merit Badge Class's
 * "Link to you". Indigo already has another counselor for every badge.
 * The refusal messages are made up; Scoutbook's real wording isn't known.
 */
const UNLINKED: [number, string, string][] = [
    [8, 'Harper', 'Specimen'],
    [9, 'Indigo', 'Trial'],
    [10, 'Jordan', 'Dummy'],
    [12, 'Lennon', 'Lapsed'],
];
const TAKEN = new Set([900000009]);

/**
 * Scouts whose registration isn't current. Scoutbook turns down the whole
 * link request with a 409 and this body (its real wording).
 */
const LAPSED = new Set([900000012]);

/**
 * Badges on the demo Scouts' own records that aren't linked to you, for
 * Merit Badges by Scout: [badge ID, name, version, status, counselor's user
 * ID or null]. Avery has Chess with another counselor, Blake earned Swimming
 * elsewhere, Devon started Chess with no counselor, and Emery already earned
 * Animal Science. Finley's record can't be read, to show what happens then.
 */
const OTHER_BADGES: Record<number, [number, string, string, string, number | null][]> = {
    1: [[135, 'Chess', '2013', 'Started', 8000001]],
    2: [[108, 'Swimming', '2023', 'Awarded', 8000002]],
    4: [[135, 'Chess', '2013', 'Started', null]],
    5: [[7, 'Animal Science', '2023', 'Awarded', 8000003]],
};
const UNREADABLE = new Set([9000006]);

const BADGE_NAMES: Record<number, string> = {
    7: 'Animal Science',
    20: 'Camping',
    135: 'Chess',
};

/**
 * Badge statuses in Scoutbook's order. 1, 2, 5 and 6 were seen in a real
 * counselor profile; 3 and 4 follow from the order.
 */
const STATUS_IDS: Record<string, number> = {
    Started: 1,
    'Leader Signed': 2,
    Completed: 3,
    'Counselor Approved': 4,
    'Leader Approved': 5,
    Awarded: 6,
};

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
    // Like the real profile: every Scout linked to you, by badge, in every
    // status. This is the list Scoutbook's own dashboard page shows.
    youths: SCOUTS.map(([n, firstName, lastName, badges]) => ({
        memberId: 900000000 + n,
        userId: 9000000 + n,
        firstName,
        lastName,
        meritBadgesCounseling: badges.map(([meritBadgeId, versionId, version, status]) => ({
            meritBadgeId,
            meritBadgeName: BADGE_NAMES[meritBadgeId],
            status,
            statusId: status ? (STATUS_IDS[status] ?? 1) : null,
            version: version ? Number(version) : null,
            versionId,
        })),
    })),
};

/**
 * Like the real dashboard: a list of Scouts with memberId as a one-item list
 * and `meritBadges` holding only some in-progress badges. Finley is left
 * off, as the real dashboard leaves off many Scouts the profile lists.
 */
const DASHBOARD = SCOUTS.map(([n, firstName, lastName, badges]) => ({
    memberId: [900000000 + n],
    userId: 9000000 + n,
    firstName,
    lastName,
    meritBadges: badges
        .filter(([, , , status]) => status === 'Started' && n !== 6)
        .map(([meritBadgeId, versionId, version, status]) => ({
            meritBadgeId,
            name: BADGE_NAMES[meritBadgeId],
            versionId,
            version,
            status,
            dateStarted: '2026-09-15',
        })),
}));

/**
 * What each made-up Scout's record shows, by userId-badgeId: how many leaf
 * requirements are done (a share of them, in order) and how they were signed
 * off. One per situation Single Merit Badge checks for.
 */
interface Scenario {
    status: string;
    share: number;
    how: 'counselor' | 'both' | 'leader' | 'otherLeader' | 'marked' | 'approvedOnly' | 'none';
    awarded?: boolean;
    /** The badge itself is counselor approved. */
    badgeApproved?: boolean;
}

const SCENARIOS: Record<string, Scenario> = {
    // Part way, approved properly as counselor and also as leader
    '9000001-7': { status: 'Started', share: 0.6, how: 'both' },
    // The counselor chose "Approved" (a leader approval) by mistake
    '9000002-7': { status: 'Started', share: 0.5, how: 'leader' },
    // Every requirement approved, but not the badge itself
    '9000003-7': { status: 'Completed', share: 1, how: 'counselor' },
    // A unit leader approved them; the counselor never did
    '9000002-20': { status: 'Started', share: 0.4, how: 'otherLeader' },
    // Marked complete, waiting for the counselor
    '9000004-20': { status: 'Started', share: 0.25, how: 'marked' },
    // Awarded long ago; Scoutbook keeps no requirement details
    '9000005-135': { status: 'Awarded', share: 0, how: 'none', awarded: true },
    // Counselor approved without completion dates: still done, with a note
    '9000006-20': { status: 'Started', share: 0.3, how: 'approvedOnly' },
    // Finished and counselor approved, requirements and badge
    '9000007-7': { status: 'Counselor Approved', share: 1, how: 'counselor', badgeApproved: true },
};

const COUNSELOR_ID = String(DEMO_CLAIMS.uid);

/** A sign-off's four fields, such as counselorApprovedDate and friends. */
const signed = (prefix: string, date: string, userId: string, first: string, last: string) => ({
    [`${prefix}Date`]: date,
    // Requirement rows really do spell this one counselorApproveUserId
    [prefix === 'counselorApproved' ? 'counselorApproveUserId' : `${prefix}UserId`]: userId,
    [`${prefix}FirstName`]: first,
    [`${prefix}LastName`]: last,
});

/**
 * Requirement writes made in this demo, by "userId-badgeId", then by
 * requirement ID. They last until the page reloads.
 */
const WRITES = new Map<string, Map<string, Record<string, any>>>();

/** Lays a demo write over a requirement row, as Scoutbook would record it. */
function applyWrite(row: Record<string, any>, write: Record<string, any>) {
    const result = { ...row };

    if (write.completed) {
        result.started = 'True';
        result.completed = 'True';
        result.dateCompleted = write.dateCompleted;
        result.status = 'Completed';
        Object.assign(
            result,
            signed('markedCompleted', write.markedCompletedDate, COUNSELOR_ID, 'Demo', 'Counselor')
        );
    }

    if (write.counselorApprovedDate) {
        result.status = 'Counselor Approved';
        Object.assign(
            result,
            signed('counselorApproved', write.counselorApprovedDate, COUNSELOR_ID, 'Demo', 'Counselor')
        );
    }

    return result;
}

/** The counselor Bulk Entry write. Answers like Scoutbook, one status each. */
function saveRequirements(badgeId: string, body: unknown): ApiResponse {
    if (!Array.isArray(body)) {
        return respond(400, { message: 'Expected a list of Scouts' });
    }

    return respond(
        200,
        body.map((element: any) => {
            const key = `${element.userId}-${badgeId}`;
            const writes = WRITES.get(key) || new Map();

            WRITES.set(key, writes);
            startBadge(String(element.userId), badgeId, String(element.versionId));

            return {
                userId: element.userId,
                requirements: (element.requirements || []).map((item: any) => {
                    const id = String(item.id);

                    writes.set(id, { ...writes.get(id), ...item });

                    return { id: item.id, status: 'Success', message: '' };
                }),
            };
        })
    );
}

/** One version of a badge, from the catalog fixture. */
function catalogVersion(badgeId: string, versionId: string): any {
    const catalog = (fixtures.catalog as any).meritBadges.find(
        (item: any) => String(item.id) === badgeId
    );

    return catalog?.versions?.find((item: any) => String(item.versionId) === versionId);
}

function linkedEntry(userId: string, badgeId: string) {
    const youth = COUNSELOR_PROFILE.youths.find(item => String(item.userId) === userId);

    return youth?.meritBadgesCounseling.find(item => String(item.meritBadgeId) === badgeId);
}

/** The first sign-off starts a badge that isn't started, on that version. */
function startBadge(userId: string, badgeId: string, versionId: string) {
    const entry = linkedEntry(userId, badgeId);
    const version = catalogVersion(badgeId, versionId);

    if (entry && !entry.status && version) {
        entry.status = 'Started';
        entry.statusId = STATUS_IDS.Started;
        entry.versionId = Number(version.versionId);
        entry.version = Number(version.version);
    }
}

function youthRecord(userId: string, badgeId: string): ApiResponse {
    const youth = COUNSELOR_PROFILE.youths.find(item => String(item.userId) === userId);
    const entry = youth?.meritBadgesCounseling.find(
        item => String(item.meritBadgeId) === badgeId
    );

    if (!youth || !entry) {
        return respond(403, { errorDesc: 'This Scout is not linked to you' });
    }

    if (!entry.status) {
        // Linked but not started: no version, no status, nothing recorded
        return respond(200, {
            id: Number(badgeId),
            versionId: null,
            version: null,
            status: null,
            dateStarted: '',
            dateCompleted: '',
            requirements: [],
        });
    }

    const found = (fixtures.requirements as Record<string, any>)[
        `${badgeId}-${entry.versionId}`
    ];
    const leaves = leafRequirements(buildRequirementTree(found?.requirements || []));
    const scenario = SCENARIOS[`${userId}-${badgeId}`] || {
        status: 'Started',
        share: 0,
        how: 'none',
    };
    const doneCount = Math.round(leaves.length * scenario.share);
    const scoutId = String(youth.userId);
    const requirements = scenario.awarded
        ? []
        : leaves.map((leaf, index) => {
              const how = index < doneCount ? scenario.how : 'none';
              const done = how !== 'none' && how !== 'approvedOnly';
              const written = WRITES.get(`${userId}-${badgeId}`)?.get(String(leaf.id));
              const row = {
                  id: leaf.id,
                  started: done ? 'True' : 'False',
                  completed: done ? 'True' : 'False',
                  counselorApproval: 'False',
                  dateCompleted: done ? '2026-11-01' : '',
                  status: {
                      approvedOnly: 'Counselor Approved',
                      counselor: 'Counselor Approved',
                      both: 'Leader Approved',
                      leader: 'Leader Approved',
                      otherLeader: 'Leader Approved',
                      marked: 'Completed',
                      none: '',
                  }[how],
                  ...signed('markedCompleted', '', '', '', ''),
                  ...signed('counselorApproved', '', '', '', ''),
                  ...signed('leaderApproved', '', '', '', ''),
                  ...(how === 'marked'
                      ? signed('markedCompleted', '2026-11-01', scoutId, youth.firstName, youth.lastName)
                      : {}),
                  ...(how === 'counselor' || how === 'both' || how === 'approvedOnly'
                      ? signed('counselorApproved', '2026-11-02', COUNSELOR_ID, 'Demo', 'Counselor')
                      : {}),
                  ...(how === 'leader' || how === 'both'
                      ? signed('leaderApproved', '2026-11-02', COUNSELOR_ID, 'Demo', 'Counselor')
                      : {}),
                  ...(how === 'otherLeader'
                      ? signed('leaderApproved', '2026-11-03', '1000077', 'Riley', 'Leader')
                      : {}),
              };

              return written ? applyWrite(row, written) : row;
          });

    return respond(200, {
        id: Number(badgeId),
        versionId: String(entry.versionId),
        version: String(entry.version),
        status: scenario.status,
        dateStarted: scenario.awarded ? '2025-02-01' : '2026-09-15',
        dateCompleted: scenario.awarded ? '2025-04-20' : '',
        ...(scenario.awarded
            ? {
                  counselorApprovedDate: '2025-04-21',
                  counselorApprovedUserId: COUNSELOR_ID,
                  counselorApprovedFirstName: 'Demo',
                  counselorApprovedLastName: 'Counselor',
                  ...signed('leaderApproved', '2025-04-22', '1000077', 'Riley', 'Leader'),
                  ...signed('awarded', '2025-05-01', '1000077', 'Riley', 'Leader'),
              }
            : {}),
        ...(scenario.badgeApproved
            ? {
                  dateCompleted: '2026-11-05',
                  counselorApprovedDate: '2026-11-06',
                  counselorApprovedUserId: COUNSELOR_ID,
                  counselorApprovedFirstName: 'Demo',
                  counselorApprovedLastName: 'Counselor',
              }
            : {}),
        requirements,
    });
}

/**
 * The counselor's "Add Youths": links Scouts by member ID and last name.
 * Answers one row per Scout, with 207 when some were refused.
 */
function assignToYouth(body: unknown): ApiResponse {
    const request = Array.isArray(body) ? body[0] : null;

    if (!request || !Array.isArray(request.youths)) {
        return respond(400, [{ errorDesc: 'Expected a counselor and a list of youths' }]);
    }

    const lapsed = request.youths
        .map((item: any) => Number(item.youthMemberId))
        .find((memberId: number) => LAPSED.has(memberId));

    if (lapsed) {
        return respond(409, {
            errorCode: 'C409',
            message: 'Conflict',
            errorDesc: `There is no active youth position for the given memberId - memberId: ${lapsed}`,
        });
    }

    const known = [
        ...SCOUTS.map(([n, firstName, lastName]) => [n, firstName, lastName] as const),
        ...UNLINKED,
    ];
    const rows = request.youths.map((item: any) => {
        const memberId = Number(item.youthMemberId);
        const found = known.find(([n]) => 900000000 + n === memberId);
        const badgeId = Number(item.meritBadgesCounseling?.[0]?.meritBadgeId);
        const fail = (message: string) => ({ youthMemberId: memberId, processed: false, message });

        if (!found) {
            return fail('Youth member not found');
        }

        if (found[2].toLowerCase() !== String(item.youthLastName || '').trim().toLowerCase()) {
            return fail('Last name does not match the member ID');
        }

        const otherCounselor = (OTHER_BADGES[found[0]] || []).some(
            ([id, , , , counselor]) => id === badgeId && counselor
        );

        if (TAKEN.has(memberId) || otherCounselor) {
            return fail('This youth already has a counselor assigned for this merit badge');
        }

        let youth = COUNSELOR_PROFILE.youths.find(entry => entry.memberId === memberId);

        if (!youth) {
            youth = {
                memberId,
                userId: 9000000 + found[0],
                firstName: found[1],
                lastName: found[2],
                meritBadgesCounseling: [],
            };
            COUNSELOR_PROFILE.youths.push(youth);
        }

        // Like Scoutbook, linking doesn't start the badge: no version or
        // status until something is recorded
        if (!youth.meritBadgesCounseling.some(entry => entry.meritBadgeId === badgeId)) {
            youth.meritBadgesCounseling.push({
                meritBadgeId: badgeId,
                meritBadgeName: BADGE_NAMES[badgeId],
                status: null,
                statusId: null,
                version: null,
                versionId: null,
            });
        }

        return { youthMemberId: memberId, processed: true, message: '' };
    });

    return respond(rows.some((row: any) => !row.processed) ? 207 : 200, rows);
}

/** Every badge on a Scout's own record: yours, plus OTHER_BADGES. */
function youthBadges(userId: string): ApiResponse {
    const youth = COUNSELOR_PROFILE.youths.find(item => String(item.userId) === userId);

    if (!youth || UNREADABLE.has(youth.userId)) {
        return respond(403, { errorDesc: 'Access denied' });
    }

    const mine = youth.meritBadgesCounseling.map(entry => ({
        id: entry.meritBadgeId,
        name: entry.meritBadgeName,
        version: entry.version === null ? null : String(entry.version),
        versionId: entry.versionId === null ? null : String(entry.versionId),
        status: entry.status,
        dateStarted: entry.status ? '2026-09-01' : '',
        assignedCounselorUserId: DEMO_CLAIMS.uid,
        awardedDate: entry.status === 'Awarded' ? '2026-10-15' : null,
    }));
    const others = (OTHER_BADGES[youth.userId - 9000000] || [])
        .filter(([id]) => !mine.some(entry => entry.id === id))
        .map(([id, name, version, status, counselor]) => ({
            id,
            name,
            version,
            versionId: '0',
            status,
            dateStarted: '2026-03-01',
            assignedCounselorUserId: counselor,
            awardedDate: status === 'Awarded' ? '2026-06-01' : null,
        }));

    return respond(200, [...mine, ...others]);
}

/** Unlinks the counselor from some badges of some Scouts. */
function removeYouthBadges(body: any): ApiResponse {
    const youths: any[] = Array.isArray(body?.youths) ? body.youths : [];

    for (const item of youths) {
        const memberId = Number(item.youthMemberId);
        const youth = COUNSELOR_PROFILE.youths.find(entry => entry.memberId === memberId);

        if (!youth) {
            return respond(400, { errorDesc: 'This youth is not linked to you' });
        }

        if (UNLINK_REFUSED.has(memberId)) {
            return respond(400, { errorDesc: 'Made-up refusal, to show a failure in the demo' });
        }
    }

    for (const item of youths) {
        const youth = COUNSELOR_PROFILE.youths.find(
            entry => entry.memberId === Number(item.youthMemberId)
        );
        const badges = new Set((item.meritBadges || []).map(Number));

        if (youth) {
            youth.meritBadgesCounseling = youth.meritBadgesCounseling.filter(
                entry => !badges.has(entry.meritBadgeId)
            );
        }
    }

    return respond(200, { message: 'Success' });
}

/** Takes Scouts off the counselor's list entirely. */
function removeFromYouth(body: any): ApiResponse {
    const items: any[] = Array.isArray(body) ? body : [];

    for (const item of items) {
        for (const youth of item.youths || []) {
            const index = COUNSELOR_PROFILE.youths.findIndex(
                entry => entry.memberId === Number(youth.youthMemberId)
            );

            if (index >= 0) {
                COUNSELOR_PROFILE.youths.splice(index, 1);
            }
        }
    }

    return respond(200, { message: 'Success' });
}

/** Moves a Scout's badge to another version, as the version picker does. */
function changeVersion(userId: string, badgeId: string, body: any): ApiResponse {
    const entry = linkedEntry(userId, badgeId);
    const version = catalogVersion(badgeId, String(body?.versionId));

    if (!entry) {
        return respond(403, { errorDesc: 'This Scout is not linked to you' });
    }

    if (!version) {
        return respond(400, { errorDesc: 'Unknown version' });
    }

    entry.versionId = Number(version.versionId);
    entry.version = Number(version.version);

    return respond(200, { message: 'Version updated' });
}

const respond = (status: number, body: unknown): ApiResponse => ({
    ok: status >= 200 && status < 300,
    status,
    body,
});

export class DemoTransport implements Transport {
    /** counselor: false plays someone with no Merit Badge Counselor registration. */
    constructor(private options: { counselor: boolean } = { counselor: true }) {}

    async request(method: Method, path: string, body?: unknown): Promise<ApiResponse> {
        // Writes are slow, as Scoutbook's often are, so the progress shows
        const wait = method === 'GET' ? 150 + Math.random() * 250 : 700 + Math.random() * 900;

        await new Promise(resolve => setTimeout(resolve, wait));
        const url = new URL(path, 'https://api.scouting.org');
        const route = `${method} ${url.pathname}`;
        let match: RegExpMatchArray | null;

        if (/^GET \/persons\/v2\/[^/]+\/personprofile$/.test(route)) {
            return respond(200, {
                profile: { firstName: 'Demo', lastName: 'Counselor' },
            });
        }

        if (/^GET \/persons\/[^/]+\/roleTypes$/.test(route)) {
            return respond(
                200,
                this.options.counselor
                    ? ROLES
                    : ROLES.filter(item => !/counselor/i.test(item.role))
            );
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

        if ((match = route.match(/^GET \/advancements\/v2\/youth\/(\d+)\/meritBadges$/))) {
            return youthBadges(match[1]);
        }

        if ((match = route.match(/^GET \/advancements\/v2\/youth\/(\d+)\/meritBadges\/(\d+)\/requirements$/))) {
            return youthRecord(match[1], match[2]);
        }

        if ((match = route.match(/^POST \/advancements\/v2\/youth\/meritBadges\/(\d+)\/requirements$/))) {
            return saveRequirements(match[1], body);
        }

        if ((match = route.match(/^PUT \/advancements\/v2\/(\d+)\/meritBadges\/(\d+)\/version$/))) {
            return changeVersion(match[1], match[2], body);
        }

        if (route === 'POST /advancements/v2/meritBadges/counselors/assignToYouth') {
            return assignToYouth(body);
        }

        if (route === 'POST /advancements/v2/meritBadges/counselors/youths/removeMeritBadges') {
            return removeYouthBadges(body);
        }

        if (route === 'POST /advancements/v2/meritBadges/counselors/removeFromYouth') {
            return removeFromYouth(body);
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
