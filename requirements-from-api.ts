// Turns one version of a merit badge's requirements from the Scouting America
// API into the YAML used in src/data/merit-badges/*/requirements-YYYY.yaml.
// The text goes through the same cleanup as html-to-requirements-yaml.ts.
//
// Each generated file starts with a line like this:
//
//     # AUTO: Generated from Scouting America API version 464, hash 0123456789ab
//
// The hash is of the generated requirements, before any hand edits. When the
// download finds the same hash in the existing file, nothing upstream changed,
// so the file (and any hand edits) is left alone.

import { createHash } from 'node:crypto';
import { parseHTML } from 'linkedom';
import {
    ProcessingFile,
    addRequirement,
    keepComments,
    removeEmptyLinks,
    requirementsYamlBody,
} from './html-to-requirements-yaml.ts';

export interface ApiRequirement {
    id: string;
    name: string;
    listNumber: string;
    sortOrder: string;
    parentRequirementId: string;
    footer: string;
}

export interface ApiRequirementsVersion {
    meritBadgeId: string;
    meritBadgeName: string;
    version: string;
    versionId: string;
    versionEffectiveDt: string;
    versionExpiryDt: string;
    requirements: ApiRequirement[];
}

const HASH_PATTERN = /^# AUTO: Generated from Scouting America API .*hash ([0-9a-f]+)/m;

// "1." -> 1, "(a)" -> "a", "A.)" -> "A", "" -> undefined. Some list numbers
// repeat their parent's number, like "(5)(a)" under "(5)", so that part is
// dropped to leave "a".
export function listNumberToRequirement(
    listNumber: string,
    parent?: string | number
): string | number | undefined {
    let cleaned = listNumber.replace(/[().\s]/g, '');
    const prefix = parent === undefined ? '' : String(parent);

    // Only when the rest switches between digits and letters, so "10" under
    // "1" stays "10"
    if (
        prefix &&
        cleaned.startsWith(prefix) &&
        /^\d$/.test(prefix.slice(-1)) !== /^\d$/.test(cleaned.charAt(prefix.length))
    ) {
        cleaned = cleaned.slice(prefix.length);
    }

    if (!cleaned) {
        return undefined;
    }

    return /^\d+$/.test(cleaned) ? parseInt(cleaned, 10) : cleaned;
}

const ROMAN: Record<string, number> = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
    vii: 7,
    viii: 8,
    ix: 9,
    x: 10,
    xi: 11,
    xii: 12,
};

// "(8a)" -> [8, 1], "(iii)" -> [3] when the siblings use roman numerals
function listNumberKey(listNumber: string, roman: boolean) {
    const cleaned = listNumber.replace(/[().\s]/g, '').toLowerCase();

    if (!cleaned) {
        return undefined;
    }

    return cleaned.match(/\d+|[a-z]+/g)!.map(token => {
        if (/\d/.test(token)) {
            return Number(token);
        }

        if (roman && ROMAN[token]) {
            return ROMAN[token];
        }

        return token.length === 1 ? token.charCodeAt(0) - 96 : 0;
    });
}

function compareKeys(a: number[], b: number[]) {
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
        const diff = (a[i] ?? -Infinity) - (b[i] ?? -Infinity);

        if (diff) {
            return diff;
        }
    }

    return 0;
}

// The API's order isn't the display order, so siblings get sorted.
//
// Numbered requirements go in the order of their list numbers when those are
// all different. Otherwise they go by sortOrder, a decimal number where
// "1.201" < "1.202" < ... < "1.21" (1.210) and "3.09" < "3.1" (3.10). Old
// versions have typos in sortOrder, which is why list numbers come first.
//
// A note (no list number) goes where its sortOrder puts it among the others.
// Without a sortOrder it goes first, as scouting.org shows it, unless no
// sibling has one: then it stays after whatever came before it in the API's
// list.
function sortSiblings(rows: ApiRequirement[]) {
    const roman = rows.some(row =>
        /^(ii|iii|iv|vi|vii|viii)$/i.test(row.listNumber.replace(/[().\s]/g, ''))
    );
    const keyOf = new Map(
        rows.map(row => [row, listNumberKey(row.listNumber, roman)])
    );
    const numbered = rows.filter(row => keyOf.get(row));
    const notes = rows.filter(row => !keyOf.get(row));
    const distinct =
        new Set(numbered.map(row => JSON.stringify(keyOf.get(row)))).size ===
        numbered.length;
    const anySortOrder = rows.some(row => row.sortOrder);
    const sortOrderOf = (row: ApiRequirement) =>
        row.sortOrder ? parseFloat(row.sortOrder) : -Infinity;
    let ordered: ApiRequirement[];

    if (distinct) {
        ordered = numbered.sort((a, b) =>
            compareKeys(keyOf.get(a)!, keyOf.get(b)!)
        );
    } else {
        ordered = numbered.sort((a, b) => sortOrderOf(a) - sortOrderOf(b));
    }

    let atFront = 0;

    for (const note of notes.sort((a, b) => sortOrderOf(a) - sortOrderOf(b))) {
        let index: number;

        if (note.sortOrder) {
            // Notes are placed in sortOrder, so one placed earlier stays first
            index = ordered.findIndex(
                row =>
                    row.sortOrder &&
                    !notes.includes(row) &&
                    sortOrderOf(row) > sortOrderOf(note)
            );

            if (index < 0) {
                index = ordered.length;
            }
        } else if (anySortOrder) {
            index = atFront;
            atFront += 1;
        } else {
            const before = rows[rows.indexOf(note) - 1];
            index = before ? ordered.indexOf(before) + 1 : 0;
        }

        ordered.splice(index, 0, note);
    }

    return ordered;
}

