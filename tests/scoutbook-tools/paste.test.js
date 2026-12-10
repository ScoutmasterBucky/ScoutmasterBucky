import { describe, expect, test } from 'bun:test';
import { parseScouts } from '../../src/assets/admin/scoutbook-tools/merit-badge-signoff/paste-parser.ts';

const ids = result => result.scouts.map(s => `${s.lastName}=${s.memberId}`);

describe('parseScouts', () => {
    test('one Scout per line, name first', () => {
        const result = parseScouts('Example\t900000001\nSample\t900000002\n');

        expect(ids(result)).toEqual(['Example=900000001', 'Sample=900000002']);
        expect(result.problems).toEqual([]);
    });

    test('one Scout per line, ID first, with multi-word last names', () => {
        const result = parseScouts('900000001 Van Demo\n900000002, De La Sample\r\n');

        expect(ids(result)).toEqual([
            'Van Demo=900000001',
            'De La Sample=900000002',
        ]);
    });

    test('lines may mix orders', () => {
        expect(ids(parseScouts('Example 900000001\n900000002 Sample'))).toEqual([
            'Example=900000001',
            'Sample=900000002',
        ]);
    });

    test('one long line is read as a sequence', () => {
        expect(ids(parseScouts('Example 900000001 Van Demo 900000002'))).toEqual([
            'Example=900000001',
            'Van Demo=900000002',
        ]);
        expect(ids(parseScouts('900000001, Example, 900000002, Sample'))).toEqual([
            'Example=900000001',
            'Sample=900000002',
        ]);
    });

    test('a single column of alternating names and IDs', () => {
        expect(ids(parseScouts('Example\n900000001\nSample\n900000002'))).toEqual([
            'Example=900000001',
            'Sample=900000002',
        ]);
    });

    test('a header row is reported, not merged into a name', () => {
        const result = parseScouts(
            'Last Name\tMember ID\nExample\t900000001\nSample\t900000002'
        );

        expect(ids(result)).toEqual(['Example=900000001', 'Sample=900000002']);
        expect(result.problems).toEqual([
            { text: 'Last Name Member ID', reason: 'A name without a member ID' },
        ]);
    });

    test('lines missing half of a pair are reported', () => {
        const result = parseScouts('Example 900000001\nSample\n900000003 Testcase\n900000004');

        expect(ids(result)).toEqual(['Example=900000001', 'Testcase=900000003']);
        expect(result.problems).toEqual([
            { text: 'Sample', reason: 'A name without a member ID' },
            { text: '900000004', reason: 'A member ID without a last name' },
        ]);
    });

    test('a repeated member ID is kept once and reported', () => {
        const result = parseScouts('Example 900000001\nExample 900000001\nSample 900000002');

        expect(ids(result)).toEqual(['Example=900000001', 'Sample=900000002']);
        expect(result.problems).toEqual([
            { text: 'Example 900000001', reason: 'Listed more than once' },
        ]);
    });

    test('empty input', () => {
        expect(parseScouts('  \n\t ')).toEqual({ scouts: [], problems: [] });
    });
});
