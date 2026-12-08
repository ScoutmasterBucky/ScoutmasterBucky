// Picks which version of a merit badge's requirements to show first and how to
// describe each one. The expiration dates come from versions.yaml, which the
// download writes from the Scouting America API.
import { DateTime } from 'luxon';

export interface VersionDates {
    year: number;
    expires?: string;
}

export type VersionStatus = 'current' | 'past' | 'upcoming';

export interface DescribedVersion<T extends VersionDates> {
    version: T;
    // January 1 of its year
    effective: string;
    // The one shown when the page loads
    isDefault: boolean;
    status: VersionStatus;
}

const ZONE = 'America/Chicago';

function today() {
    return DateTime.now().setZone(ZONE).toISODate()!;
}

// A version starts January 1 of its year. The API's effective date is often
// months earlier, such as October 2024 for most 2025 versions, so it isn't
// used.
function effectiveDate(version: VersionDates) {
    return `${version.year}-01-01`;
}

// Newest first. The default is the newest version already in effect, or the
// oldest one when none has started yet. It's only "current" while it hasn't
// expired, so a discontinued badge's last version counts as past.
export function describeVersions<T extends VersionDates>(
    versions: T[],
    now = today()
): DescribedVersion<T>[] {
    const sorted = versions.toSorted((a, b) => b.year - a.year);
    const chosen =
        sorted.find(version => effectiveDate(version) <= now) ?? sorted.at(-1);

    return sorted.map(version => {
        let status: VersionStatus = 'past';

        if (effectiveDate(version) > now) {
            status = 'upcoming';
        } else if (
            version === chosen &&
            !(version.expires && version.expires < now)
        ) {
            status = 'current';
        }

        return {
            version,
            effective: effectiveDate(version),
            isDefault: version === chosen,
            status,
        };
    });
}
