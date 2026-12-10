/**
 * Builds a requirement tree from the flat rows of
 * GET /advancements/meritBadges/{badgeId}/requirements, in the same order
 * and numbering as the YAML downloader (src/utils/requirement-order.ts).
 */
import {
    listNumberToRequirement,
    sortSiblings,
} from '../../../../utils/requirement-order';

export interface ApiRequirementRow {
    id: string;
    name: string;
    listNumber: string;
    sortOrder: string;
    parentRequirementId: string;
    childrenRequired?: string;
    required?: string;
}

export interface RequirementNode {
    /** The API's requirement id, used when signing off. */
    id: string;
    /** The full number, such as "4", "4a" or "4a(1)"; "" for a note. */
    label: string;
    /**
     * Where it sits: the parent's number plus any options on the way, such
     * as "6 (Option A—Beef Cattle)". "" at the top level. Options reuse
     * numbers, so group and label together tell requirements apart.
     */
    group: string;
    /** Plain text, without HTML. */
    text: string;
    /** How many children must be done, when the parent says "do N of". */
    childrenRequired: number;
    children: RequirementNode[];
    note: boolean;
}

const ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    hellip: '…',
    ldquo: '“',
    lsquo: '‘',
    lt: '<',
    mdash: '—',
    nbsp: ' ',
    ndash: '–',
    quot: '"',
    rdquo: '”',
    rsquo: '’',
};

/** HTML to one line of plain text. */
export function plainText(html: string): string {
    return String(html || '')
        .replace(/<(br|\/p|\/li|\/div)\b[^>]*>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
            if (code[0] === '#') {
                const value =
                    code[1].toLowerCase() === 'x'
                        ? parseInt(code.slice(2), 16)
                        : parseInt(code.slice(1), 10);

                return String.fromCodePoint(value);
            }

            return ENTITIES[code.toLowerCase()] ?? entity;
        })
        .replace(/\s+/g, ' ')
        .trim();
}

/** "Option A—Beef Cattle. Do ALL of the following:" → "Option A—Beef Cattle" */
function optionName(text: string): string {
    const name = text.split(/[.:]/)[0].trim();

    return name.length > 40 ? name.slice(0, 39).trim() + '…' : name;
}

function groupOf(parentLabel: string, options: string[]): string {
    const where = options.length ? `(${options.join(', ')})` : '';

    return [parentLabel, where].filter(Boolean).join(' ');
}

/** "4" + "a" → "4a"; "4a" + 1 → "4a(1)"; "5" + 1 → "5(1)". */
function joinLabel(parent: string, part: string, depth: number): string {
    if (!parent) {
        return part;
    }

    const sameKind =
        /\d/.test(parent.slice(-1)) === /\d/.test(part.charAt(0));

    return depth === 1 && !sameKind ? parent + part : `${parent}(${part})`;
}

export function buildRequirementTree(rows: ApiRequirementRow[]): RequirementNode[] {
    const ids = new Set(rows.map(row => row.id));
    const childrenOf = new Map<string, ApiRequirementRow[]>();

    // A row whose parent is missing is shown at the top level
    for (const row of rows) {
        const parent = ids.has(row.parentRequirementId) ? row.parentRequirementId : '';
        childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), row]);
    }

    function build(
        parentId: string,
        parentLabel: string,
        parentPart: string | number | undefined,
        depth: number,
        options: string[]
    ): RequirementNode[] {
        const result: RequirementNode[] = [];

        for (const row of sortSiblings(childrenOf.get(parentId) ?? [])) {
            const part = listNumberToRequirement(row.listNumber || '', parentPart);
            const text = plainText(row.name);
            const hasChildren = childrenOf.has(row.id);

            if (part === undefined && !text && hasChildren) {
                // A parent with no number or text: its children move up
                result.push(...build(row.id, parentLabel, parentPart, depth, options));
                continue;
            }

            if (part === undefined) {
                // A note; one with children is an option, like "Option A—Beef Cattle"
                result.push({
                    id: row.id,
                    label: '',
                    group: groupOf(parentLabel, options),
                    text,
                    childrenRequired: Number(row.childrenRequired) || 0,
                    // Like the YAML downloader, a note passes no number down,
                    // so "(6)" under requirement 6 isn't read as a repeat of "6"
                    children: hasChildren
                        ? build(row.id, parentLabel, undefined, depth, [
                              ...options,
                              optionName(text),
                          ])
                        : [],
                    note: true,
                });
                continue;
            }

            const label = joinLabel(parentLabel, String(part), depth);
            result.push({
                id: row.id,
                label,
                group: groupOf(parentLabel, options),
                text,
                childrenRequired: Number(row.childrenRequired) || 0,
                children: hasChildren
                    ? build(row.id, label, part, depth + 1, options)
                    : [],
                note: false,
            });
        }

        return result;
    }

    return build('', '', undefined, 0, []);
}

/** Numbered requirements with no numbered children: the grid's columns. */
export function leafRequirements(nodes: RequirementNode[]): RequirementNode[] {
    return nodes.flatMap(node => {
        const leaves = leafRequirements(node.children);

        if (node.note) {
            return leaves;
        }

        return leaves.length ? leaves : [node];
    });
}

/** Every node in display order, with its depth, for a text listing. */
export function flattenRequirements(
    nodes: RequirementNode[],
    depth = 0
): { node: RequirementNode; depth: number }[] {
    return nodes.flatMap(node => [
        { node, depth },
        ...flattenRequirements(node.children, depth + 1),
    ]);
}
