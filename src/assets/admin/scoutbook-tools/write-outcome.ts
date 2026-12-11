/**
 * Reading Scoutbook's answer to a requirement write. Shared by Single Merit
 * Badge and Merit Badge Class.
 */
import type { ApiResponse } from './bridge-client';
import { findArray } from './merit-badge-signoff/setup-data';

export interface Outcome {
    ok: boolean;
    message: string;
    /** Don't send the rest: signed out, refused, a server error or no answer. */
    stop: boolean;
}

/** Scoutbook's own message in an answer, if it gave one. */
export function bodyMessage(body: unknown): string {
    if (typeof body === 'string') {
        return body.trim().slice(0, 200);
    }

    const record = body as Record<string, unknown> | null;
    // errorDesc says more than message, which can be just "Conflict"
    const message = record?.errorDesc || record?.message;

    return typeof message === 'string' ? message : '';
}

/**
 * Did one requirement save? Scoutbook gives each requirement a `status`
 * ("Success" or "Fail", with a `message`), and a 200 can still hold a
 * failure. Signed out, refused, a server error or no answer stops the run:
 * the rest would fail the same way, and a write with no answer may or may
 * not have been saved.
 */
export function readOutcome(response: ApiResponse, id: string): Outcome {
    const youths = findArray(response.body, item => Array.isArray(item.requirements)) || [];

    for (const youth of youths) {
        const item = (youth.requirements as Record<string, unknown>[]).find(
            row => String(row?.id) === String(id)
        );
        const status = String(item?.status ?? '');

        if (status) {
            return /^success$/i.test(status)
                ? { ok: true, message: '', stop: false }
                : {
                      ok: false,
                      message: String(item?.message || `Scoutbook said "${status}"`),
                      stop: false,
                  };
        }
    }

    if (response.ok) {
        return { ok: true, message: '', stop: false };
    }

    const status = response.status;
    const detail = bodyMessage(response.body);

    if (!status) {
        return {
            ok: false,
            message: `No answer from Scoutbook (${response.error || 'no answer'}), so it may or may not have saved`,
            stop: true,
        };
    }

    if (status === 401) {
        return { ok: false, message: 'Signed out of Scoutbook (status 401)', stop: true };
    }

    return {
        ok: false,
        message: `Scoutbook refused it (status ${status}${detail ? ': ' + detail : ''})`,
        stop: status === 403 || status >= 500,
    };
}
