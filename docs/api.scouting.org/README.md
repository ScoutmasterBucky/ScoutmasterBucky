# Scouting America web API reference (unofficial)

This folder documents the HTTP APIs behind Scoutbook Plus (advancements.scouting.org) and related Scouting America sites. Scouting America does not publish documentation for these APIs. This reference was put together from:

- the JavaScript of the official web app,
- several open-source projects that call the API,
- unauthenticated test requests against the live servers,
- a merit badge counselor's own signed-in requests.

It is meant for anyone building tools on these APIs, such as bulk merit badge signoff for a class or bulk roster setup. [sources.md](sources.md) explains where each fact came from and how it was checked.

**Last researched:** 2026-12-08, against advancements.scouting.org build `main.4b146597debc19fefd24.js` (app version 1.101.0) and my.scouting.org build `2f0cc5e44778a1fad4de`. The index lists 856 endpoints; about 100 were confirmed public.

## Contents

| Page | What it covers |
|---|---|
| [authentication.md](authentication.md) | Logging in, the JWT, refresh, required headers, CORS, roles |
| [conventions.md](conventions.md) | IDs, data types, dates, errors, versions, pagination, rate limits |
| [building-tools.md](building-tools.md) | How a tool could reach the API, safety guardrails, terms of use |
| [workflows/merit-badge-class-signoff.md](workflows/merit-badge-class-signoff.md) | Step-by-step: sign off a merit badge class in bulk |
| [workflows/bulk-roster-setup.md](workflows/bulk-roster-setup.md) | Step-by-step: what "bulk add youth" can and cannot mean |
| [advancement-catalog.md](advancement-catalog.md) | Public merit badge, rank, adventure and award definitions and requirements |
| [youth-advancement.md](youth-advancement.md) | Reading and writing a youth's advancement, single and bulk |
| [merit-badge-counselors.md](merit-badge-counselors.md) | Counselor profiles, assignment to youth, counselor classes, blue cards |
| [imports.md](imports.md) | Vendor and summer-camp advancement file imports |
| [organizations-and-rosters.md](organizations-and-rosters.md) | Unit rosters, dens and patrols, den chiefs, leadership positions, unit profile |
| [persons.md](persons.md) | Person profile, roles, family links and parent invitations, positions, training |
| [registration.md](registration.md) | Registration, renewal, recharter and transfers (the my.scouting.org back end) |
| [lookups.md](lookups.md) | Public reference lists |
| [calendar-activities-messages.md](calendar-activities-messages.md) | Calendar events, activity logs, comments, email |
| [payments.md](payments.md) | Purchase orders, payment logs, Stripe |
| [other-areas.md](other-areas.md) | Commissioners, report engines, address autocomplete, council lookups, retired Scoutbook pages |
| [endpoint-index.md](endpoint-index.md) | Every endpoint found (generated), grouped by area |
| [public-response-shapes.md](public-response-shapes.md) | Field-by-field types of every public endpoint, captured live (generated) |
| [endpoints.json](endpoints.json) | Machine-readable inventory (generated) |
| [sources.md](sources.md) | Provenance, licenses, method |

## The short version

