# Advancement catalog (public)

Definitions of merit badges, ranks, Cub Scout adventures, awards and Sea Scout electives, with their requirements. Everything on this page is **public**: no token is needed. Every endpoint here was ✔ verified on 2026-12-08. [public-response-shapes.md](public-response-shapes.md) lists the full field types for each one.

## Endpoint summary

| Method | Path | Returns | Count (2026-12-08) |
|---|---|---|---|
| GET | `/advancements/v2/meritBadges?status=active\|inactive\|all` | `{meritBadges:[…]}` with nested `versions[]`; default `active` | 144 active, 132 inactive, 150 all |
| GET | `/advancements/v2/meritBadges/{meritBadgeId}` | one badge (v2 shape) | |
| GET | `/advancements/meritBadges` | `{meritBadges:[…]}` v1, string-typed values | 143 |
| GET | `/advancements/meritBadges/{meritBadgeId}/requirements[?versionId=]` | badge header + flat `requirements[]` (strings) | |
| GET | `/advancements/v2/ranks` | bare array of 22 ranks with nested `versions[]` | 22 |
| GET | `/advancements/v2/ranks/{rankId}` | one rank | |
| GET | `/advancements/v2/ranks/{rankId}/requirements[?versionId=]` | `{rankInformation, requirements[]}` | |
| GET | `/advancements/ranks[?programId=&status=&version=&id=]` | `{ranks:[…]}` v1 (strings) | |
| GET | `/advancements/ranks/{rankId}/requirements` | v1 rank requirements | |
| GET | `/advancements/v2/adventures` | `{adventures:[…]}` with nested `versions[]` | 148 |
| GET | `/advancements/adventures` | v1, **one row per adventure version** | 301 rows / 186 ids |
| GET | `/advancements/adventures/{adventureId}/requirements[?versionId=]` | adventure + `requirements[]` | |
| GET | `/advancements/awards` | `{awards:[…]}` v1 | 352 |
| GET | `/advancements/awards/{awardId}` | one award | |
| GET | `/advancements/awards/{awardId}/requirements[?versionId=]` | award + `requirements[]` | |
| GET | `/advancements/ssElectives` | Sea Scout electives (bare array) | |
| GET | `/advancements/{type}/{id}/requirements[?versionId=]` | generic form used by the web app (`type` = `meritBadges`, `ranks`, `awards`, `adventures`) | |
| GET | `/lookups/advancements/akelaMeritBadges` | Map between my.scouting.org merit badge IDs and Scoutbook IDs | 230 |
| GET | `/lookups/advancements/meritBadgeCategories` | categories | |

These are **not public** 🔒: `/advancements/v2/meritBadges/{id}/requirements` and `/advancements/v2/awards`. Use the v1 paths instead.

## Merit badges

### List (v2) ✔

```
GET https://api.scouting.org/advancements/v2/meritBadges?status=all
```

`status` must be `active` (the default), `inactive` or `all`. Anything else returns `M400 … is not a valid enum value`.

Each badge has:

| Field | Type | Notes |
|---|---|---|
| `id` | number | `meritBadgeId` |
| `categoryId`, `category` | number, string | |
| `bsaNumber` | string | Supply-catalog style number |
| `name`, `shortName`, `description` | string | |
| `eagleRequired`, `centennial` | boolean | |
| `dateCreated`, `dateDiscontinued`, `lastUpdated` | string | Date or `""` |
| `worksheetDOC`, `worksheetPDF`, `pageURL`, `bsaRequirements` | string | Links, often to third-party sites |
| `bsaPamphletNumber`, `bsaPamphletEdition`, `bsaPamphletImage`, `bsaEmblemNumber`, `bsaEmblemImage` | string | |
| `sku`, `price`, `priceLastUpdated` | string | Scout Shop data |
| `imageUrl50`, `imageUrl100`, `imageUrl200` | string | CloudFront images |
| `adminNotes`, `searchKeywords`, `image` | string | `adminNotes` is internal staff text. Don't display it. |
| `versions[]` | array | Each version has `versionId`, `version` (year), `versionEffectiveDt`, `versionExpiryDt`, `expiredDate`. **All of these are strings.** |

### Requirements (v1) ✔

```
GET https://api.scouting.org/advancements/meritBadges/{meritBadgeId}/requirements?versionId={versionId}
```

- **Default version:** without `versionId` the server returns its default (current) version.
- **Unknown version:** an unknown `versionId` returns `404 C404 "Unable to find the versionId for the given meritBadgeId."`.

Header fields:

| Field | Notes |
|---|---|
| `meritBadgeId`, `meritBadgeName` | |
| `version`, `versionId` | |
| `versionEffectiveDt`, `versionExpiryDt` | |
| `eagleRequired` | `"True"` / `"False"` |
| `imageUrl50/100/200` | |

Fields on each `requirements[]` row (all strings):

