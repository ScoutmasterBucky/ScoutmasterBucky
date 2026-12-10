import { describe, expect, test } from 'bun:test';
import { shapeOf } from '../../src/assets/admin/scoutbook-tools/shape.ts';
import {
    badgeVersions,
    counselorBadges,
    counselorRegistrations,
    dateOnly,
    defaultVersion,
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

    test('finds counselor registrations wherever the text is', () => {
        const body = [
            { organizationGuid: 'G1', organizationName: 'Troop 1', position: 'Scoutmaster' },
            {
                organizationGuid: 'G2',
                organizationName: 'Example Council',
                roleTypes: ['Internet Advancement', 'Merit Badge Counselor'],
            },
            { organizationGuid: 'G3', organizationName: 'Other Council', positionLong: 'merit badge counselor' },
        ];

        expect(counselorRegistrations(body)).toEqual([
            { key: '1', label: 'Merit Badge Counselor, Example Council' },
            { key: '2', label: 'merit badge counselor, Other Council' },
        ]);
        expect(counselorRegistrations({ roles: body })).toHaveLength(2);
        expect(counselorRegistrations({})).toEqual([]);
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
                { memberId: 1, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 20, version: '2026' }] },
                { memberId: 2, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 10, version: '2019' }] },
                { memberId: 3, meritBadgesCounseling: [{ meritBadgeId: 3, versionId: 20, version: '2026' }, { meritBadgeId: 7 }] },
                { memberId: 4, meritBadgesCounseling: [{ meritBadgeId: 7 }] },
            ],
        };

        expect(linkedSummary(dashboard, '3')).toEqual({
            total: 3,
            byVersion: [
                { versionId: '20', year: '2026', count: 2 },
                { versionId: '10', year: '2019', count: 1 },
            ],
        });
        expect(linkedSummary(null, '3')).toEqual({ total: 0, byVersion: [] });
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
