# Conventions

These rules hold across most of the API. Exceptions are called out on the area pages.

## Identifiers

Using the wrong kind of ID is the most common mistake. The same person has several IDs.

| Name | Looks like | What it identifies | Used by |
|---|---|---|---|
| `organizationGuid` | UUID | A unit, district or council (also `orgGuid`, `organizationGUID`) | Almost every unit-scoped call |
| `personGuid` | UUID | A person (adult or youth) | `/persons/*`, sub-unit roster mappings |
| `userId` | integer, ~8 digits | A person's Scoutbook user account | **All advancement writes** and `/advancements/v2/youth/{userId}/…` reads. Also used as `leaderApprovedUserId`, `markedCompletedUserId` and `awardedUserId` for the leader doing the action. |
| `memberId` | integer, ~9 digits (the "BSA member ID") | A registered member | Bulk status reads (`userRequirements?memberId=`), counselor assignment, counselor classes, email recipients. The JWT and some responses carry it as a string. |
| `meritBadgeId`, `rankId`, `adventureId`, `awardId` | small integers | A catalog item | Paths and `id` fields in bodies |
| `versionId` | integer | One requirements version of a catalog item | Requirement reads and writes. **For merit badges, one numbering sequence is shared by all badges.** |
| requirement `id` | integer | One requirement row within one version | `requirements[].id` in write bodies |
| `subUnitId` | integer | A den or patrol | Sub-unit calls |
| `counselorClassId` | integer | A counselor's class | Class calls |

Notes:

- **Converting between kinds:** the unit roster (`GET /organizations/v2/units/{organizationGuid}/youths`) returns `userId`, `memberId` and `personGuid` together for each youth. Use it to translate.
- **Youth without a `userId`:** some roster rows have `userId: null`. Advancement cannot be written for them until they have a Scoutbook account (📚 scouts-cli).
- **Personal profile path:** `GET /persons/v2/{id}/personprofile` accepts either a `userId` or a `personGuid` (📚 both clients).
- **Rank IDs:**
  - 1–7: Scouts BSA ranks (Scout → Eagle), `programId` 2.
  - 8 Tiger, 9 Wolf, 10 Bear, 11 Webelos, 12 Arrow of Light, 13 Bobcat, 14 Lion: Cub Scouting, `programId` 1.
  - 15 Apprentice, 16 Ordinary, 17 Able, 18 Quartermaster: Sea Scouting, `programId` 5.
  - 19 Venturing, 20 Discovery, 21 Pathfinder, 22 Summit: Venturing, `programId` 4.
  - These were ✔ verified on 2026-12-08. Read them from `GET /advancements/v2/ranks` rather than hard-coding.

## Types and empty values

- **No `null`s in v1 responses.** v1 catalog responses use `""` for "no value", plus `{}` and `[]`. v2 responses and lookups use real `null`.
- **Stringly-typed v1 responses.** v1 catalog endpoints return numbers and booleans as strings: `"id": "3"`, `"required": "True"`, `"sortOrder": "1.0"`. v2 catalog endpoints use real JSON numbers and booleans at the top level, but **requirement rows are still strings** even on v2 (✔ verified on `/advancements/v2/ranks/1/requirements`). A youth's merit badge requirement rows are strings too, with `"True"`/`"False"` and `""` for unset (👀 seen signed in; see [youth-advancement.md](youth-advancement.md#merit-badge-requirement-records-)).
- **Field names are mostly camelCase.** Exceptions: some dashboards use PascalCase keys (`CampOuts`, `ServiceHours`), and `/persons/v2/{personGuid}/toolkits` returns `MemberId`, `SysAdmin` and similar.
- **Query flags are lowercase strings:** `includeParentRoles=true`, `completedActivities=true`, `summary=true`.

## Dates

- **Writes** use `YYYY-MM-DD` (the web app formats with `moment().format("YYYY-MM-DD")` or Luxon `toFormat("yyyy-MM-dd")`).
- **Reads** return `YYYY-MM-DD` for dates and ISO 8601 date-times for timestamps. Unset dates are `""` (v1) or `null` (v2).
- **The dates on an advancement record mean different things:**

| Field | Meaning |
|---|---|
| `dateStarted` | When the youth started |
| `dateCompleted` (requirements, merit badges, adventures) / `dateEarned` (ranks, awards) | When the work was done. This is the date that counts. |
| `markedCompletedDate` | The day someone entered the record. The app sends today. |
| `counselorApprovedDate` | Merit badge counselor sign-off |
| `leaderApprovedDate` | Unit leader approval |
| `awardedDate` / `dateAwarded` | Presented to the youth |

- **Version dates:** a version's validity is given by `versionEffectiveDt` and `versionExpiryDt`. An empty or null expiry means the version is current.

## Requirement trees

- **Flat with parent links:** requirement lists are flat. Children point at their parent through `parentRequirementId`.
- **Numbering:**
  - `listNumber` is the printed label and may have a trailing dot (`"4."`).
  - `requirementNumber` is a structured number such as `"4a"`.
  - `sortOrder` is a decimal string and **cannot be trusted for ordering** in some badges.
