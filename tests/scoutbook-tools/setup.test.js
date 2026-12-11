import { describe, expect, test } from 'bun:test';
import { shapeOf } from '../../src/assets/admin/scoutbook-tools/shape.ts';
import {
    badgeImages,
    badgeVersions,
    counselorBadges,
    counselorRegistrations,
    dateOnly,
    defaultVersion,
    isNotStarted,
    linkedSummary,
} from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/setup-data.ts';
import {
    buildRequirementTree,
    leafRequirements,
    plainText,
} from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/requirement-tree.ts';

describe('shapeOf', () => {
    test('shows types, never values', () => {
        const text = shapeOf({
            firstName: 'Pat',
            memberId: 123456789,
            count: '12',
            flag: 'True',
            blank: '',
            gone: null,
        });

        expect(text).not.toContain('Pat');
        expect(text).not.toContain('123456789');
        expect(JSON.parse(text)).toEqual({
            firstName: 'string',
            memberId: 'number',
            count: 'string(number)',
            flag: 'string(bool)',
            blank: 'empty-string',
            gone: 'null',
        });
    });

    test('merges array entries and counts them', () => {
        const text = shapeOf([
            { a: 'x', b: null },
            { a: '', b: 'y', c: 1 },
        ]);

        expect(text).toContain('"a": "string"');
        expect(text).toContain('"b": "string" | "null"');
        expect(text).toContain('"c": "number"');
        expect(text).toContain('"...2 items"');
    });

    test('hides keys that are IDs', () => {
        const text = shapeOf({
            123456: { name: 'x' },
            'a1b2c3d4-0000-1111-2222-333344445555': { name: 'y' },
        });

        expect(text).not.toContain('123456');
        expect(text).not.toContain('a1b2c3d4');
        expect(text).toContain('"<id>"');
    });

    test('empty arrays and bodies', () => {
        expect(shapeOf([])).toBe('[]');
        expect(shapeOf(null)).toBe('"null"');
        expect(shapeOf({})).toBe('{}');
    });
});

describe('setup data', () => {
    test('dateOnly', () => {
        expect(dateOnly('2026-01-02T00:00:00')).toBe('2026-01-02');
        expect(dateOnly('1/2/2026')).toBe('2026-01-02');
        expect(dateOnly(null)).toBe('');
        expect(dateOnly('soon')).toBe('');
    });

    test('counselor registrations: one per organization', () => {
        // Modeled on a real roleTypes response, with made-up names
        const body = [
            { roleId: '398', sbRoleId: '76', role: 'Merit Badge Counselor', effectiveDate: '', expireDate: '', organizationGuid: 'G-COUNCIL', organizationName: 'Example Council', roleTypes: [] },
            { roleId: '472', sbRoleId: '108', role: 'Committee Member', organizationGuid: 'G-TROOP', organizationName: 'Troop 1', roleTypes: [] },
            { roleId: '798', role: 'MBC List', organizationGuid: 'G-TROOP', organizationName: 'Troop 1', roleTypes: [{ roleType: 'Merit Badge Counselor Search' }] },
            { roleId: '398', role: 'Merit Badge Counselor', effectiveDate: '2026-09-01', expireDate: '2027-08-31', status: 'x', organizationGuid: 'G-COUNCIL', organizationName: 'Example Council 123', roleTypes: [{ roleType: 'Council Registered' }] },
            { roleId: '398', role: 'Merit Badge Counselor', effectiveDate: '2024-09-01', expireDate: '2025-08-31', organizationGuid: 'G-OTHER', organizationName: 'Other Council 456', roleTypes: [] },
        ];

        expect(counselorRegistrations(body, '2026-12-10')).toEqual([
            { key: '0', label: 'Merit Badge Counselor, Example Council (through 2027-08-31)' },
            { key: '4', label: 'Merit Badge Counselor, Other Council 456 (expired 2025-08-31)' },
        ]);
        expect(counselorRegistrations({}, '2026-12-10')).toEqual([]);
    });

    test('counselor badges: active by date, sorted, deduplicated', () => {
        const body = {
            memberId: 1,
            meritBadges: [
                { meritBadgeId: 3, meritBadgeName: 'Camping', effectiveDt: '2020-01-01', expiryDt: null },
                { meritBadgeId: 7, meritBadgeName: 'Archery', effectiveDt: '2020-01-01', expiryDt: '2021-01-01' },
                { meritBadgeId: 9, meritBadgeName: 'Art', effectiveDt: '2027-01-01' },
                { meritBadgeId: 7, meritBadgeName: 'Archery', effectiveDt: '2025-01-01' },
            ],
        };
        const badges = counselorBadges(body, '2026-12-10');

        expect(badges.map(b => [b.name, b.active])).toEqual([
            ['Archery', true],
            ['Art', false],
            ['Camping', true],
        ]);
    });

    test('versions: newest first, current one preferred', () => {
        const catalog = {
            meritBadges: [
                {
                    id: 3,
                    versions: [
                        { versionId: '10', version: '2019', versionEffectiveDt: '2019-01-01', versionExpiryDt: '2026-12-31', expiredDate: '' },
                        { versionId: '20', version: '2026', versionEffectiveDt: '2026-01-01', versionExpiryDt: '', expiredDate: '' },
                        { versionId: '30', version: '2027', versionEffectiveDt: '2027-01-01', versionExpiryDt: '', expiredDate: '' },
                        { versionId: '5', version: '2010', versionEffectiveDt: '2010-01-01', versionExpiryDt: '2012-01-01', expiredDate: '' },
                    ],
                },
            ],
        };
        const versions = badgeVersions(catalog, '3', '2026-12-10');

        expect(versions.map(v => v.label)).toEqual([
            '2027 requirements (starts 2027-01-01)',
            '2026 requirements (current)',
            '2019 requirements (allowed until 2026-12-31)',
            '2010 requirements (expired 2012-01-01)',
        ]);
        expect(defaultVersion(versions)).toBe('20');
        expect(badgeVersions(catalog, '99', '2026-12-10')).toEqual([]);
        expect(defaultVersion([])).toBe('');
    });

    test('linked Scouts are counted by version for one badge', () => {
        const dashboard = {
            youths: [
                { memberId: 1, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 20, version: '2026', status: 'Started' }] },
                { memberId: 2, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 10, version: '2019', status: 'Started' }] },
                { memberId: 3, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 20, version: '2026', status: 'Leader Signed' }, { meritBadgeId: 7 }] },
                { memberId: 4, meritBadgesCounseling: [{ meritBadgeId: 7 }] },
                // Just linked: Scoutbook gives it no version or status yet
                { memberId: 5, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: null, version: null, statusId: null, status: null }] },
            ],
        };

        expect(linkedSummary(dashboard, '3')).toEqual({
            total: 4,
            byVersion: [
                { versionId: '20', year: '2026', count: 2 },
                { versionId: '10', year: '2019', count: 1 },
            ],
            notStarted: 1,
        });
        expect(linkedSummary(null, '3')).toEqual({ total: 0, byVersion: [], notStarted: 0 });
    });

    test('a badge with no version or no status is not started, as in Bulk Entry', () => {
        expect(isNotStarted(null, null)).toBe(true);
        expect(isNotStarted(undefined, undefined)).toBe(true);
        expect(isNotStarted('Not Started', 464)).toBe(true);
        expect(isNotStarted('', 464)).toBe(true);
        expect(isNotStarted('Started', null)).toBe(true);
        expect(isNotStarted('Started', 0)).toBe(true);
        expect(isNotStarted('Started', 464)).toBe(false);
        expect(isNotStarted('Leader Signed', '353')).toBe(false);
        expect(isNotStarted('Awarded', 372)).toBe(false);
    });
});

