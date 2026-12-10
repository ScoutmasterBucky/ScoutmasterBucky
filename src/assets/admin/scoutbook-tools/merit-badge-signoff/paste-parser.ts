/**
 * Reads the "link to youth" paste box: last names and member IDs, in either
 * order, separated by tabs, newlines, commas or spaces. Last names may have
 * several words ("Van Buren").
 *
 * When at least half the lines hold both a name and an ID, each line is read
 * on its own, so rows pasted from a spreadsheet work in either column order,
 * and a header row is only reported. Otherwise the whole paste is read as one
 * sequence, so "Smith 123 Jones 456" and a single column of alternating names
 * and IDs work too.
 */

export interface PastedScout {
    memberId: string;
    lastName: string;
}

export interface PasteProblem {
    /** The text that couldn't be read, or the repeated member ID. */
    text: string;
    reason: string;
}

export interface PasteResult {
    scouts: PastedScout[];
    problems: PasteProblem[];
}

/** Member IDs are all digits; real ones are 7 to 10 digits long. */
export const MEMBER_ID = /^\d{5,12}$/;

interface Run {
    id: boolean;
    text: string;
}

/** Splits text into runs: one per member ID, and one per stretch of name words. */
function runs(text: string): Run[] {
    const result: Run[] = [];

    for (const token of text.split(/[\s,;]+/)) {
        const word = token.trim();

        if (!word) {
            continue;
        }

        const id = MEMBER_ID.test(word);
        const last = result[result.length - 1];

        if (!id && last && !last.id) {
            last.text += ' ' + word;
        } else {
            result.push({ id, text: word });
        }
    }

    return result;
}

/** Pairs alternating name and ID runs; leftovers become problems. */
function pair(list: Run[], result: PasteResult) {
    let i = 0;

    while (i < list.length) {
        const first = list[i];
        const second = list[i + 1];

        if (second && first.id !== second.id) {
            const id = first.id ? first : second;
            const name = first.id ? second : first;

            result.scouts.push({ memberId: id.text, lastName: name.text });
            i += 2;
        } else {
            result.problems.push({
                text: first.text,
                reason: first.id
                    ? 'A member ID without a last name'
                    : 'A name without a member ID',
            });
            i += 1;
        }
    }
}

export function parseScouts(text: string): PasteResult {
    const lines = String(text || '')
        .split(/\r\n?|\n/)
        .map(line => runs(line))
        .filter(line => line.length);
    const result: PasteResult = { scouts: [], problems: [] };
    const pairedLines = lines.filter(
        line => line.some(run => run.id) && line.some(run => !run.id)
    ).length;
    // A header row or a stray line doesn't stop line-by-line reading
    const perLine = lines.length > 1 && pairedLines * 2 >= lines.length;

    if (perLine) {
        for (const line of lines) {
            pair(line, result);
        }
    } else {
        pair(runs(String(text || '')), result);
    }

    // The same member ID twice: keep the first
    const seen = new Set<string>();

    result.scouts = result.scouts.filter(scout => {
        if (seen.has(scout.memberId)) {
            result.problems.push({
                text: `${scout.lastName} ${scout.memberId}`,
                reason: 'Listed more than once',
            });

            return false;
        }

        seen.add(scout.memberId);

        return true;
    });

    return result;
}
