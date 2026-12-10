import { expect, test } from 'bun:test';

// The module makes the page's bridge when loaded, which needs a window
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
const { ScoutbookApi } = await import('../../src/assets/admin/scoutbook-tools/scoutbook-api.ts');

/** Counts each request and answers with whatever `answer` returns. */
function fakeTransport(answer = () => ({ ok: true, status: 200, body: {} })) {
    const sent = [];

    return {
        sent,
        async request(method, path, body) {
            sent.push(`${method} ${path}`);

            return answer(method, path, body);
        },
    };
}

test('lookups shared by the tools are asked for once', async () => {
    const transport = fakeTransport();
    const api = new ScoutbookApi(transport);

    await Promise.all([api.meritBadgeCatalog(), api.meritBadgeCatalog()]);
    await api.meritBadgeCatalog();
    await api.requirements(7, 415);
    await api.requirements(7, 415);
    await api.requirements(7, 347);
    await api.roleTypes('GUID');
    await api.roleTypes('GUID');

    expect(transport.sent).toEqual([
        'GET /advancements/v2/meritBadges?status=all',
        'GET /advancements/meritBadges/7/requirements?versionId=415',
        'GET /advancements/meritBadges/7/requirements?versionId=347',
        'GET /persons/GUID/roleTypes?includeParentRoles=true&includeScoutbookRoles=true',
    ]);
});

test("a Scout's record is always read fresh", async () => {
    const transport = fakeTransport();
    const api = new ScoutbookApi(transport);

    await api.youthBadgeRequirements(9000001, 7);
    await api.youthBadgeRequirements(9000001, 7);

    expect(transport.sent.length).toBe(2);
});

test('a failed answer is not kept', async () => {
    let fail = true;
    const transport = fakeTransport(() => (fail ? { ok: false, status: 0, body: null, error: 'timeout' } : { ok: true, status: 200, body: {} }));
    const api = new ScoutbookApi(transport);

    expect((await api.meritBadgeCatalog()).ok).toBe(false);
    fail = false;
    expect((await api.meritBadgeCatalog()).ok).toBe(true);
    await api.meritBadgeCatalog();
    expect(transport.sent.length).toBe(2);
});

test('a write makes the counselor profile be read again', async () => {
    const transport = fakeTransport();
    const api = new ScoutbookApi(transport);

    await api.counselorProfile(100000001);
    await api.counselorProfile(100000001);
    await api.meritBadgeCatalog();
    await api.assignToYouth([]);
    await api.counselorProfile(100000001);
    await api.meritBadgeCatalog();

    expect(transport.sent).toEqual([
        'GET /advancements/v2/meritBadges/counselors/100000001/profile',
        'GET /advancements/v2/meritBadges?status=all',
        'POST /advancements/v2/meritBadges/counselors/assignToYouth',
        'GET /advancements/v2/meritBadges/counselors/100000001/profile',
    ]);
});
