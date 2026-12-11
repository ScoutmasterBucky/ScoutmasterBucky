# Merit badge counselors and classes

Counselor profiles, linking counselors to youth, counselor "classes", and blue cards. Everything here needs a token 🔒. Bodies come from the official web app 📦.

Who can do what (from the web app's screens and messages):

- **Counselors** see their own dashboard and can:
  - drop badges from their profile ("effective the following day"),
  - create classes,
  - enter and approve requirements for the youth assigned to them.
- **Unit leaders and advancement administrators** can search counselors and assign them to youth.
- **Council registrar tools** are the only place where merit badges are *added* to a counselor's profile. The web app says so; the API may still refuse the add call for everyone else.
- **District and council advancement administrators** can assign badges only while searching by district or council.

### What the official counselor guide says (read 2026-12-08)

The Scoutbook knowledge base article [Scoutbook Plus Merit Badge Counselor Guide](https://help.scoutbook.scouting.org/knowledge-base/scoutbook-plus-merit-badge-counselor-guide/) describes the same screens from the user's side. Points that matter for tools:

- **Registration first.** A counselor registers with their council for the position and specific badges. The position appears in Scoutbook Plus within about 24 hours. Counselors pick their council or district position in the position menu before working.
- **Counselors can connect themselves** to a youth for a badge with the youth's last name and member ID ("Add Youth", or "Bulk Actions → Add Youths" for several at once). This is the `assignToYouth` call with the counselor's own member ID.
- **Unit leaders with "Edit" and "MBC Search" rights** can assign a counselor, one youth at a time from the youth's badge page or in bulk from the MB Counselor menu. Unit Key 3 members and delegates manage those rights in the Permissions Manager.
- **Search results** only include counselors approved by their council for that badge.
- **Bulk sign-off:** "Bulk Actions → Merit Badge Bulk Entry", pick the badge and version, then the youth on the left and the requirements on the right, with one date and a "signed off" checkbox. This is Variant 1 on [youth-advancement.md](youth-advancement.md#variant-1-counselor-bulk-entry).
- **Unit approval is separate.** After the counselor approves a whole badge, the unit must still approve it before the system treats it as earned.
- **Un-approving** a requirement is only possible while the unit has not approved the badge.
- **Reports:** the "MB In-Progress – MBC View" report shows counselors their youths' progress, with a short delay after changes.

## Endpoint summary

| Method | Path | Purpose |
|---|---|---|
| GET | `/advancements/v2/meritBadges/counselors/{memberId}/profile` | Counselor profile, including the badges they counsel |
| GET | `/advancements/v2/meritBadges/counselors/{personGuidOrMemberId}/dashboard` | Counselor dashboard: youth assigned and their badge status |
| POST | `/advancements/v2/meritBadges/counselors/search` | Search counselors (paginated) |
| POST | `/advancements/v2/meritBadges/counselors/assignMeritBadges` | Add badges to a counselor's profile |
| POST | `/advancements/v2/meritBadges/counselors/removeMeritBadges` | Remove badges from a counselor's profile |
| POST | `/advancements/v2/meritBadges/counselors/assignToYouth` | **Bulk:** assign a counselor to youth for badges |
| POST | `/advancements/v2/meritBadges/counselors/youths/assigned` | Which counselors are assigned to which youth |
| POST | `/advancements/v2/meritBadges/counselors/youths/removeMeritBadges` | Unlink a counselor from specific badges of specific youth |
| POST | `/advancements/v2/meritBadges/counselors/removeFromYouth` | Unlink a counselor from youth entirely |
| GET | `/advancements/v2/meritBadges/counselors/classes?counselorMemberId=` | A counselor's classes |
| POST | `/advancements/v2/meritBadges/counselors/classes` | Create a class |
| PUT | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}` | Rename or redescribe a class |
| DELETE | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}` | Delete a class |
| POST | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts` | Add scouts to a class |
| POST | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts/removeMembership` | Remove scouts from a class |
| POST | `/advancements/v2/organization/{organizationGuid}/meritBadges/printBlueCard` | Blue cards for a unit's youth (returns a file) |
| POST | `/advancements/v2/organization/meritBadges/printBlueCard` | Blue cards in bulk from the counselor side (returns a file) |
| GET | `/advancements/meritBadges/counselors/{userId}/profile` | Older v1 profile path (📚 dlaporte) |

Counselors are identified by **memberId** everywhere on this page, and youth too: `youthMemberId`, `scoutMemberIds`.

## Counselor profile and dashboard

- **Profile:** `GET …/counselors/{memberId}/profile`. The badges the counselor counsels, in `meritBadges[]`, each look like `{meritBadgeId, meritBadgeName, effectiveDt, expiryDt, createdBy, createdDt, lastModifiedBy, lastModifiedDt}`.
- **Linked Scouts** 👀: the profile's `youths[]` lists every Scout linked to the counselor, by badge, in every status. **Scoutbook's own dashboard page builds its per-badge Scout list from this**, not from the dashboard endpoint.
  - **Each Scout** has `userId`, `memberId` (a plain number here), `personGuid`, `firstName`, `middleName`, `lastName`, `nickName`, `suffix`, `gender`, `dob`, `effectiveDt`, `expiryDt`, `parentMemberId` and the parent's names, `hasEmail`, `hasParentGuardianEmail`, the audit fields, and `meritBadgesCounseling[]`.
  - **Each `meritBadgesCounseling` entry** is `{meritBadgeId, meritBadgeName, status, statusId, version, versionId}`, with `version` (the year) and `versionId` as numbers. A badge goes through these statuses in order: Started, Leader Signed, Completed, Counselor Approved, Leader Approved, Awarded (the order is from a counselor). `statusId` values seen: 1 Started, 2 Leader Signed, 5 Leader Approved, 6 Awarded, so Completed and Counselor Approved are likely 3 and 4. A badge that is linked but not started yet has `status`, `statusId`, `version` and `versionId` all `null`.
  - **Status values seen:** `Started`, `Leader Signed`, `Counselor Approved`, `Leader Approved` and `Awarded`.
- **Active badges only:** the web app treats a badge as active when today falls between `effectiveDt` and `expiryDt` (a null expiry means open-ended).
- **Dashboard** 👀: `GET …/counselors/{memberId}/dashboard` returns a plain array, one entry per Scout connected to the counselor, with badge records for **only some in-progress badges**. In one counselor's data it had 11 of the 47 Scouts the profile listed for a badge, all `Started` or `Leader Signed`. What decides who appears is not known. Scoutbook's dashboard page reads it for its "To Approve" lists (requirements and badges waiting for approval). For the list of linked Scouts, use the profile's `youths[]`.
  - **Each Scout** has `userId` (number), `memberId` **as a one-item array** (`[123456789]`), `personGuid`, `firstName`, `middleName`, `lastName`, `nickName`, `suffix`, `gender`, `dob`, `effectiveDt`, `expiryDt`, the created and modified audit fields, and `meritBadges[]`.
  - **`meritBadges[]`** holds the Scout's record for in-progress badges connected to this counselor, and is often empty.
  - **Each badge entry** has `meritBadgeId`, `name`, `versionId` (a number), `version` (the year, a string), `status`, `statusId`, `dateStarted`, `dateCompleted`, `percentCompleted` (a fraction such as `0.83`), `isEagleRequired`, `assignedCounselorUserId`, `leaderSignedDate`, `leaderSignedUserId`, `checkedRecordedDate`, `checkedRecordedUserId`, `poid`, `akelaId`, `requirements` (seen empty), and the `markedCompleted*`, `counselorApproved*`, `leaderApproved*` and `awarded*` fields (each a date, user ID, first and last name). Unset values are `null`.
  - **Status values seen:** `Started` and `Leader Signed`. See [youth-advancement.md](youth-advancement.md#merit-badge-requirement-records-) for what "Leader Signed" may mean.
  - For requirement-by-requirement detail, read each Scout's record with `GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements`. A counselor's token could read it for every Scout linked to them.

## Searching counselors 📦

```
POST /advancements/v2/meritBadges/counselors/search
{
  "organizationGuid": "<council or district GUID>",
  "zipCode": "75001", "milesAway": 25,
  "meritBadges": [3],
  "firstName": "Pat", "lastName": "Sm%",
  "counselorAvailability": "…",
  "pagination": {"perPage": 100, "currentPage": 1}
}
```

**Body fields** (all optional, depending on the search mode):

| Field | Meaning |
|---|---|
| `organizationGuid` | Council or district GUID |
| `nonUsCounselors` | Boolean. Used instead of a GUID for counselors outside the US. |
| `zipCode`, `milesAway` | Search near a ZIP code |
| `meritBadges` | Array with one badge ID |
| `firstName`, `lastName` | Must be sent together. The UI's `*` wildcard is sent as `%`. |
| `email`, `memberId` | Only sent together with a name |
| `counselorAvailability` | Availability filter |
| `pagination` | `{perPage, currentPage}` |

**Response:** `{records:[…], pagination:{perPage, currentPage, totalRecords}}`.

- **Paginated:** this is one of the few paginated endpoints.
- **Client-side filtering:** the app hides counselors with no currently-active badges, and marks some as excluded because of expired Youth Protection training (`SYT_EXPIRED`).
- **Errors:** a 400 whose `errorDesc` contains "not have …" is shown as a permissions message.

## Adding and removing a counselor's badges 📦

```
POST /advancements/v2/meritBadges/counselors/assignMeritBadges
[{"memberId": 123456789, "meritBadges": [{"meritBadgeId": 3, "effectiveDt": "2026-12-08"}]}]

POST /advancements/v2/meritBadges/counselors/removeMeritBadges
[{"memberId": 123456789, "meritBadges": [{"meritBadgeId": 3}]}]
```

Removing badges also removes the counselor from every youth they counsel for those badges. The UI warns about this.

## Assigning a counselor to youth (bulk) 📦

From the "Bulk Assign Counselor to Youth" page:

```
POST /advancements/v2/meritBadges/counselors/assignToYouth
[
  {
    "counselorMemberId": 123456789,
    "youths": [
      {"effectiveDt": "2026-12-08", "youthMemberId": 234567890, "youthLastName": "Doe",
       "meritBadgesCounseling": [{"meritBadgeId": 3}]}
    ]
  }
]
```

- **Many youth per call:** one call can assign many youth. The page assigns one badge at a time, but `meritBadgesCounseling` is an array.
- **`youthLastName`:** sent alongside the member ID. It may serve as a cross-check.
- **Counselors linking themselves** ("Add Youth", "Bulk Actions → Add Youths" and the dashboard's Assign button) send the same body **without `effectiveDt`**, with their own member ID as `counselorMemberId`. The bulk form leaves out badges a youth is already linked to. Read from the app's code on 2026-12-10.
- **Status 207:** the app counts only 200 as success. A 207 means some youth were refused, and the body is the per-youth list below.
- **Errors:** on failure the body is an array of per-youth results, `[{youthMemberId, processed: false, message}]`. Successful youth have `processed: true`. A body of `[{errorDesc}]` is a whole-request failure.
- **No current registration:** a member ID with no current youth registration fails the whole request with a 409 and a plain object, not an array: `{"errorCode": "C409", "message": "Conflict", "errorDesc": "There is no active youth position for the given memberId - memberId: <id>"}`. The answer has no per-youth rows, so with several Scouts in one request it can't say who else was or wasn't linked (only seen with one Scout so far). Scoutbook Tools therefore links one Scout per request, each sent as soon as the one before is answered, and shows `errorDesc` (the useful part) by that Scout's name.
- **Eligibility:** the page lists some youth as "Not Eligible", for example youth outside the unit or without the right registration. Read the dashboard or roster first.

Reading assignments: `POST …/counselors/youths/assigned`. The body is built by the caller; it was not traced.

## Removing counselor links 📦

```
POST /advancements/v2/meritBadges/counselors/youths/removeMeritBadges
{"counselorMemberId": 123456789, "youths": [{"youthMemberId": 234567890, "meritBadges": [3, 17]}]}

POST /advancements/v2/meritBadges/counselors/removeFromYouth
[{"counselorMemberId": 123456789, "youths": [{"youthMemberId": 234567890}]}]
```

The first takes a single object; the second takes an array.

- **The dashboard's "Remove Youth" dialog** sends one `youths/removeMeritBadges` with every picked youth and badge. Then it sends `removeFromYouth` for the youth whose every linked badge was removed, which takes them off the counselor's list. Youth left with no badges otherwise stay in the profile's `youths[]` with an empty `meritBadgesCounseling`. Read from the app's code on 2026-12-10.
- **A row's own "Unassign" button** (the dashboard's per-badge lists and class lists) asks "Do you want to stop counseling this Merit Badge for {name}?" and sends `youths/removeMeritBadges` for that one badge. It never sends `removeFromYouth`, so a Scout whose last badge is unassigned stays on the list with no badges.
- **Answers:** the page counts any 2xx as success. On failure it shows the body's `errorDesc`. If the second call fails, it says "Merit badges were removed, but unassigning the counselor from the youth(s) failed." The success body was not observed.
- **Scoutbook Tools' Unlink Scouts** sends the same calls, one Scout at a time. An option decides whether a Scout left with no badges also gets `removeFromYouth` (like Remove Youth) or stays on the list (like Unassign).

## Counselor classes 📦

A class is a counselor's named group of scouts for one merit badge. The counselor "Class Entry" page signs off requirements for the whole class at once (see [workflows/merit-badge-class-signoff.md](workflows/merit-badge-class-signoff.md)).

```
GET /advancements/v2/meritBadges/counselors/classes?counselorMemberId=123456789

POST /advancements/v2/meritBadges/counselors/classes
{"className": "Camp Session 2", "classDescription": "Tuesday/Thursday", "meritBadgeId": 3,
 "counselorMemberId": 123456789, "scoutMemberIds": [234567890, 345678901]}

PUT /advancements/v2/meritBadges/counselors/classes/{counselorClassId}
{"className": "…", "classDescription": "…"}

POST /advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts
{"scoutMemberIds": [456789012]}

POST /advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts/removeMembership
{"scoutMemberIds": [234567890]}

DELETE /advancements/v2/meritBadges/counselors/classes/{counselorClassId}
```

- **Class object fields:** `counselorClassId`, `className`, `classDescription`, `scoutbookId` (the merit badge ID), `meirtBadgeName` (sic, a typo in the API), `scouts:[{scoutMemberId, …}]`.
- **Creating needs scouts:** the app refuses to create an empty class.
- **Who can be added:** the app only offers youth already assigned to this counselor for this badge. Assign the counselor first, then build the class.
- **Changing a class:** the app sends the name and description change, then the added scouts, then the removed scouts, as separate calls.

## Blue cards 📦

```
POST /advancements/v2/organization/{organizationGuid}/meritBadges/printBlueCard
POST /advancements/v2/organization/meritBadges/printBlueCard
```

- **Response:** a **file (binary blob)**, not JSON. It is most likely a PDF.
- **Request body:** built by the caller (`payload`). Its fields were not traced.
- **Where the app uses them:** the unit's "Blue Card Bulk Print" and the counselor's bulk print.
