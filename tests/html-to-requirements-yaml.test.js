import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { processHtmlFile } from '../html-to-requirements-yaml.ts';

let dir;
let warn;

beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'requirements-'));
    warn = spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
    warn.mockRestore();
    await rm(dir, { recursive: true });
});

function convert(...items) {
    return convertPage(`<div>${items.join('')}</div>`);
}

async function convertPage(html) {
    const file = join(dir, 'badge.html.orig');
    await writeFile(file, html);
    const yaml = await processHtmlFile(file);

    return { yaml, result: load(yaml) };
}

function item(id, number, ...children) {
    const list = children.length ? `<ul>${children.join('')}</ul>` : '';

    return `<div class="mb-requirement-item"><div class="mb-requirement-parent mb-requirement-id-${id}"><span class="mb-requirement-listnumber"> ${number}. </span> Top ${number}</div>${list}</div>`;
}

function child(parent, id, text) {
    return `<li class="mb-requirement-child mb-parent-${parent} mb-requirement-id-${id}">${text}</li>`;
}

// [requirement, children] pairs, or just the requirement without children
function outline(requirements) {
    return requirements.map(({ requirement, children }) =>
        children ? [requirement, outline(children)] : requirement
    );
}

describe('a child listed under the wrong top-level requirement', () => {
    test('moves to its parent, in number order, with its own children', async () => {
        const { yaml, result } = await convert(
            item(
                1,
                7,
                child(1, 2, '(a) Study'),
                child(2, 3, '(1) First'),
                child(2, 4, '(3) Third')
            ),
            item(5, 8, child(2, 6, '(2) Second'), child(6, 7, '(a) Nested')),
            item(8, 9)
        );

        expect(outline(result)).toEqual([
            [7, [['a', [1, [2, ['a']], 3]]]],
            8,
            9,
        ]);
        expect(yaml.match(/^# AUTO: WARNING: .*$/gm)).toEqual([
            '# AUTO: WARNING: Requirement "2" was listed under the wrong top-level requirement and was moved to its parent. Check its position near "Second..."',
        ]);
    });

    test('can move to a requirement that had no children', async () => {
        const { result } = await convert(
            item(1, 1),
            item(2, 2, child(1, 3, '(a) Moved'))
        );

        expect(outline(result)).toEqual([[1, ['a']], 2]);
    });

    test('wraps to the width of its new depth', async () => {
        const words = 'word '.repeat(40);
        const { result } = await convert(
            item(1, 1),
            item(2, 2, child(1, 3, `(a) ${words}`), child(3, 4, `(1) ${words}`))
        );
        const [moved] = result[0].children;
        const width = ({ text }) =>
            Math.max(...text.split('\n').map(line => line.length));

        // 80 - 4 * (depth + 1), to the last whole five-character word
        expect(width(moved)).toBe(64);
        expect(width(moved.children[0])).toBe(54);
    });

    test('keeps a multi-line warning inside the comment', async () => {
        const { yaml, result } = await convert(
            item(1, 1),
            item(2, 2, child(1, 3, '(a) One<br>Two\r- x: 1'))
        );

        expect(outline(result)).toEqual([[1, ['a']], 2]);
        expect(yaml).toMatch(/^# AUTO: WARNING: .*Two - x: 1/);
    });

    test('a note goes last and an empty child is skipped', async () => {
        const { yaml, result } = await convert(
            item(1, 1, child(1, 2, '(a) A')),
            item(3, 2, child(1, 4, 'A note'), child(1, 5, ''))
        );

        expect(outline(result)).toEqual([[1, ['a', undefined]], 2]);
        expect(yaml).toContain('Requirement "note" was listed');
    });
});

test('a childless requirement does not need an ID', async () => {
    const { result } = await convert(
        item(1, 1).replace(' mb-requirement-id-1', '')
    );

    expect(outline(result)).toEqual([1]);
});

test('a child of an empty requirement is an error', async () => {
    await expect(
        convert(item(1, 1, child(1, 2, ''), child(2, 3, '(a) Lost')))
    ).rejects.toThrow('Could not find parent requirement for ID 2');
});

test('children under the right requirement keep their order', async () => {
    const { yaml, result } = await convert(
        item(1, 1, child(1, 2, '(b) B'), child(1, 3, '(a) A'))
    );

    expect(outline(result)).toEqual([[1, ['b', 'a']]]);
    expect(yaml).not.toContain('WARNING');
});

test('an unknown parent is still an error', async () => {
    await expect(
        convert(item(1, 1, child(99, 2, '(a) Lost')))
    ).rejects.toThrow('Could not find parent requirement for ID 99');
});

test.each([
    ['an empty file', ''],
    ['plain text', 'Service unavailable'],
    ['an empty container', '<div></div>'],
    [
        'an empty requirement',
        '<div><div class="mb-requirement-item"><div></div></div></div>',
    ],
])('%s is an error', async (_name, html) => {
    await expect(convertPage(html)).rejects.toThrow('No requirements found in');
});