- **How many children are needed:** `childrenRequired` gives the number of children that must be done when a parent says "do N of the following".
- **Rows that are not requirements:** some rows are notes or resource links. They have no number, `required: "False"`, a `name` starting with `<strong>Note:` or containing `<a href=`, and `sortOrder` around `0.1`. The official app filters these out before building write bodies, and so should tools (📚 scouts-cli, betterScoutlook).
- **HTML:** `name` and `footer` may contain HTML.

## Advancement types and statuses

| Concept | Values |
|---|---|
| Path segment / body key | `ranks`, `meritBadges`, `awards`, `adventures` (also `ssElectives` for Sea Scout electives) |
| Singular form (some bodies) | `rank`, `meritBadge`, `award`, `adventure`. The app removes the trailing `s`. |
| Display form (`/advancements/unapprove`) | `Rank`, `Merit Badge`, `Award`, `Adventure` |
| Record status | `Started` → `Completed` → `Counselor Approved` (merit badges only) → `Leader Approved` → `Awarded` |
| `newStatus` when lowering a status | `Not Complete`, `Completed`, `Counselor Approved`, `Leader Approved` |
| Unit advancement tabs in the app | `bulkEntry`, `toApprove`, `toPurchase`, `toAward`, `awarded`, `history` |

## Errors

There are two error layers, and their codes are prefixed differently.

| Prefix | Layer | Example |
|---|---|---|
| `M` | The MuleSoft gateway: schema, auth, routing | `{"errorCode":"M401","message":"Unauthorized","errorDesc":"Missing JWT Token"}` |
| `C` | The backend service | `{"errorCode":"C404","message":"Not Found","errorDesc":"Organization not found, verify that the organizationGUID belongs to an existent organization - organizationGuid: …"}` |

Examples seen on 2026-12-08 ✔:

| Status | Body (abridged) | Cause |
|---|---|---|
| 400 | `M400` "Invalid value 'bogus' for query parameter status. bogus is not a valid enum value" | Bad enum in the query |
| 400 | `M400` "Required query parameter name not specified" | Missing required query parameter |
| 400 | `C400` "Invalid request - \"organizationGuid\" must be a valid GUID" | Malformed ID (the all-zero GUID counts as malformed) |
| 401 | `M401` "Missing JWT Token" | No token |
| 401 | `C401` "Missing authentication" | Backend-level auth on some routes (Stripe profile) |
| 404 | `C404` "Unable to find the versionId for the given meritBadgeId. - meritBadgeId: 3 - versionId: 999999" | Unknown version |
| 404 | `M404` `errorDesc` = the path | Unknown path under `/lookups` |
| 404 | plain text `No listener for endpoint: /x` | Unknown top-level path |

More error behavior:

- **Unknown paths elsewhere:** under `/advancements`, `/organizations`, `/persons`, `/commissioners`, `/registrations` and `/events`, an unknown path returns **401** without a token, because the auth check runs before routing.
- **Unknown query parameters:** 400 on the v1 catalog (📚 mmarseglia).
- **Other error codes the app handles** 📦:
  - `M503`: maintenance page.
  - Any code matching `.403`: "not authorized".
  - A body containing "Error validating JSON": a generic friendly error.
- **Shape of `errorDesc`:** it may be a string, an object (`{field: message}`), or the body may be an **array** of error objects.
- **Bulk writes and partial failure:** a bulk write that partly fails returns a non-2xx status whose body is a per-item result array. See [youth-advancement.md](youth-advancement.md#responses-from-bulk-writes).

## Versioned media type

Some calls send `Accept: application/json; version = 2`, and the auth host requires a `version=N` parameter (see [authentication.md](authentication.md)). The API itself mostly versions by path (`/advancements/…` vs `/advancements/v2/…`). Where both exist they usually return different shapes: v1 uses strings and one row per version, while v2 uses real types and nested `versions[]`.

## Pagination, caching and limits

- **Pagination:** nearly every list returns everything at once. The exceptions:
  - `POST /advancements/v2/activities` and `POST /advancements/advancementHistory?perPage=` take `?page=&perPage=` in the query.
  - `POST /advancements/v2/meritBadges/counselors/search` takes `pagination: {perPage, currentPage}` in the **body**, and answers `{records, pagination: {perPage, currentPage, totalRecords}}`. The web app asks for 100 per page. See [merit-badge-counselors.md](merit-badge-counselors.md).
- **Rate limits:** no rate-limit headers were observed on api.scouting.org, and no client reports throttling there. jadamsowers/troop-velocity-tracker maps 429 to "rate limited" just in case, and hexapax/scout-quest waits about 800 ms (with jitter) between calls 📚. Sign-in is a different matter: see [authentication.md](authentication.md#what-other-community-projects-report-). Serialize bulk work and pause between calls.
- **Server-side caching of lists** 📚: scouting-commons reports that some list endpoints ignore their query filters unless the request sends `Cache-Control: no-cache`. If a filtered read returns unfiltered or stale data, add that header.
- **`swCache=true`:** a hint for the web app's own service worker. The server ignores it.
- **Correlation ID:** responses carry `x-correlation-id`. Log it when something fails.

## Images

Catalog responses include CloudFront image URLs:

| Item | URL pattern |
|---|---|
| Merit badges | `https://d1kn0x9vzr5n76.cloudfront.net/images/meritbadges/{id}_{50\|100\|200}.png` |
| Adventures | URLs carry the adventure ID and name (`…/images/adventures/4_305_adventure_TeamTiger_100.png`) |
