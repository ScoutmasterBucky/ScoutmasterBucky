import type { ApiResponse } from './bridge-client';

/** "status 403", or the bridge's error, for messages. */
export function why(response: ApiResponse | null): string {
    if (!response) {
        return 'your sign-in has no person ID';
    }

    return response.status
        ? `status ${response.status}`
        : response.error || 'no answer';
}

/** "1 Scout", "2 Scouts". */
export const plural = (count: number, one: string, many = one + 's') =>
    `${count} ${count === 1 ? one : many}`;
