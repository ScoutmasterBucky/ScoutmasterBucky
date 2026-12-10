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
import {
    listNumberToRequirement,
    sortSiblings,
} from './src/utils/requirement-order.ts';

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
