// How Scouting America API requirement rows are numbered and ordered. Shared
// by the YAML downloader (requirements-from-api.ts) and Scoutbook Tools in the
// browser, so it must not use Node modules.

/** The fields of an API requirement row that ordering looks at. */
export interface OrderedRow {
    listNumber: string;
    sortOrder: string;
}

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
export function sortSiblings<T extends OrderedRow>(rows: T[]): T[] {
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
    const sortOrderOf = (row: T) =>
        row.sortOrder ? parseFloat(row.sortOrder) : -Infinity;
    let ordered: T[];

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
