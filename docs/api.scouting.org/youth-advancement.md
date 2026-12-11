# Youth advancement records

Reading and writing what a youth has started, completed, had approved and received. Every endpoint here needs a token 🔒. Write bodies are taken from the official web app's code 📦 unless marked 📚. No write was sent during research, so response bodies for successful writes are mostly unknown.

## Which call do I want?

| Goal | Call | Scope |
|---|---|---|
| See one youth's merit badges, ranks, awards or adventures | `GET /advancements/v2/youth/{userId}/{type}` | one youth |
| See one youth's requirement status for one item | `GET /advancements/v2/youth/{userId}/{type}/{id}/requirements` | one youth |
| See requirement status for **many youth** on one item | `GET /advancements/v2/organization/{organizationGuid}/{type}/{id}/userRequirements?memberId=1,2,3` | many youth |
| Unit-wide report of what is recorded | `POST /advancements/advancementHistory` | unit |
| Items approved and waiting to be purchased or awarded | `POST /organizations/{organizationGuid}/advancementsReadyToBeAwarded?advancementType=` | unit |
| Start a merit badge (pick its version) | `POST /advancements/youth/{userId}/meritBadges` | one youth |
| Move a youth to a different version | `PUT /advancements/v2/{userId}/{type}/{id}/version` | one youth |
| Mark requirements complete / counselor-approved / leader-approved | `POST /advancements/v2/youth/{type}/{id}/requirements` | **many youth, one item** |
| Mark a whole item complete / approved / awarded | `POST /advancements/youth/{type}` | **many youth** |
| Edit one youth's item (dates, approve, award) | `PUT /advancements/youth/{userId}/{type}/{id}` | one youth |
| Leader-approve completed items so they can be purchased | `POST /advancements/setToLeaderApproved` | many |
| Lower a status (un-approve, un-award, un-complete) | `POST /advancements/unapprove` | many |
| Reset requirements to not complete | `POST /advancements/v2/youth/{type}/{id}/requirements` (uncomplete form) | many |

In these paths, `{type}` is one of `meritBadges`, `ranks`, `awards` or `adventures`.

## Reads for one youth

| Path | Response highlights |
|---|---|
| `GET /advancements/v2/youth/{userId}/meritBadges` | Array of badges. Each has the catalog fields plus: `version` and `versionId` (strings), `dateStarted`, `dateCompleted`, `percentCompleted` (1 = earned), `assignedCounselorUserId`, the `counselorApproved*`, `leaderApproved*`, `markedCompleted*` and `awarded*` fields (each with a date, user ID, first name and last name), `poid` (purchase order), and `status` |
| `GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}` | The same record for one badge |
| `GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements` | Badge record plus `requirements[]`, one row per requirement in the Scout's version. Details below 👀 |
| `GET /advancements/v2/youth/{userId}/ranks` | `{status, program:[{programId, program, totalNumberOfRanks, ranks:[{id, name, level, versionId, version, dateEarned, awarded, percentCompleted, …}]}]}` |
| `GET /advancements/v2/youth/{userId}/ranks/{rankId}` | One rank record |
| `GET /advancements/v2/youth/{userId}/ranks/{rankId}/requirements` | The rank with `requirements[]`, which carry real booleans: `started`, `completed`, `optional` |
| `GET /advancements/v2/youth/{userId}/adventures` | `[{id, name, adventureId, status, dateCompleted}]` |
| `GET /advancements/v2/youth/{userId}/adventures/{adventureId}/requirements` | Adventure with requirement status |
| `GET /advancements/v2/youth/{userId}/awards` | Awards, each with `userAwardId`. **`userAwardId` is needed to write award records.** |
| `GET /advancements/v2/youth/{userId}/awards/{awardId}/requirements` | Award with requirement status |
| `GET /advancements/youth/{userId}/ssElectives`, `/advancements/v2/youth/{userId}/ssElectives` | Sea Scout electives |
| `GET /advancements/youth/{userId}/leadershipPositionHistory[?summary=true]` | Positions held: `positionId`, `position`, `startDate`, `endDate`, den or patrol, unit, `approved`, `numberOfDaysInPosition` |
| `GET /advancements/v2/{userId}/userActivitySummary` | Camping nights and days, hiking miles, service hours, long cruise, each with percent toward goal |

