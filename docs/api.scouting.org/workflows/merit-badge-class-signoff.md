# Workflow: sign off a merit badge class in bulk

A counselor teaches a merit badge to a group of Scouts, often from several units, and wants to record what each Scout finished. This page strings together the calls from the reference pages into one plan. Every step needs the counselor's token 🔒 unless marked public.

## Choose the route

| Route | Who does it | Calls | When it fits |
|---|---|---|---|
| **A. Counselor, through the API** | The registered counselor, with a userscript on advancements.scouting.org | Steps 1–8 below | Classes with Scouts from many units; the counselor has their own account |
| **B. Unit leader, through the API** | A unit leader, for that unit's Scouts only | Roster, status check, one write per badge | A unit recording results a camp or merit badge college sent home, with counselor cards in hand |
| **C. Unit, through the camp import** | A unit leader with import rights, for that unit's Scouts only | One file upload | The same, when the camp provides a Black Pug file |
| **D. By hand in Scoutbook Plus** | The counselor | None | Small classes; the official Bulk Entry page already does this |

Route D is worth stating: the official "Merit Badge Bulk Entry" page already signs off the same requirements for many Scouts at once. A tool earns its place by doing the parts that page doesn't: reading a class sign-in sheet, connecting the counselor to every Scout in one go, and handling Scouts who finished different requirements.

## Route A: counselor through the API

### What the tool needs as input

One row per Scout, as a counselor would collect it at the class:

| Field | Example | Why |
|---|---|---|
| Last name | `Doe` | Checked by the server together with the member ID |
| Member ID | `234567890` | How counselors identify Scouts |
| Requirements completed | `1, 2a, 2b, 3` | Numbers as printed in the requirements |
| Date completed | `2026-07-15` | Per Scout, or one date for the whole class |

Plus the badge, and optionally the version, which the tool can default to the current one.

### Step 1: check the counselor can counsel this badge

```
GET /advancements/v2/meritBadges/counselors/{counselorMemberId}/profile
```

The badge must be in the profile with today between `effectiveDt` and `expiryDt`. The counselor's member ID is the `mid` claim in their token. If the badge is missing, stop: only the council can add it.

### Step 2: get the requirement IDs (public ✔)

```
GET /advancements/v2/meritBadges                     (find the badge ID and its versions)
GET /advancements/meritBadges/{meritBadgeId}/requirements?versionId={versionId}
```

Map the requirement numbers from the sign-in sheet (`2a`) to requirement IDs. See [advancement-catalog.md](../advancement-catalog.md#requirements-v1-). Keep the versionId: requirement IDs belong to one version.

Send only the lowest-level requirements (the ones without sub-requirements); the server works out the parents (📚 pkaeding/scoutbook-xls).

### Step 3: connect the counselor to every Scout

```
POST /advancements/v2/meritBadges/counselors/assignToYouth
[{"counselorMemberId": 123456789,
  "youths": [
    {"effectiveDt": "2026-07-15", "youthMemberId": 234567890, "youthLastName": "Doe",
     "meritBadgesCounseling": [{"meritBadgeId": 3}]},
    …
  ]}]
```

- One call covers the whole class. The official guide says counselors may connect themselves with the Scout's last name and member ID.
- **The counselor's own pages send no `effectiveDt`.** "Add Youth" and "Bulk Actions → Add Youths" on the counselor dashboard send only `youthMemberId`, `youthLastName` and `meritBadgesCounseling` (read from the app's code on 2026-12-10). The leader's "Bulk Assign Counselor to Youth" page adds `effectiveDt`. The counselor's form, without `effectiveDt`, works for a counselor ✔ (2026-12).
- Read the per-Scout result (`processed: true` or `false` with a `message`). A mismatched last name or member ID shows up here. Report those rows to the counselor and leave them out of later steps.
- **207 means some were refused.** The app counts only 200 as success, and on 207 shows the refused rows from the per-Scout list. A message containing "active youth position" gets its own wording in the app ("no youth position"). The bulk Add Youths form drops badges a Scout is already linked to for before sending.
- Already-connected Scouts: the behavior was not observed. Reading the linked Scouts (step 4) before assigning, and skipping Scouts already listed, avoids the question.