// A browser closes an open link when another one starts. linkedom nests them
// instead, so close them here.
function closeOpenLinks(html: string): string {
    let open = false;
    const result = html.replace(/<a\b|<\/a\s*>/gi, tag => {
        if (tag.toLowerCase().startsWith('</')) {
            const wasOpen = open;
            open = false;

            return wasOpen ? tag : '';
        }

        const close = open ? '</a>' : '';
        open = true;

        return close + tag;
    });

    return open ? `${result}</a>` : result;
}

// Parses the HTML the way a browser would, so it matches what scouting.org
// shows. The API has things like `href="x"Target="_blank"`, links that never
// close, and made-up tags like `<NOTE:>` that a browser hides. scouting.org
// also drops the <details> around resources and doesn't underline.
function normalizeHtml(html: string): string {
    const { document } = parseHTML(
        `<!DOCTYPE html><html><body><div id="wrapper">${closeOpenLinks(
            html.replace(/<\/?[a-z]+:>/gi, '')
        )}</div></body></html>`
    );
    const wrapper = document.getElementById('wrapper')!;
    removeEmptyLinks(wrapper);

    for (const element of wrapper.querySelectorAll('details, summary, u')) {
        while (element.firstChild) {
            element.parentNode!.insertBefore(element.firstChild, element);
        }

        element.remove();
    }

    for (const element of wrapper.querySelectorAll('p')) {
        if (!element.innerHTML.trim()) {
            element.remove();
        }
    }

    // Lowercase attribute names and encode link addresses like scouting.org
    // does, keeping the attributes in their original order
    for (const element of wrapper.querySelectorAll('*')) {
        const before = [...element.attributes].map(
            ({ name, value }) => [name, value] as const
        );
        const after = before.map(([name, value]) => {
            const lower = name.toLowerCase();

            if (element.tagName === 'A' && lower === 'href') {
                value = value
                    .trim()
                    .replace(/ /g, '%20')
                    .replace(/\[/g, '%5B')
                    .replace(/\]/g, '%5D');
            }

            return [lower, value] as const;
        });

        if (JSON.stringify(before) !== JSON.stringify(after)) {
            for (const [name] of before) {
                element.removeAttribute(name);
            }

            // linkedom puts each new attribute first, so add them backwards
            for (const [name, value] of after.toReversed()) {
                element.setAttribute(name, value);
            }
        }
    }

    return wrapper.innerHTML.trim();
}

export function existingHash(yaml: string | null): string | undefined {
    return yaml?.match(HASH_PATTERN)?.[1];
}

export function apiRequirementsToYaml(
    api: ApiRequirementsVersion,
    existingYaml: string | null,
    label: string
): { yaml: string; hash: string } {
    const processingFile = new ProcessingFile(label);

    if (existingYaml) {
        keepComments(processingFile, existingYaml);
    }

    const handWrittenComments = processingFile.comments.length;
    const rows = api.requirements;
    const ids = new Set(rows.map(row => row.id));
    const childrenOf = new Map<string, ApiRequirement[]>();

    // The rows are flat and already in display order. A row whose parent is
    // missing is shown at the top level.
    for (const row of rows) {
        const parent = ids.has(row.parentRequirementId)
            ? row.parentRequirementId
            : '';
        childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), row]);
    }

    // Older versions repeat one footer on every row. That's a footnote for
    // the whole version, so it goes at the end. Otherwise a footer belongs to
    // its own requirement.
    const footers = rows.map(row => row.footer.trim());
    const sharedFooter =
        footers[0] && footers.every(footer => footer === footers[0])
            ? footers[0]
            : '';
    const result: any[] = [];

    function add(
        dest: any[],
        parentId: string,
        depth: number,
        parentRequirement?: string | number
    ) {
        for (const row of sortSiblings(childrenOf.get(parentId) ?? [])) {
            let html = row.name;
            const footer = row.footer.trim();

            if (footer && !sharedFooter) {
                html += `<br>${footer}`;
            }

            const item = addRequirement(
                processingFile,
                dest,
                depth,
                listNumberToRequirement(row.listNumber, parentRequirement),
                normalizeHtml(html)
            );

            if (!childrenOf.has(row.id)) {
                continue;
            }

            if (item) {
                item.children = [];
                add(item.children, row.id, depth + 2, item.requirement);
            } else {
                // A parent with no text, so its children move up a level
                add(dest, row.id, depth, parentRequirement);
            }
        }
    }

    // Depth of 1 is the inside of the top-level array, same as the HTML
    // converter
    add(result, '', 1);

    if (sharedFooter) {
        addRequirement(
            processingFile,
            result,
            1,
            undefined,
            normalizeHtml(sharedFooter)
        );
    }

    const body = requirementsYamlBody(result);
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 12);
    processingFile.comments.splice(
        handWrittenComments,
        0,
        `# AUTO: Generated from Scouting America API version ${api.versionId}, hash ${hash}`
    );

    return { yaml: processingFile.getComments() + body, hash };
}