The audit fields on every record show who did what and when:

- `markedCompletedDate`, `markedCompletedFirstName`, `markedCompletedLastName`
- `counselorApprovedDate`, `counselorApprovedFirstName`, `counselorApprovedLastName`
- `leaderApprovedDate`, `leaderApprovedFirstName`, `leaderApprovedLastName`
- `awardedDate`, `awardedFirstName`, `awardedLastName`

Each also has a user ID: `markedCompletedUserId`, `leaderApprovedUserId`, `awardedUserId`, and `counselorApprovedUserId` on badge records. On merit badge **requirement** rows the counselor's is spelled **`counselorApproveUserId`** (no "d") 👀.

### Merit badge requirement records 👀

What `GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements` returned for Scouts connected to a counselor.

**The badge record** (top level):

- **Fields:** `id` and `versionId` as strings (`"42"`, `"464"`), `name`, `short`, `description`, `imageUrl50`/`100`/`200`, `eagleRequired` (`"True"`), `version` (`"2026"`), `status`, `dateStarted`, `dateCompleted`, `percentCompleted` (a number such as `0.83`) and `poid`.
- **Sign-offs:** the `markedCompleted*`, `counselorApproved*` (with `counselorApprovedUserId`), `leaderApproved*`, `checkedRecorded*` (date and user ID), `leaderSigned*` (date and user ID) and `awarded*` fields.
- **Unset values** are empty strings.

**`requirements[]`** covers the Scout's whole requirement tree:

- **Every node is a row:** top-level requirements, their parts and notes. The `id`s match `GET /advancements/meritBadges/{meritBadgeId}/requirements?versionId=…` for that version, so either can build the tree.
- **Every value is a string.** Booleans are `"True"` and `"False"` with capitals; unset is `""`; `dateEarned` is `null`.
- **Fields:** `id`, `parentRequirementId`, `listNumber` (`"1."`, `"(a)"`), `number`, `name` (the requirement text, with HTML), `footer`, `sortOrder`, `childrenRequired`, `daysRequired`, `required`, `optional`, `started`, `completed`, `dateCompleted`, `dateEarned`, `percentCompleted`, `status` and `counselorApproval`.
- **Sign-off fields:** `markedCompletedDate`, `markedCompletedUserId` and names; `counselorApprovedDate`, `counselorApproveUserId` and names; `leaderApprovedDate`, `leaderApprovedUserId` and names.

Reading these records:

- **Row `status` values seen:** `""` (nothing yet), `Started` (a parent with some parts done), `Completed`, `Counselor Approved` and `Leader Approved`. Badge `status` values seen: `Started` and `Leader Signed`.
- **Both approvals on one row is common.** A counselor who is also a unit leader often ends up with both, the same day. `status` then reads "Leader Approved" even though `counselorApprovedDate` is set, so check the dates rather than `status`.
- **Completed still needs approval; counselor approved is done.** Anyone (the Scout, a parent, a leader, the counselor) can mark a requirement completed. It counts toward the badge once the counselor approves it. An approval can exist without a completion date: the Bulk Entry page sends one when "Counselor approved" is ticked with no completion date.
- **A leader approval alone is not a counselor approval.** Rows with only `leaderApprovedDate` were seen, approved by unit leaders other than the counselor.
- **A counselor can't approve a requirement a leader already approved.** Scoutbook doesn't allow it (reported by a counselor, 2026-12-10), and the leader's approval counts. Scoutbook Tools never sends `counselorApprovedDate` for such a row. The class grid shows it as a blue ✓; Single Merit Badge gives it no checkboxes, counts it as approved and mentions it only as a note.
- **Don't rely on `counselorApproval`.** It was `"True"` on only a few of the rows that have a `counselorApprovedDate` (about 2%).
- **Parent rows carry their own completion and approvals,** apart from their parts. A parent can have only a leader approval while every one of its parts is counselor approved.
- **"Leader Signed"** sets the badge-level `leaderSignedDate` and `leaderSignedUserId`. It comes right after Started and before Completed: a badge's statuses go Started, Leader Signed, Completed, Counselor Approved, Leader Approved, Awarded (the order is from a counselor). It was seen on badges whose requirements were not all done, signed by someone other than the counselor. So it's an early step, not a sign the badge is finished.