See [merit-badge-counselors.md](../merit-badge-counselors.md#assigning-a-counselor-to-youth-bulk-).

### Step 4: read the linked Scouts for userIds, versions and status

```
GET /advancements/v2/meritBadges/counselors/{counselorMemberId}/profile
```

👀 The profile's `youths[]` lists every Scout linked to the counselor. Each has `userId` (needed for writes), `memberId`, and `meritBadgesCounseling[]` with one entry per linked badge: `meritBadgeId`, `status`, `versionId` and `version`. Don't use the dashboard endpoint for this: it leaves out many linked Scouts. The full shapes are in [merit-badge-counselors.md](../merit-badge-counselors.md#counselor-profile-and-dashboard).

- **Status:** skip Scouts whose badge is already Counselor Approved, Leader Approved or Awarded. Scoutbook's Class Entry does the same ("Youth already has this Merit Badge completed"). "Leader Signed" comes between Started and Completed, so don't treat it as finished.
- **Version:** Class Entry also refuses a Scout whose badge is `Started` in a different version from the one chosen.
- **Version:** the official Bulk Entry page treats Scouts who started the badge in a different version as not eligible. Group Scouts by `versionId` and send one write per group, using that version's requirement IDs. If the class used a newer version than a Scout started, the Scout's unit can change the version (see [youth-advancement.md](../youth-advancement.md#changing-the-version-)); the tool should not do that silently.
- **Not started:** assigning a counselor doesn't start the badge. Until something is recorded, the profile's entry for it has `versionId`, `version`, `statusId` and `status` all `null`. Scoutbook's own Bulk Entry calls such a badge "Not Started" (it needs both a version and a status) and lists the Scout under whichever version is chosen, so don't treat these Scouts as being on a different version. The first requirements write starts the badge on the version it names.

### Step 5 (optional): check what is already recorded

```
GET /advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements
```

One call per Scout. Leave out requirements that already have a `counselorApprovedDate`, so the write only adds what is new. Don't go by `status`: a requirement with both a counselor and a leader approval reads "Leader Approved". The row shape is in [youth-advancement.md](../youth-advancement.md#merit-badge-requirement-records-).

👀 A counselor's token could read this for every Scout linked to them. If it ever returns 403, fall back to the badge status from step 4.

Each requirement is in one of four states:

- **Nothing** recorded.
- **Completed:** `completed` is `"True"` or there is a `dateCompleted`. It still needs approval.
- **Leader approved:** `leaderApprovedDate` or `approved: true` (or a row `status` of `Leader Approved`) with no counselor approval. Scoutbook doesn't let the counselor approve a requirement a leader already approved (reported by a counselor, 2026-12-10), so leave it out of the write.
- **Counselor approved:** `counselorApprovedDate`, or a row `status` of `Counselor Approved`. It's done. A row with both approvals counts as counselor approved.

### Step 6 (optional): create a class

```
POST /advancements/v2/meritBadges/counselors/classes
{"className": "Fall MB College – Chemistry", "classDescription": "Saturday session",
 "meritBadgeId": 3, "counselorMemberId": 123456789, "scoutMemberIds": [234567890, …]}
```

A class makes the group show up on the counselor's Class Entry page later. Only Scouts already connected to the counselor for the badge can be in it, so this comes after step 3.

### Step 7: sign off the requirements

```
POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements
[
  {"userId": 11111111, "versionId": 1234,
   "requirements": [
     {"id": 50001, "started": true, "completed": true,
      "dateCompleted": "2026-07-15", "markedCompletedDate": "2026-07-20",
      "counselorApprovedDate": "2026-07-15",
      "comments": {"body": "Fall MB College"}}
   ]},
  …
]
```

- This is the counselor Bulk Entry body (Variant 1 on [youth-advancement.md](../youth-advancement.md#variant-1-counselor-bulk-entry)), except that each Scout can have a different list, as the Class Entry page does.
- **No `organizationGuid`:** counselor screens don't send it.
- **`counselorApprovedDate`:** include it only if the counselor is signing off, not just recording progress.
- **`markedCompletedDate`:** the day of entry (today).
- **Only move requirements up, never down,** using what step 5 found:
  - When approving, a requirement with nothing gets the completion fields and `counselorApprovedDate`. One already completed gets only `{id, counselorApprovedDate}`, keeping its own completion date. One already approved, by the counselor or a leader, is left out.
  - When only recording completion, a requirement with nothing gets the completion fields. One already completed or approved is left out.
  - Never send `completed: false` or blank dates: this workflow doesn't take anything away.
- **One call per version group,** and split very large classes into batches of about 25 Scouts so a failure is easy to isolate (a cautious choice, not a known limit).
- **Smaller calls work too** ✔: one Scout per call, and one requirement per call (2026-12-10 to 2026-12-14).
  - A whole badge for one Scout can be slow when the badge has many requirements, such as Emergency Preparedness (reported 2026-12-14). Splitting a Scout's requirements into calls of about 10 keeps each one quick, and each Scout's result can be shown as it comes back.
  - Send one Scout's calls one after another. Calls for several Scouts at once have not been tested.
  - Once a Scout's last call is answered, read their record again (step 5's call) to confirm what was saved.
- **Stop on an answer that means the rest would fail too** (401, 403, 5xx or no answer): let calls already sent finish, and send nothing more.

Then check every `requirements[].status` in the response, even on a 200 (see [youth-advancement.md](../youth-advancement.md#responses-from-bulk-writes)). Show the counselor a per-Scout summary, and do not resend the batch.

### Step 8 (optional): approve whole badges

When a Scout has finished every requirement, the counselor can approve the whole badge:

```
POST /advancements/youth/meritBadges
[{"override": false, "userId": 11111111, "meritBadges": [{"id": 3, "counselorApprovedDate": "2026-07-15"}]}]
```

This is what the counselor "To Approve" screen sends. Make it a separate, explicit action: a counselor may want to review partials before approving.

### What happens next (not the counselor's job)

The Scout's unit still has to:

1. Leader-approve the badge (the unit "To Approve" tab; Variant 4 on [youth-advancement.md](../youth-advancement.md#variant-4-unit-leader-approval)).
2. Move it to purchase (`setToLeaderApproved`, which can create a purchase order).
3. Mark it awarded at a court of honor.

The official guide says a badge is not considered earned until the unit approves it.

## Route B: unit leader through the API

This is what pkaeding/scoutbook-xls (Apache-2.0) does with a Black Pug event registration export 📚. A unit leader records results for the unit's own Scouts and leader-approves them in the same write:

1. **Roster:** `POST /organizations/v2/{organizationGuid}/orgYouths` with `{includeRegistrationDetails: true, includeExpired: true}`, to map each member ID to the Scout's `userId` (see [organizations-and-rosters.md](../organizations-and-rosters.md#rosters-with-registration-details-post-organizationguidorgyouths-and-orgadults-)).
2. **Requirement IDs:** as in step 2 above.
3. **Current status, many Scouts at once:** `GET /advancements/v2/organization/{organizationGuid}/meritBadges/{meritBadgeId}/userRequirements?memberId=a,b,c` (see [youth-advancement.md](../youth-advancement.md#requirement-status-for-many-youth-)). Skip what is already done.
4. **Write:** `POST /advancements/v2/youth/meritBadges/{meritBadgeId}/requirements` with `[{organizationGuid, userId, versionId, requirements: [{id, started, completed, dateCompleted, markedCompletedDate, approved, leaderApprovedUserId, leaderApprovedDate}]}]`, leaf requirements only. This is the leader approval form (Variant 4), with no `counselorApprovedDate`.
5. **Check** every `requirements[].status`. pkaeding reports the response as `[{userId, percentCompleted, requirements: [{id, status, …}]}]`.

Use this route only when the unit has the counselor's sign-off on paper (the blue card or a camp report). It records leader approval, not counselor approval, so it is not a way for a unit to skip the counselor.

## Route C: the unit's camp import

A unit leader can upload a CSV of merit badge results on the roster's Import File page (see [imports.md](../imports.md#summer-camp-merit-badge-import-)). Switches choose whether to import requirements, complete badges and leader-approve.

For a tool, this means generating one file per unit from the class results. The catch: the CSV column layout is not documented. Before building this, get a real camp export (Black Pug) and the council's guidance, and test with one Scout.

## Problems to expect

| Problem | What the tool should do |
|---|---|
| Last name doesn't match the member ID | Step 3 reports it per Scout. Show it; don't guess spellings. |
| Scout started an older version | Group by version (step 4). Warn when the class covered requirements that don't exist in the Scout's version. |
| Scout's badge already approved or awarded | Skip, and say so. |
| Token expires partway | Check `exp` before starting; stop at the first 401 and report what was done. |
| Network error on the write | Don't resend. Re-read the dashboard or the Scout's requirements, then decide. |

## Open questions

- Does `assignToYouth` start the badge for a Scout who hasn't started it, and on which version?
- Can a counselor read `/advancements/v2/youth/{userId}/meritBadges/{id}/requirements` for Scouts outside their unit?
- What does the counselor form of the bulk write return? pkaeding records `[{userId, percentCompleted, requirements: [{id, status}]}]` for the unit-leader form; the counselor form is probably the same but has not been seen.