- **Base URL:** `https://api.scouting.org`. It is a MuleSoft gateway behind nginx; response headers include `x-esb-version` and `x-esb-environment: pd`.
- **Auth:** a JWT obtained from `https://auth.scouting.org/api/users/{username}/authenticate`, sent as `Authorization: bearer <jwt>`. Tokens usually last about 8 hours, though one project reports 30–60 minutes. Repeated failed sign-ins can get an account flagged, so a tool should reuse the token from the user's own browser session instead of asking for a password. See [authentication.md](authentication.md).
- **Public without login:** the advancement catalog (merit badges, ranks, adventures, awards, Sea Scout electives and their requirements), nearly all `/lookups/*` lists, the council for a ZIP code, and unit calendar iCal feeds. Everything else about people, units and progress needs a token.
- **Browser calls from another site are blocked.** CORS allows only `https://advancements.scouting.org`, so a page on any other site cannot call the API directly. [building-tools.md](building-tools.md) lists the options.
- **Checked signed in:** 13 calls, reads and writes, work for a merit badge counselor (2026-12-10 to 2026-12-14). [sources.md](sources.md#checked-signed-in-as-a-counselor) lists them.
- **Bulk writes already exist.** One `POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements` call can mark requirements complete, counselor-approve or leader-approve them for many youth at once. The official counselor "Bulk Entry" and "Class Entry" pages use it. See [workflows/merit-badge-class-signoff.md](workflows/merit-badge-class-signoff.md).
- **Scoutbook Plus can't add a youth to a unit.** Membership is created by the registration back end that my.scouting.org uses: online applications, transfers, renewals, and council CSV uploads. Those calls involve fees and council records; see [registration.md](registration.md). Once someone is on the roster, the API can place youth in dens and patrols, add them to a counselor's class, and assign counselors in bulk. See [workflows/bulk-roster-setup.md](workflows/bulk-roster-setup.md).

## Hosts and environments

The web app picks hosts by environment: `pd` (production), `pp` (pre-production), `qa` and `dv` (development).

| Purpose | Production | Other environments |
|---|---|---|
| Main API (ESB) | `https://api.scouting.org` | `apipp`, `apiqa`, `apidv` `.scouting.org` |
| Login and session | `https://auth.scouting.org` | `authpp`, `authqa`, `authdv` |
| Scoutbook Plus web app | `https://advancements.scouting.org` | `advancementspp`, `advancementsqa`, `advancementsdv` |
| My.Scouting (registration, legacy report engine at `/vim2/WebScript/Output/proxy.aspx`) | `https://my.scouting.org` | `mypp`, `myqa`, `mydv` |
| Reports (`sbreports.aspx`) | `https://reportspd.scouting.org` | `reportspp`, `reportsqa`, `reportsdv` |
| Payments (Stripe) | `https://payments.scouting.org` | `pppayments`, `qapayments`, `dvpayments` / `devpayments` |
| Legacy Scoutbook (retired) | `https://scoutbook.scouting.org` (redirects to advancements) | `scoutbookpp`, `scoutbookqa`, `scoutbookdv` |
| Council and ZIP helpers | `https://scoutconnect-api.scouting.org` | not known |
| Membership growth tools (council staff) | two Amazon API Gateway hosts; see [other-areas.md](other-areas.md#council-and-location-services) | not known |
| Help articles | `https://help.scoutbook.scouting.org` | |
| Forum | `https://discussions.scouting.org` | `discussionsqa` |
| Scout Shop cart | `https://scoutbook.scoutshop.org` | `scoutbook-staging.scoutshop.org`, `scoutbookdv.scoutshop.org` |
| Address autocomplete (third party) | `https://api.cloud.precisely.com` | same |
| Images | `https://d1kn0x9vzr5n76.cloudfront.net/images/...` | same |
| Static documents | `https://filestore.scouting.org/filestore/...` | same |

The non-production hosts exist in the app's configuration. They were not tested.

## Status legend used in these pages

| Mark | Meaning |
|---|---|
| ✔ verified | A real request confirmed the behavior described: unauthenticated on 2026-12-08, or signed in as a merit badge counselor from 2026-12-10 to 2026-12-14 (see [sources.md](sources.md#checked-signed-in-as-a-counselor)) |
| 🔒 needs token | A request without a token returned 401. Under `/advancements`, `/organizations`, `/persons`, `/commissioners`, `/registrations` and `/events` the token check happens before routing, so a 401 does not prove the path exists |
| 📦 from web app | Taken from the official web app's code: the request shape is what the app sends, but the server was not exercised with a token |
| 📚 from community | Taken from an open-source project's spec or client; see [sources.md](sources.md) |
| 👀 seen signed in | A merit badge counselor's own read-only requests (GET only) on 2026-12-10 showed this, through a bookmarklet bridge |

Facts taken from Scouting America's own help articles say so in the text, with the date they were read.

The only write requests (POST, PUT, DELETE) ever sent are the ones listed in [sources.md](sources.md#checked-signed-in-as-a-counselor). Every other write-body description comes from the web app's code or from open-source clients.

## Conventions in examples

- `{organizationGuid}`, `{userId}` and similar placeholders are explained in [conventions.md](conventions.md#identifiers).
- Example values are made up. None are real people or units.