## Bulk reads

### Requirement status for many youth 📦📚

```
GET /advancements/v2/organization/{organizationGuid}/meritBadges/{meritBadgeId}/userRequirements?memberId=123456789,234567890
GET /advancements/v2/organization/{organizationGuid}/ranks/{rankId}/userRequirements?memberId=…
GET /advancements/v2/organization/{organizationGuid}/adventures/{adventureId}/userRequirements?memberId=…
GET /advancements/v2/organization/{organizationGuid}/awards/{awardId}/userRequirements?memberId=…
```

- **IDs:** `memberId` takes a **comma-joined list of memberIds, not userIds**. The web app passes an array and the client turns it into `1,2,3`.
- **Response:** one record per youth. Each record has an item-level `status` (`Awarded`, `Leader Approved`, `Completed`, `Started` or null) and `requirements[]`, where each requirement has an `id` and a `status`.
- **Trap:** a youth whose item is Leader Approved or Awarded may have an empty or all-null `requirements[]`. Check the item-level `status` first (📚 scouts-cli).
- **Where the app uses it:** the counselor Bulk Entry and Class Entry pages call the merit badge form to decide which youth are eligible.

### Advancement history (unit report) 📦📚

```
POST /advancements/advancementHistory?perPage=…
{"organizationGuid": "…", "advancementType": "meritBadges", "status": ["…"], "showYouths": true, "showAdults": false}
```

- **Request:** a read sent as POST. The body above is the community-recorded shape (📚 dlaporte).
- **Response:** one entry per person: `{userId, personGuid, memberId, firstName, lastName, nickName, recordedInformation:[{advancementType, id, name, version, versionId, programId, program, dateStarted, dateCompleted, dateEarned, percentCompleted, eagleRequired, status, statusId, leaderApprovedDate, leaderApprovedUserId, awarded, awardedDate, markedCompletedDate, requirements}]}`.
- **Where the app uses it:** the History tab, including imported-file history, and the "to purchase" view.

### Ready to be awarded 📦📚

`POST /organizations/{organizationGuid}/advancementsReadyToBeAwarded?advancementType=…&orderBy=…`, with a JSON array body. It returns `[{advancementType, advancements:[…]}]`. A `/organizations/v2/…` variant is also recorded (📚).

## Writing requirements (bulk) 📦

```
POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements
POST /advancements/v2/youth/ranks/{rankId}/requirements
POST /advancements/v2/youth/adventures/{adventureId}/requirements
POST /advancements/v2/youth/awards/{awardId}/requirements
```

This is the main bulk write.

- **Body:** a JSON array with one element per youth. Each element names the version and lists requirement changes.
- **One item per call:** the path names a single merit badge, rank, adventure or award. Many youth and many requirements fit in one call.
- **Which fields to send:** they decide what happens. The web app uses several variants.

### Element fields

| Field | Type | Meaning |
|---|---|---|
| `userId` | number | The youth's `userId` (not memberId) |
| `versionId` | number | The version the youth is working on. Requirement IDs must belong to it. |
| `organizationGuid` | string | The unit. Sent by unit-leader screens; **not sent by counselor screens**. |
| `advancementId` | number | Same as the path ID. Sent by the leader approval screen. |
| `userAwardId` | number | Awards only |
| `requirements[]` | array | See below |

Requirement fields:

