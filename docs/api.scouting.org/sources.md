# Sources and method

Where each fact in these pages came from, and how it was checked. Research was done on 2026-12-08. Checks signed in as a merit badge counselor followed from 2026-12-10 to 2026-12-14.

## Ground rules followed

- **No sign-in during the research.** Nothing was tested with a password or token on 2026-12-08. The later signed-in checks are listed under [Checked signed in as a counselor](#checked-signed-in-as-a-counselor); everything else marked ✔ was checked with an unauthenticated request.
- **No writes during the research.** Only `GET` requests were sent on 2026-12-08. The only writes ever sent are the ones in [Checked signed in as a counselor](#checked-signed-in-as-a-counselor). Every other write body in these pages comes from the official web apps' code or from open-source clients.
- **No personal data.** Example IDs and names are made up. Several community repositories contain captured responses with real names and IDs; only field names and shapes were taken from them.
- **Own words.** Projects without a license, or under the GPL, were used for facts only. No code was copied from any project.

## Official sources

### advancements.scouting.org web app ("B" in the index)

The Scoutbook Plus web app's public JavaScript, downloaded from `https://advancements.scouting.org/`:

- Build files: `runtime.00ceb126b2a2e54646bb.js`, `vendors.f286ae977c0e4ce669fa.js`, `main.4b146597debc19fefd24.js` and 61 lazy-loaded chunks.
- The bundle reports itself as app version 1.101.0.
- Request shapes were traced from the app's API definitions (RTK Query endpoints and older service modules) to the screens that call them. English UI text came from the app's message file.

Marked 📦 in the pages. A 📦 body is what the app sends; the server's handling of it was not exercised.

### my.scouting.org web app ("Y" in the index)

The member and organization app's public JavaScript, downloaded from `https://my.scouting.org/` (build `2f0cc5e44778a1fad4de`, 224 chunks). Used for the registration calls on [registration.md](registration.md).

### Scoutbook knowledge base

Read in a browser on 2026-12-08:

- [Upload File & Print Report for Scout Shop in Scoutbook Plus](https://help.scoutbook.scouting.org/knowledge-base/upload-file-print-report-for-scout-shop-in-internet-advancement-2-0/): the vendor import (linked from the app).
- [Scoutbook Plus Merit Badge Counselor Guide](https://help.scoutbook.scouting.org/knowledge-base/scoutbook-plus-merit-badge-counselor-guide/).
- [Scoutbook Plus Permissions](https://help.scoutbook.scouting.org/knowledge-base/scoutbook-plus-permissions/): links to a permissions sheet and a report access sheet (PDF downloads, not read here). Read these before deciding which positions a tool should allow.

### Unauthenticated probes ("P" and ✔)

About 250 `GET` requests on 2026-12-08:

- every GET path in the inventory without a path parameter, plus catalog paths with known public IDs;
- every lookup (84 paths);
- CORS preflights from `https://advancements.scouting.org`, `https://scoutmasterbucky.com` and a `null` origin;
- the public helpers on other hosts (ZIP to council, scoutconnect-api, the iCal feed with a non-existent unit ID).

Requests were sent one at a time with a pause between them. Results are in [endpoints.json](endpoints.json) (`verified`) and [public-response-shapes.md](public-response-shapes.md).

### Checked signed in as a counselor

From 2026-12-10 to 2026-12-14, a merit badge counselor signed in on advancements.scouting.org and sent these calls through a [bookmarklet bridge](building-tools.md#the-bookmarklet-bridge), for real Scouts linked to them. Every one worked.

| Call | What was checked |
|---|---|
| `GET /persons/v2/{userId}/personprofile` | Their own profile |
| `GET /persons/{personGuid}/roleTypes?includeParentRoles=true&includeScoutbookRoles=true` | Their own registrations, including Merit Badge Counselor |
| `GET /advancements/v2/meritBadges/counselors/{memberId}/profile` | Their own profile: badges counseled and linked Scouts |
| `GET /advancements/v2/meritBadges/counselors/{memberId}/dashboard` | Their own dashboard (lists only some linked Scouts; see [merit-badge-counselors.md](merit-badge-counselors.md#counselor-profile-and-dashboard)) |
| `GET /advancements/v2/meritBadges?status=all` | The catalog, signed in |
| `GET /advancements/meritBadges/{meritBadgeId}/requirements?versionId={versionId}` | Requirements of current and older versions |
| `GET /advancements/v2/youth/{userId}/meritBadges` | Every badge of a Scout linked to them |
| `GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements` | A linked Scout's record for one badge, three Scouts at a time |
| `POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements` | Completions and counselor approvals for linked Scouts: one Scout per call with a whole badge's requirements, and one requirement per call |
| `PUT /advancements/v2/{userId}/meritBadges/{meritBadgeId}/version` | Moving a linked Scout ahead one version |
| `POST /advancements/v2/meritBadges/counselors/assignToYouth` | Linking Scouts to themselves, one Scout per call |
| `POST /advancements/v2/meritBadges/counselors/youths/removeMeritBadges` | Unlinking a Scout from some of their badges |
| `POST /advancements/v2/meritBadges/counselors/removeFromYouth` | Taking a Scout off their list |

Writes were sent one after another with no pause. Several writes at once were not tried.

## Community projects

### Main sources

| Code | Project | License | What it contributed |
|---|---|---|---|
| D | [dlaporte/scoutbook-ai-test](https://github.com/dlaporte/scoutbook-ai-test) | none (facts only) | OpenAPI spec with response shapes for many reads; persons, calendar, activities |
| F | [dlaporte/scouting-api](https://github.com/dlaporte/scouting-api) | Apache-2.0 | Earlier OpenAPI spec |
| M | [mmarseglia/scouting-api](https://github.com/mmarseglia/scouting-api) | Apache-2.0 | OpenAPI spec, JWT claims, login script |
| S | [natbros-git/scouts-cli](https://github.com/natbros-git/scouts-cli) | MIT | Token from a browser profile, adventure bulk writes, email with confirmation codes, audit log |
| T | [tibers/betterScoutlook](https://github.com/tibers/betterScoutlook) | GPL-3.0 (facts only) | Password sign-in, adventure writes, roster reads |
| C | [scouting-commons/scouting-api](https://github.com/scouting-commons/scouting-api) | MIT | Endpoint list of about 830 rows (paths only, gathered from the my.scouting.org and alumni app bundles and from signed-in route probing), auth behavior, OpenAPI specs for 68 reads |

`dlaporte/scoutbook-api`, cited by some projects, returns 404.

### Other public projects

Code "G" in the index. Found by a GitHub search on 2026-12-08. Licenses as stated in each repository; "none" means facts only.

| Project | License | Uses | Notable for these docs |
|---|---|---|---|
| [awfrazer/scouting-america-mcp](https://github.com/awfrazer/scouting-america-mcp) | MIT | api (JWT) | AI assistant tools; catalog detail and generic requirement reads |
| [jadamsowers/troop-velocity-tracker](https://github.com/jadamsowers/troop-velocity-tracker) | none | api (JWT) | Treats 429 as rate limiting |
| [Blaziumm/scoutbookdashboard](https://github.com/Blaziumm/scoutbookdashboard) | none | api (JWT) | Token copied from a browser |
| [kbenfield-716ths/SPIVY-Scouts](https://github.com/kbenfield-716ths/SPIVY-Scouts) | none | api (JWT) | Activity log writes; sign-in caution (one attempt, fixed User-Agent) |
| [hexapax/scout-quest](https://github.com/hexapax/scout-quest) | none | api (JWT) | Rank requirement, comment, event, RSVP, email and activity writes; import file layout; pacing |
| [DJRickyB/scoutmaster](https://github.com/DJRickyB/scoutmaster) | none | api (JWT) | Token refresh after 401 |
| [pkaeding/scoutbook-xls](https://github.com/pkaeding/scoutbook-xls) | Apache-2.0 | api (JWT) | Black Pug import through merit badge and award bulk entry; per-item status checks |
| [dannon/scoutbook-exploration](https://github.com/dannon/scoutbook-exploration) | none | api (JWT) | Form-encoded sign-in |
| [alexbegg/bsa-myscouting-export-unit-pins](https://github.com/alexbegg/bsa-myscouting-export-unit-pins) | none | api, my.scouting | Child organizations and BeAScout pins; old my.scouting session calls |
| [scouting-commons/scouting411](https://github.com/scouting-commons/scouting411) | AGPL-3.0 | api | News aggregator |
| [rwilson504/Azure-Function-Scouting-Logon](https://github.com/rwilson504/Azure-Function-Scouting-Logon) | MIT | auth | Headless-browser sign-in for Power Automate |
| [JeepDad33/troop399-scoutbook-token](https://github.com/JeepDad33/troop399-scoutbook-token) | MPL-2.0 | none | Browser extension that shows and copies the token from `LOGIN_DATA` |
| [freeload101/youth-advancement-api](https://github.com/freeload101/youth-advancement-api) | none | reportspd | Report Builder CSV with only the `SessionToken` cookie |
| [freeload101/SCRIPTS](https://github.com/freeload101/SCRIPTS) | none | my.scouting (mystrpt) | Trained-leader and YPT report CSVs |
| [aaronleee1/wp-candidate-intel](https://github.com/aaronleee1/wp-candidate-intel) | none | api (public) | ZIP to council |
| Six unit websites: [pdxtroop150/troop150-website](https://github.com/pdxtroop150/troop150-website) (MIT), [sungthecoder/troop-466](https://github.com/sungthecoder/troop-466), [graboskyc/Pack59Den6](https://github.com/graboskyc/Pack59Den6), [mikejon-es/pack-app](https://github.com/mikejon-es/pack-app), [anderix/campfire](https://github.com/anderix/campfire) (MIT), [traybates/troop52-calendar-fix](https://github.com/traybates/troop52-calendar-fix) | as noted | api (public iCal) | Feed defects (UTC times, raw line breaks) |
| Legacy Scoutbook tools: [groberts817/ScoutbookAdvancementHelper](https://github.com/groberts817/ScoutbookAdvancementHelper), [troop66matawan/sb-leadership-export-extension](https://github.com/troop66matawan/sb-leadership-export-extension) (MIT), [chancity/BSA.PineWoodDerby.API](https://github.com/chancity/BSA.PineWoodDerby.API), [rsjones/scoutbook-backup](https://github.com/rsjones/scoutbook-backup), [iwolf81/scoutbook](https://github.com/iwolf81/scoutbook), [aakoch/scoutbook-buddy](https://github.com/aakoch/scoutbook-buddy) | mostly none | retired `/mobile/*.asp` pages | History only; these no longer work (see [other-areas.md](other-areas.md#legacy-scoutbook-retired)) |

About 30 more repositories with promising names were checked and found to make no Scouting America API calls (CSV parsers, scrapers of public web pages, or their own back ends).

## How to refresh this research

1. Download the current advancements.scouting.org bundle and compare the build file names above. A new build may add or change calls.
2. Re-run the unauthenticated probes for the public endpoints (catalog, lookups, ZIP lookup) and compare with `endpoints.json`.
3. Check scouting-commons/scouting-api for new rows; it is actively maintained.
4. Anything learned with a real account (response bodies of writes, permission errors) should be added with a note saying how it was observed, without real IDs or names.