describe('requirement tree', () => {
    const row = (id, listNumber, sortOrder, parent, name) => ({
        id,
        listNumber,
        sortOrder,
        parentRequirementId: parent,
        name,
        childrenRequired: '',
    });
    // Out of order on purpose; the API's order isn't the display order
    const rows = [
        row('2', '2.', '2', '', 'Do ONE option:'),
        row('1', '1.', '1', '', 'Explain <em>safety</em>.'),
        row('21', '', '2.1', '2', 'Option A&mdash;Beef. Do ALL:'),
        row('211', '(1)', '2.11', '21', 'Visit a ranch.'),
        row('212', '(2)', '2.12', '21', 'Sketch a feedlot.'),
        row('22', '', '2.2', '2', 'Option B&mdash;Dairy. Do ALL:'),
        row('221', '(1)', '2.21', '22', 'Visit a dairy.'),
        row('3', '3.', '3', '', 'Do these:'),
        row('3a', '(a)', '3.1', '3', 'First'),
        row('3b', '(b)', '3.2', '3', 'Second'),
        row('3b1', '(1)', '3.21', '3b', 'Deep'),
        row('n', '', '', '', 'A note with no number.'),
    ];

    test('labels, groups and columns', () => {
        const leaves = leafRequirements(buildRequirementTree(rows));

        expect(leaves.map(leaf => [leaf.group, leaf.label, leaf.id])).toEqual([
            ['', '1', '1'],
            ['2 (Option A—Beef)', '2(1)', '211'],
            ['2 (Option A—Beef)', '2(2)', '212'],
            ['2 (Option B—Dairy)', '2(1)', '221'],
            ['3', '3a', '3a'],
            ['3b', '3b(1)', '3b1'],
        ]);
    });

    test('notes stay in the tree but are not columns', () => {
        const tree = buildRequirementTree(rows);
        const note = tree.find(node => node.id === 'n');

        expect(note.note).toBe(true);
        expect(note.label).toBe('');
        expect(tree[0].text).toBe('A note with no number.');
    });

    test('plain text', () => {
        expect(plainText('Do <b>this</b>&nbsp;&amp; that<br>then &#8220;more&#x201D;')).toBe(
            'Do this & that then “more”'
        );
    });
});

describe('badgeImages', () => {
    test('maps badge IDs to Scoutbook logos, skipping anything not https', () => {
        const images = badgeImages({
            meritBadges: [
                { id: 20, name: 'Camping', versions: [], imageUrl100: 'https://cdn.example/20_100.png', imageUrl200: 'https://cdn.example/20_200.png' },
                { id: 135, name: 'Chess', versions: [], imageUrl100: 'https://cdn.example/135_100.png' },
                { id: 51, name: 'First Aid', versions: [], imageUrl200: 'javascript:alert(1)' },
                { id: 7, name: 'Animal Science', versions: [] },
            ],
        });

        expect([...images]).toEqual([
            ['20', 'https://cdn.example/20_200.png'],
            ['135', 'https://cdn.example/135_100.png'],
        ]);
    });
});