| Field | Type | Meaning |
|---|---|---|
| `id` | number | Requirement ID from the catalog for that `versionId` |
| `started` | boolean | Mark started |
| `completed` | boolean | Mark completed |
| `dateStarted` | `YYYY-MM-DD` | |
| `dateCompleted` | `YYYY-MM-DD` | When the work was done |
| `markedCompletedDate` | `YYYY-MM-DD` | Entry date. The app sends today. |
| `counselorApprovedDate` | `YYYY-MM-DD` | Merit badge counselor signoff. Counselor screens send it. |
| `approved` + `leaderApprovedDate` + `leaderApprovedUserId` | boolean, date, number | Unit leader approval. Leader screens send these. |
| `comments` | `{body}` or `{subject, body}` | Optional note attached to the entry |

### Variant 1: counselor Bulk Entry

From the "Merit Badge Bulk Entry" page for counselors.

```json
[
  {
    "userId": 11111111,
    "versionId": 1234,
    "requirements": [
      {"id": 50001, "started": true, "completed": true, "dateCompleted": "2026-07-15",
       "markedCompletedDate": "2026-07-20", "counselorApprovedDate": "2026-07-20",
       "comments": {"body": "Summer camp session 2"}}
    ]
  }
]
```

- **The page:** it says "Select the requirements to mark as completed". It has a completion date, an optional comment, and a checkbox labelled "Counselor approved" that starts **unchecked**. It can't be submitted without a completion date or a comment.
- **The completion fields** (`started`, `completed`, `dateCompleted`, and `markedCompletedDate` = today) are sent only when a completion date is set.
- **`counselorApprovedDate`** is today's date, sent only when "Counselor approved" is ticked. With the box ticked and no completion date, each requirement is just `{id, counselorApprovedDate}`: an approval without a completion.
- `comments` is present only when a comment was typed.
- The same requirement list goes to every selected youth.

### Variant 2: counselor Class Entry

From the "Class Entry" page, which works on a counselor class.

- Each requirement can have its own completion date, falling back to the class-wide date.
- Each requirement can have its own subset of youth.
- The app builds one element per youth with the requirements that apply to them. It sets `started`, `completed`, `dateCompleted` and `counselorApprovedDate` (equal to the completion date) and `markedCompletedDate` (today).

### Variant 3: counselor "To Approve"

When approving requirements that are already complete, each requirement is just `{id, counselorApprovedDate}`. Elements are grouped per youth and version.

### Variant 4: unit leader approval

From the unit's "To Approve" tab. Grouped per youth, item and version, with one POST per item:

```json
[
  {
    "userId": 11111111, "organizationGuid": "…", "advancementId": 3, "versionId": 1234,
    "requirements": [
      {"id": 50001, "dateStarted": "2026-06-01", "dateCompleted": "2026-07-15",
       "markedCompletedDate": "2026-07-20", "approved": true,
       "leaderApprovedDate": "2026-08-01", "leaderApprovedUserId": 22222222}
    ]
  }
]
```

- `leaderApprovedUserId` is the approving leader's own `userId`.
- `dateStarted` is sent for merit badges only.

### Variant 5: open-source clients (adventures) 📚

- **scouts-cli** sends `{id, started:true, completed:true, dateCompleted, markedCompletedDate, comments:{subject:"Bulk Entry Comment", body}}`.
- **betterScoutlook** adds `approved:true` and `leaderApprovedDate` when approving, and sends only `{id, started:true}` for "started".
- Both report that the server accepts these writes.

### Variant 6: Quick Entry on a Scout's merit badge page 👀

The "Quick Entry" button on a Scout's merit badge page (`/youthProfile/{userId}/meritBadges/{meritBadgeId}`) opens a modal: "Select all the requirements you want to complete/approve", with Complete and Approve checkboxes and a completion date for each requirement. It posts to the same `POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements`. Read from the app's code on 2026-12-10.

