# Building tools on these APIs

How a Scoutmaster Bucky tool could use the APIs described in this folder, and what to watch out for. This page is advice drawn from the research, not something Scouting America publishes.

## The hard constraints

1. **CORS blocks other sites.** `api.scouting.org` and `auth.scouting.org` only allow the origin `https://advancements.scouting.org` (verified; see [authentication.md](authentication.md#cors--verified)). JavaScript on `scoutmasterbucky.com` cannot read any response, public or not.
2. **There is no API key or OAuth for third parties.** The only credential is the user's own session token, which acts with all of that person's rights.
3. **Sign-in is protected.** The sign-in page has a reCAPTCHA, the my.scouting.org sign-in endpoint is broken, and repeated failed sign-ins can get an account flagged (see [authentication.md](authentication.md#what-other-community-projects-report-)).
4. **The API is unofficial for outside use.** It is the private back end of Scouting America's own apps. It can change without notice, and the field names, versions and even paths have changed before (v1 to v2, the my.scouting.org sign-in). Read Scouting America's terms of use before publishing a tool, and tell users the tool is not endorsed.

## Ways to run a tool

| Approach | How it works | Good for | Drawbacks |
|---|---|---|---|
| **Generate a file to import** | The tool builds a file; the leader uploads it in Scoutbook Plus | Merit badge class sign-off (camp import), vendor-style advancement import | No API calls and no token at all. File layouts are only partly known (see [imports.md](imports.md)); processing is slow |
| **Userscript or browser extension** on `advancements.scouting.org` | Code runs inside the official site's origin, so CORS allows it. It reads the token the app already stores (`localStorage.LOGIN_DATA`, as scouts-cli does) | Bulk sign-off, bulk den or patrol setup, bulk leadership positions | The user must install something. Breaks if the app changes how it stores the token |
| **Bookmarklet** | Like a userscript, but run by clicking a bookmark while on the site | One-off bulk jobs | Size limits; harder to update; same breakage risk |
| **Bookmarklet bridge** ✔ | The tool page lives on our site. A small bookmarklet on the signed-in advancements.scouting.org tab answers the page's `postMessage` requests by calling the API there, then posts the results back. See [The bookmarklet bridge](#the-bookmarklet-bridge) | Tools with a real UI that we want to update by deploying our site | The user drags a bookmark once and clicks it once per session; the Scoutbook tab must stay open; desktop browsers only |
| **Local command-line tool** | Runs on the leader's computer with a token they paste in, like scouts-cli | Power users | Not friendly for most leaders |
| **Server-side proxy** on Scoutmaster Bucky | The browser sends the user's token to our server, which calls the API | Nothing that the other options can't do | Our server would hold people's tokens. A token is full access to the account, including youth records, so this carries real risk and responsibility. Not recommended |

**Recommendation:** use the bookmarklet bridge for tools on scoutmasterbucky.com, and file generation where an import exists (merit badge class results → camp import). Both keep the user's token inside their own browser and the official site.

## The bookmarklet bridge

Proven end to end on 2026-12-10 in Chrome, signed in to a real account.

What makes it work, checked on 2026-12-08 and 2026-12-10:

- advancements.scouting.org's Content-Security-Policy allows inline script (`'unsafe-inline'`), so a bookmarklet's own code runs there. It blocks loading scripts from or fetching to other sites (`script-src`, `connect-src`), so the bookmarklet must carry all its code (about 6.5 KB).
- Neither site sends `Cross-Origin-Opener-Policy`, so a tab opened by the other keeps its `window.opener` link and the two can `postMessage` each other. advancements.scouting.org sends `X-Frame-Options: DENY`, so an iframe is not an option.

How it is kept safe:

- The relay answers only messages from the tool site's own origin, and only from the window it is connected to.
- It only calls paths on `https://api.scouting.org` with GET, POST, PUT or DELETE.
- It reads the token from `localStorage.LOGIN_DATA` for each request and never sends it to the page; the page gets the JWT's `uid`, `mid`, `pgu` and `exp` claims only.
- **Requests in parallel:** each request carries an ID, and the relay answers with the same ID as soon as its own fetch finishes. Several requests can be in flight at once and their answers can come back in any order; the page matches each answer to its request by ID. Three reads at a time have worked ✔. Several writes at once have not been tried against Scoutbook yet.
- **Heartbeat:** the page sends a ping every 5 s and treats a ping unanswered for 15 s as a lost connection.
  - Time it from when the ping went out, not from the last answer. Chrome slows the timers of a tab hidden for five minutes to once a minute, so answers can arrive a minute apart while the relay is fine. Timing from the last answer dropped the connection every time the tool tab sat in the background.
  - After a drop, the page keeps sending `ready` to the same Scoutbook tab while it's open. A relay still running there (the tab was only slow or frozen) answers with `hello` and the connection comes back on its own. After a reload of that tab there is no relay, and the bookmark has to be clicked again.
  - `bye` (the Disconnect button) is final: the page stops knocking.

Staying signed in:

- Scoutbook's web app signs a person out after an hour with no `mousemove`, `click` or `keydown` in its own tab, with a warning dialog at 45 minutes. Work done in the tool page doesn't count, because it happens in another tab.
- So while it is connected, the relay dispatches a bare `mousemove` on the Scoutbook tab once a minute, which resets that idle count. It stops on Disconnect.
- The sign-in token still expires on its own (about 8 hours; see `exp`), and then the person has to sign in again.

Seen through the bridge: `GET /advancements/v2/meritBadges/counselors/{memberId}/profile` starts with top-level `memberId`, `personGuid`, `userId`, `firstName`, `middleName` and `lastName`, and `GET /persons/v2/{userId}/personprofile` has `profile`, `currentProgramsAndRanks`, `currentCouncils`, `parentsGuardiansInfo`, `advancementInfo` and `extendedProfile`. The counselor dashboard and a Scout's merit badge record are described in [merit-badge-counselors.md](merit-badge-counselors.md#counselor-profile-and-dashboard) and [youth-advancement.md](youth-advancement.md#merit-badge-requirement-records-).

Every call checked through the bridge, signed in as a merit badge counselor, is listed in [sources.md](sources.md#checked-signed-in-as-a-counselor).

## Token handling

- **Never ask for the password** if it can be avoided. A userscript uses the session the user already has; a CLI asks for a token copied from DevTools.
- **Keep tokens in memory only.** Don't write them to disk, logs, analytics or error reports. The same goes for the `sessionToken` from the login response and the `SecurityToken` in the `toolkits` response.
- **Read the IDs from the token.** Decode the JWT payload (base64url) for `uid` (userId), `mid` (memberId) and `pgu` (personGuid). No signature check is needed for that.
- **Expiry:** check `exp` before a long job. If the token has less time left than the job needs, ask the user to refresh the page (or call the refresh endpoint) first. Stop at the first 401; don't retry.

## Headers

Send what the official app sends:

```
Authorization: bearer <token>
Accept: application/json
Content-Type: application/json      (for bodies)
x-esb-url: <base64 of the page the action belongs to>
```

`x-esb-url` seems optional, but scouts-cli always sends it and pkaeding/scoutbook-xls reports that any reasonable value is accepted. Using the page the official app would be on (for example `btoa("https://advancements.scouting.org/roster")`) keeps tool traffic looking like normal app traffic in Scouting America's analytics, which is the honest choice: don't disguise the tool, but don't send odd values either.

## Guardrails for bulk writes

Bulk tools change many youth records at once. A mistake is easy to make and slow to undo. Build these in from the start:

1. **Read first, then plan.** Load the roster and the current state (for example each youth's requirement status) before writing. Skip items that are already done, so running the tool twice is harmless.
2. **Show a preview.** List every change: who, what, which date, and anything skipped and why. Let the leader remove rows.
3. **Confirm deliberately.** scouts-cli makes the user type a random code before any write. A checkbox and a count ("Sign off 4 requirements for 12 Scouts") is the minimum.
4. **Dry-run mode.** Let the tool build every request without sending it, and show or save the request bodies.
5. **Keep the load modest.** Other projects send one request at a time with a pause between calls (hexapax uses about 800 ms). Writes sent back to back with no pause, and reads three at a time, have worked ✔. Keep each write small: a whole badge for one Scout in one call can be slow when the badge has many requirements, such as Emergency Preparedness (reported 2026-12-14), so split it into calls of about 10 requirements. Several writes in flight at once have not been tested.
6. **Check each item, not just the status code.** Bulk requirement writes can return 200 while individual items failed; check `requirements[].status === "Success"` for each youth (see [youth-advancement.md](youth-advancement.md)).
7. **Handle partial failure.** Keep going on item-level failures, then show a clear list of what worked and what didn't. Stop the whole run on 401, 403 or 5xx.
8. **No blind retries of writes.** A write that timed out may have succeeded. Re-read the state, then decide.
9. **Respect cool-downs.** Position Manager changes need about 120 s before the app re-reads them (see [organizations-and-rosters.md](organizations-and-rosters.md#adult-positions-position-manager)).
10. **Keep a local log** of what was sent and the responses (without the token), and the `x-correlation-id` for failures, so a leader can see later what the tool did.
11. **Use the official approval steps.** A counselor sign-off is not the same as unit leader approval or awarding. Don't have one tool silently do all three; make each a separate, visible step that the right person performs.

## Youth protection and privacy

- **Minimum data:** read only the fields the tool needs. Don't store rosters, birth dates, addresses or contact details beyond the session.
- **Nothing leaves the browser** unless the user explicitly exports it.
- **Messages to youth** must follow Scouting America's youth protection rules (another registered adult or parent copied). The unit email endpoint takes member IDs, and the official app adds a "Safeguarding Youth" notice in the browser, not on the server (see [calendar-activities-messages.md](calendar-activities-messages.md#unit-email)). A tool that sends email should do at least as much, and should never send automatically.
- **Public feeds:** the unit iCal feed is readable by anyone with the unit ID. Don't build anything that collects or republishes other units' feeds.

## Watching for changes

- **The web app's build ID** changes with each release (see [sources.md](sources.md)). A userscript can read it from the page and warn when it differs from the version the tool was tested with.
- **Shape checks:** validate the fields a tool relies on before writing. If a field is missing or has changed type, stop rather than guess.
- **Public endpoints** (the catalog and lookups) can be checked by an automated job without any token, which gives early warning of API changes.

## Mapping the planned tools

| Tool | Best approach | Main calls | Page |
|---|---|---|---|
| Bulk sign-off for a merit badge class | Bookmarklet bridge running the counselor Bulk Entry calls ✔, or a camp-format file import | `POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements` | [workflows/merit-badge-class-signoff.md](workflows/merit-badge-class-signoff.md) |
| Bulk "add youth" | Membership is created only by the registration system (applications, transfers, council CSV upload), which moves money and changes council records; not recommended for automation. Bulk den/patrol placement and positions are possible | sub-unit youth adds, leadership positions | [workflows/bulk-roster-setup.md](workflows/bulk-roster-setup.md), [registration.md](registration.md) |
| Counselor assignment for a class | Bookmarklet bridge ✔ | `assignToYouth` | [merit-badge-counselors.md](merit-badge-counselors.md) |
| Activity log for a campout or service project | Userscript | `POST /advancements/v2/activities/add` | [calendar-activities-messages.md](calendar-activities-messages.md#activity-logs) |
| Find a council by ZIP code | Can run anywhere through a small server-side fetch, since it is public | `GET /organizations/v2/zip/{zip}/council` | [organizations-and-rosters.md](organizations-and-rosters.md#finding-units-and-other-organizations) |
| Merit badge requirement viewer | Already possible without a token (the site does this today) | catalog endpoints | [advancement-catalog.md](advancement-catalog.md) |