| Field | Notes |
|---|---|
| `id` | The requirement ID used in write bodies |
| `name` | Text, may contain HTML |
| `listNumber` | Printed label, e.g. `"4."` |
| `requirementNumber` | e.g. `"4a"` |
| `sortOrder` | Decimal string; unreliable for ordering |
| `parentRequirementId` | Links to the parent row |
| `childrenRequired` | How many children must be done |
| `required` | `"True"` / `"False"` |
| `counselorApproval` | `"True"` / `"False"` |
| `daysRequired` | |
| `footer` | |

This repository's `download-updates.ts` already reads the merit badge catalog from `https://api.scouting.org/advancements`. Its working files and source-data error report are written to `download/scouting-api/`, which git ignores.

### Akela ↔ Scoutbook mapping ✔

`GET /lookups/advancements/akelaMeritBadges` returns rows of `{id, short, long, effectiveDt, expiryDt, akImage, scoutbookId, sbImage}`. `id` is the my.scouting.org ("Akela") merit badge ID and `scoutbookId` is the `meritBadgeId` used everywhere else. Counselor class objects use the Scoutbook ID under the name `scoutbookId`.

## Ranks

- **List:** `GET /advancements/v2/ranks` ✔ returns a bare array. The rank IDs are listed in [conventions.md](conventions.md#identifiers). Each rank has `id`, `name`, `short`, `reallyShort`, `level`, `image`, `programId`, `program`, `searchKeywords`, `lds`, `sku`, `price`, `priceLastUpdated`, `scoutNet` and `versions[]`. Each version carries its own `versionId`, `version`, header and footer HTML, and images.
- **Requirements:** `GET /advancements/v2/ranks/{rankId}/requirements?versionId=` ✔ returns `{rankInformation, requirements[]}`.
  - `rankInformation` mixes real numbers (`rankId`) with strings.
  - Requirement rows are strings and add rank-specific fields: `short`, `videoExternalURLId`, `previousRankRequired`, `monthsSinceLastRankRequired`, `eagleMBRequired`, `totalMBRequired`, `serviceHoursRequired`, `disabledOnQuickEntry`, `linkedAdventureId`, `linkedAwardId`, `electiveAdventure` (boolean), `linkedElectiveAdventures` (array), `requiresSSElective` (boolean), `ssElectives` (array).
- **v1 list filters:** the v1 list `GET /advancements/ranks` accepts `programId`, `status`, `version` and `id` (📚 mmarseglia). It returned all ranks in a quick test with `programId=1`, so filter on the client side.

## Adventures (Cub Scouts)

- **v2 list:** `GET /advancements/v2/adventures` ✔ returns 148 adventures. Each has `id`, `rankId`, `rank`, `name`, `nameShort`, `skuName`, `required`, `expiryDt`, `sortOrder`, Scout Shop fields, `pageUrl`, `imageUrl100/200/300` and `versions[]`.
- **v1 list:** `GET /advancements/adventures` ✔ returns **one row per version**, with `versionId`, `version`, `header` and `footer` on each row. Old and new versions of the same adventure both appear. Deduplicate by `id`, keeping the newest version.
  - `?rankId=` is accepted but ignored (📚 scouts-cli, ✔ seen).
- **Requirements:** `GET /advancements/adventures/{adventureId}/requirements?versionId=` ✔.
  - Requirement rows include `childRequirements[]` for nested items (📚 betterScoutlook).
  - Rows that are resource links or notes have no number and `sortOrder` 0.1. Skip them.

## Awards

- **List:** `GET /advancements/awards` ✔ returns 352 awards with `id`, `name`, `short`, `category`, `itemNumber`, `rankId`, `rank`, `unitTypeId`, `unitType`, `program`, `adultAward`, `showOnEvents`, `showOnQuickEntry`, `activeDate`, `expiredDate`, images and `versions`. Many are council or one-time recognitions.
- **One award and its requirements:** `GET /advancements/awards/{awardId}` and `/advancements/awards/{awardId}/requirements` ✔.
- **Not public:** `/advancements/v2/awards` 🔒.

## Sea Scout electives

`GET /advancements/ssElectives` ✔ returns a bare array of `{ssElectiveId, ssName, imageUrl050, …}`.

## Using the catalog in tools

- **Caching:** the catalog changes a few times a year. Cache it on the Scoutmaster Bucky server; the site already downloads it for its merit badge pages.
- **Which version a youth is on:** a youth's own record says which `versionId` they are working on. For any write, read that version's requirement IDs, because requirement IDs differ between versions. See [youth-advancement.md](youth-advancement.md).
- **Checking a version for a class:** before a class signoff, confirm that each selected requirement ID belongs to the `versionId` you are writing. The server rejects mismatches per requirement (see [youth-advancement.md](youth-advancement.md#responses-from-bulk-writes)).