- **Two versions:** the feature flag `SBL_6921_ADV_QE_V2` ("Use v2 of advancement quick entry") picks between them. It defaults to on, so version 2 is what users see (a completion date in the header row and a "REMOVE ALL PROGRESS" link).
- **What's already done:** a requirement counts as completed when its `status` ranks at least Completed, and approved when it ranks at least Approved. The app's order is Started 30, Leader Signed 45, Completed 50, Earned 60, Approved 70, Leader Approved 80, **Counselor Approved 90**, Awarded 100. So a requirement with only a leader approval shows as approved, and Quick Entry won't offer to counselor approve it.
- **Only requirements without parts** get checkboxes. Version 1 ticks a parent once enough parts are ticked, then drops any requirement with `childrenRequired` set before sending.
- **Version 2 body**, one element per changed requirement:
  - **New completion:** `started: true`, `completed: true`, `dateCompleted`, `dateStarted` (the same date) and `markedCompletedDate` (today).
  - **Approve, counselor only** (the user counsels the Scout and has no leader approval rights for them): `counselorApprovedDate` (today) and `approved: false`.
  - **Approve, leader** (including a counselor who is also one of the Scout's unit leaders): `approved: true`, `leaderApprovedDate` (today) and `leaderApprovedUserId`, and **no `counselorApprovedDate`**. A counselor who is also the Scout's leader therefore records only a leader approval, which doesn't count as the counselor's.
  - **Unticking takes work away:** approval cleared sends `{id, approved: false}`; date cleared sends `{id, completed: false, started: false}`. "Remove all progress" sends `{id, completed: false, started: false}` for every completed or approved requirement.
  - A comment alone sends `{id, comments: {body}}`.
- **Version 1 body:** completion fields as above (kept as they were for a requirement already completed). Approving adds `counselorApprovedDate` when the user is the counselor, and `approved: true` with the leader fields when they can approve as a leader, so both when they are both. Otherwise it sends `approved: false`.
- **Scoutbook Tools** (Single Merit Badge) writes the version 2 completion fields, but always approves with `counselorApprovedDate` only. It never sends `approved`, `completed: false` or `started: false`, and it will counselor approve a requirement that has only a leader approval.

### Un-completing requirements

`POST /advancements/v2/youth/{advancementType}/{advancementId}/requirements` is also used by the app's "uncomplete multiple requirements" action. The body is built by the caller; its exact fields were not traced. Expect the same element shape with the requirement flags cleared.

### Responses from bulk writes

- **Success** 📚: one element per youth. hexapax/scout-quest records the rank form answering `[{userId, rankId, percentCompleted, status, requirements: [{id, percentCompleted, advancementStatus, status: "Success", message}]}]`. pkaeding/scoutbook-xls records the merit badge and award forms (unit-leader variant) answering `[{userId, percentCompleted, requirements: [{id, status, …}]}]`.
- **A 200 can still hide failures** 📚: pkaeding/scoutbook-xls (merit badges and awards) checks every `requirements[].status` and treats anything other than `"Success"` as a failure, even on a 200.
- **Partial failure:** the web app's code expects a non-2xx status whose body is an array:

```json
[
  {"userId": 11111111, "requirements": [
    {"id": 50001, "status": "Success"},
    {"id": 50002, "status": "Fail", "message": "…reason…"}
  ]}
]
```

- **How the app reports it:** it counts `Success` per youth and lists the `Fail` messages grouped by message.
- **What tools should do:** whatever the status code, read the per-requirement `status` values. Treat any non-2xx status as possibly partial, and read this array before retrying. Never blindly resend the whole batch.

### More from community clients 📚

- **pkaeding/scoutbook-xls** imports merit badge and award results from a Black Pug event export as a unit leader: it maps member IDs to userIds with `orgYouths`, checks status with `userRequirements`, then posts `[{organizationGuid, userId, versionId, requirements: [{id, started, completed, dateCompleted, markedCompletedDate, approved, leaderApprovedUserId, leaderApprovedDate}]}]`. It retries reads on 429 and 5xx with backoff but never retries writes.
- **Leaf requirements only:** pkaeding/scoutbook-xls sends only requirements that have no sub-requirements, and lets the server roll up the parents.
- **Awards:** the same project sends `dateEarned` for awards and no leader user ID.
- **`x-esb-url`:** it sends the bulk-entry page URLs (`/roster/bulk-entry-mb/{organizationGuid}` and `/roster/bulk-entry-award/{organizationGuid}`, base64-encoded) and reports that any reasonable value is accepted.
- **Rank requirements:** hexapax/scout-quest posts `[{userId, organizationGuid, requirements: [{id, completed, started, approved, dateCompleted, dateStarted, markedCompletedDate, leaderApprovedDate, leaderApprovedUserId}]}]` to `POST /advancements/v2/youth/ranks/{rankId}/requirements`, without a `versionId`.

### Server behavior reported by open-source authors 📚

- It accepts writes to adventures that are already awarded.
- It accepts writes for youth who have left the unit.
- It cannot write for youth whose `userId` is null.

Validate these cases on the client side.

## Writing whole items (bulk) 📦

```
POST /advancements/youth/meritBadges
POST /advancements/youth/ranks
POST /advancements/youth/adventures
POST /advancements/youth/awards
```

The body is an array with one element per youth: `{organizationGuid, userId, <type>: [ {id, …} ]}`, where `<type>` is the same word as in the path. The fields the app's Quick Entry sends:

| Type | Fields in each item |
|---|---|
| meritBadges | `id`, `dateCompleted`, `markedCompletedUserId`, `markedCompletedDate`, `leaderApprovedUserId`, and `dateAwarded` (today) when recording as awarded |
| ranks | `id`, `dateEarned`, `markedCompletedUserId`, `markedCompletedDate`, `leaderApprovedUserId`, `awarded` |
| adventures | `id`, `dateCompleted`, `markedCompletedUserId`, `markedCompletedDate`, `leaderApprovedUserId`, `awarded` |
| awards | `id`, `dateEarned`, `markedCompletedDate`, `leaderApprovedUserId`, `awarded` |

- `markedCompletedUserId` and `leaderApprovedUserId` are the **acting leader's** `userId`.
- **Pre-check:** before posting ranks, the app calls `POST /advancements/verifyUserAdvancement` for each youth. The body is `{advancementType:"rank", advancementId, youthMemberUserId, organizationGuid}`. The app also checks that the youth has not already passed that rank level.
- **Counselor approval of whole badges:** the counselor "To Approve" screen posts to `/advancements/youth/meritBadges` with `[{override:false, userId, meritBadges:[{id, counselorApprovedDate}]}]`.
- **Version:** this call does not send a version. The server uses the youth's current version.

## Starting a merit badge 📦

```
POST /advancements/youth/{userId}/meritBadges
{"organizationGuid": "…", "id": 3, "versionId": 1234, "dateStarted": "2026-06-01"}
```

- **When to call it:** call this before entering requirements, so the youth is on the `versionId` you intend.
- **Version mismatch:** the counselor Bulk Entry page treats youth who started the badge in a different version as **not eligible**.
- **Generic form:** `POST /advancements/youth/{userId}` is the app's generic start call (📦). Its body was not traced. scouting-commons also lists `POST /advancements/youth/{userId}/{advancementType}` for ranks, awards and adventures 📚.
- **Removing a started badge** 📚: scouting-commons lists `DELETE /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}`. The web app does not use it; its effect is unknown.

## Changing the version 📦

```
PUT /advancements/v2/{userId}/{advancementType}/{advancementId}/version
{"versionId": 1234}
```

The app has named shortcuts for merit badges and ranks: `PUT /advancements/v2/{userId}/meritBadges/{meritBadgeId}/version` and `…/ranks/{rankId}/version`.

What the app's version picker on a Scout's merit badge page does (read from the app's code and its English wording on 2026-12-10):

- **Moving ahead one version** shows "Progress will be carried on: Switching versions will carry applicable progress."
- **Skipping a version** warns "You are skipping a version, which will result in the loss of progress. To maintain progress, make sure to move ahead one version at a time."
- **Going back to an earlier version** warns "You are moving to an earlier version, which will result in the loss of progress."
- "One version" counts along the badge's versions in the merit badge catalog, newest first.
- **The picker is disabled** once the badge has a `markedCompletedDate`, and for users who can't edit the Scout's record. Whether a counselor may make this call was not observed.
- A badge not yet in the Scout's record has its version set without the warning.
- Scoutbook Tools (Merit Badge Class) offers only the one-version-ahead move, and skips Scouts whose badge is marked complete.

## Editing one youth's item 📦

```
PUT /advancements/youth/{userId}/{advancementType}/{advancementId}
```

Body fields the app may send:

| Field | When |
|---|---|
| `organizationGuid` | Always |
| `dateCompleted` / `dateEarned` | Completion date. Which name is used depends on the type. |
| `markedCompletedDate` | Entry date |
| `counselorApprovedDate` | Merit badges only |
| `leaderApprovedUserId`, `leaderApprovedDate` | Approval |
| `awarded`, `awardedDate` or `dateAwarded`, `awardedUserId` | Award |

- The app sends only the fields that changed.
- If an edit would **lower** the status, the app calls `/advancements/unapprove` instead.
- The type-specific shortcuts are `PUT /advancements/youth/{userId}/meritBadges/{id}` (e.g. `{organizationGuid, dateCompleted}`), `/ranks/{id}`, `/adventures/{id}` and `/awards/{id}/{userAwardId}`.

## Leader approval for purchase 📦

```
POST /advancements/setToLeaderApproved
{"organizationGuid": "…", "leaderApprovedAdvancements": [
  {"userId": 11111111, "userAwardId": null, "advancementType": "meritBadge", "advancementId": 3,
   "leaderApprovedDate": "2026-08-01", "leaderApprovedUserId": 22222222}
]}
```

- **`advancementType`:** the singular form.
- **Response:** includes a purchase-order ID, `poid`. The app moves the items to its "To Purchase" list (see [payments.md](payments.md)).

## Lowering a status 📦

```
POST /advancements/unapprove
[{"userId": 11111111, "organizationGuid": "…", "advancementId": 3, "userAwardId": null,
  "advancementType": "Merit Badge", "newStatus": "Completed"}]
```

- **`advancementType`:** uses the display form: `Rank`, `Merit Badge`, `Award` or `Adventure`.
- **`newStatus`:** `Not Complete`, `Completed`, `Counselor Approved` or `Leader Approved`.
- **Multiple items:** the body is an array, so many items can be lowered at once.

## Leadership position history 📦

| Method | Path | Notes |
|---|---|---|
| GET | `/advancements/youth/{userId}/leadershipPositionHistory[?summary=true]` | |
| POST | `/advancements/v2/youth/{userId}/leadershipPositionHistory` | Create |
| PUT | `/advancements/v2/youth/{userId}/leadershipPositionHistory/{positionHistoryId}` | The app's bulk update sends one PUT per record |
| DELETE | `/advancements/v2/youth/{userId}/leadershipPositionHistory/{positionHistoryId}` | |

Position IDs come from `GET /lookups/advancements/youthLeadershipPositions` (public).

## Other youth records 📦

| Path | Purpose |
|---|---|
| `POST /advancements/v2/users/awards/{awardId}`, `POST /advancements/v2/users/awards/{awardId}/requirements` | Start an award, or record its requirements. The app's award screens use these (`postUserAward` and `postUserAwardRequirements`). The body shape was not traced. |
| `PUT /advancements/youth/{userId}/awards/{awardId}/{userAwardId}` | Edit one award record |
| `POST /advancements/v2/users/{youthUserId}/comments`, `…/comments/add`, `…/comments/addFile` | Advancement comments, including photo uploads to S3 through a presigned URL. See [calendar-activities-messages.md](calendar-activities-messages.md). |
