/**
 * Describes a response body by its field names and types only, never its
 * values, so a user can share it without sharing anyone's details. Uses the
 * notation of docs/api.scouting.org/public-response-shapes.md:
 *
 * - `string(number)`, `string(bool)`: a string holding a number or a boolean.
 * - `empty-string`: always `""`.
 * - `"...N items"`: an array of N entries; the shapes of all entries are
 *   merged into the one shown.
 *
 * Types seen together are joined with `|`, such as `string | null`. Keys made
 * of digits or shaped like a GUID become `<id>`, because some responses use
 * IDs as keys.
 */

interface Shape {
    prims: Set<string>;
    object?: Map<string, Shape>;
    array?: { item: Shape | null; count: number };
}

const MAX_DEPTH = 12;
const PRIM_ORDER = [
    'string',
    'string(number)',
    'string(bool)',
    'empty-string',
    'number',
    'boolean',
    'null',
    'undefined',
    '...',
];
const ID_KEY = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const empty = (): Shape => ({ prims: new Set() });

function stringKind(value: string): string {
    if (value === '') {
        return 'empty-string';
    }

    if (/^-?\d+(\.\d+)?$/.test(value)) {
        return 'string(number)';
    }

    if (/^(true|false)$/i.test(value)) {
        return 'string(bool)';
    }

    return 'string';
}

function add(shape: Shape, value: unknown, depth: number) {
    if (depth > MAX_DEPTH) {
        shape.prims.add('...');
    } else if (Array.isArray(value)) {
        shape.array = shape.array || { item: null, count: 0 };
        shape.array.count = Math.max(shape.array.count, value.length);

        for (const item of value) {
            shape.array.item = shape.array.item || empty();
            add(shape.array.item, item, depth + 1);
        }
    } else if (value && typeof value === 'object') {
        shape.object = shape.object || new Map();

        for (const [rawKey, item] of Object.entries(value)) {
            const key = ID_KEY.test(rawKey) ? '<id>' : rawKey;
            let child = shape.object.get(key);

            if (!child) {
                child = empty();
                shape.object.set(key, child);
            }

            add(child, item, depth + 1);
        }
    } else if (value === null) {
        shape.prims.add('null');
    } else if (typeof value === 'string') {
        shape.prims.add(stringKind(value));
    } else {
        shape.prims.add(typeof value);
    }
}

function primText(prims: Set<string>): string[] {
    const kinds = new Set(prims);

    if (kinds.has('string(number)') && kinds.has('string(bool)')) {
        kinds.add('string');
    }

    if (kinds.has('string')) {
        kinds.delete('string(number)');
        kinds.delete('string(bool)');
        kinds.delete('empty-string');
    }

    return PRIM_ORDER.filter(kind => kinds.has(kind));
}

function render(shape: Shape, indent: string): string {
    const parts: string[] = [];
    const inner = indent + '  ';

    if (shape.object) {
        const lines = [...shape.object].map(
            ([key, child]) => `${inner}${JSON.stringify(key)}: ${render(child, inner)}`
        );

        parts.push(lines.length ? `{\n${lines.join(',\n')}\n${indent}}` : '{}');
    }

    if (shape.array) {
        const { item, count } = shape.array;

        if (!item) {
            parts.push('[]');
        } else {
            const more = count > 1 ? `,\n${inner}"...${count} items"` : '';
            parts.push(`[\n${inner}${render(item, inner)}${more}\n${indent}]`);
        }
    }

    for (const kind of primText(shape.prims)) {
        parts.push(JSON.stringify(kind));
    }

    return parts.join(' | ') || '"unknown"';
}

/** The shape of a value as indented text, without any of its values. */
export function shapeOf(value: unknown): string {
    const shape = empty();
    add(shape, value, 0);

    return render(shape, '');
}
