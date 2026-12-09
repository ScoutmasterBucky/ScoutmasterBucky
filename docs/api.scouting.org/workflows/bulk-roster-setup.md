# Workflow: set up a unit roster in bulk

"Bulk add youth" can mean two different things, and the API treats them very differently:

1. **Making someone a member of the unit.** That is registration: an application, fees, council approval. It lives in the my.scouting.org registration system. See [Part 1](#part-1-getting-people-onto-the-roster).
2. **Organizing people who are already members.** Dens and patrols, den chiefs, youth leadership positions, adult roles, parent links, merit badge counselors. Scoutbook Plus has bulk calls for most of this. See [Part 2](#part-2-organizing-people-who-are-already-on-the-roster).

Everything on this page needs a token 🔒 from a leader with the right permissions in that unit. Bodies come from the official web apps 📦 unless marked 📚; none of the writes were sent while researching.

## What the tool needs as input

A sheet with one row per person, as a committee chair or den leader would keep it:

| Column | Used for |
|---|---|
| Member ID | Matching to the roster. Names alone are not reliable. |
| First and last name | A cross-check against the roster, and shown to the user before saving |
| Den or patrol | Sub-unit placement (Part 2, step 2) |
| Youth position (optional) | Patrol leader, scribe, denner and so on (step 4) |
| Parent member IDs (optional) | Parent invitations (step 5) |

## Part 1: getting people onto the roster

A tool cannot skip registration. What it can do:

- **Point families to online registration.** Families apply through the unit's BeAScout pin, and a unit leader accepts each application on my.scouting.org. The unit's pin settings can be read (see [organizations-and-rosters.md](../organizations-and-rosters.md#why-there-is-no-add-youth-to-unit)).
- **Prepare the paperwork for the registrar.** A tool can turn a sign-up sheet into a checklist of who still needs to apply. The ZIP code lookup and the unit profile are useful here.
- **Know what the registration system offers.** [registration.md](../registration.md) has the calls my.scouting.org uses:
  - a unit accepts online applications one at a time (unit acceptance roles);
  - a Key 3 transfers members in from another unit, or several at once from the Organization Manager roster;
  - a Unit Key 3 pays the unit's renewal;
  - a council registrar uploads a CSV of new members or builds a recharter batch.

  They take fees, run validation and change the council's records, so they are out of scope for a Scoutmaster Bucky tool unless Scouting America approves it. A tool can still read: for example, list who is due for renewal from `orgYouths` with `includeRegistrationDetails: true` and remind the families.

After registration is processed, the new member appears in the unit's roster in Scoutbook Plus. A tool should then pick up from Part 2.

## Part 2: organizing people who are already on the roster

### Step 1: read the roster and match the sheet

```
GET /organizations/v2/units/{organizationGuid}/youths
GET /organizations/v2/units/{organizationGuid}/adults
GET /organizations/v2/units/{organizationGuid}/parents
GET /organizations/v2/units/{organizationGuid}/subUnits
```

See [organizations-and-rosters.md](../organizations-and-rosters.md#rosters).

- Match each sheet row on **member ID**, then compare names. Show every mismatch and every row that is not on the roster before doing anything.
- Keep `userId`, `memberId` and `personGuid` for each match. Different calls below need different ones.
- A youth with `userId: null` has never had a Scoutbook record. Leave them out and say so.
- Optionally check expiry with `POST …/{organizationGuid}/orgYouths` and `{includeRegistrationDetails: true}`. Someone whose registration has lapsed should be flagged, not placed.

### Step 2: create dens or patrols and place youth

For each den or patrol in the sheet that does not exist yet:

```
POST /organizations/v2/units/{organizationGuid}/{den|patrol}/add
{ "subUnitName": "3", "subUnitApproved": true, "forumEnabled": false, "denType": "wolves", "showDlEvents": true }
```

The response's `id` is the new sub-unit ID. Then add all its youth in **one** call:

```
POST /organizations/v2/units/{organizationGuid}/{den|patrol}/{subUnitId}/youths
[ { "userId": 12345678, "positionId": 100, "parentUserIds": [23456789] } ]
```

- `positionId` depends on the sub-unit: patrol 111, Lion 209, Tiger 99, Wolf 100, Bear 101, Webelos 102, Arrow of Light 363, any other den 222. The full table is in [organizations-and-rosters.md](../organizations-and-rosters.md#add-youth-post-subunittypesubunitidyouths-bulk).
- `parentUserIds` comes from the `parents` roster. Leave it out for a youth with no parents listed.
- Den names must start with a digit (except Arrow of Light dens) and use only the characters the web app allows. Check this before sending.
- **Moving** a youth: remove them from the old sub-unit with `DELETE …/{subUnitId}/users?userId=…`, then add them to the new one. Whether the add alone moves them was not traced; do the removal explicitly.
- If a new sub-unit got no members at all, delete it again, as the web app does.

### Step 3: den leaders and patrol admins

```
POST /organizations/v2/units/{organizationGuid}/{den|patrol}/{subUnitId}/adults
[ { "userId": 34567890, "positionIds": [151], "permissionsForAllScouts": [3], "isSubUnitAdmin": true } ]
```

Use `[151]` (Den Admin) for a den and `[152]` (Patrol Admin) for a patrol. This gives the adult access to that sub-unit in Scoutbook Plus. It does **not** make them a registered den leader; that is a registered position (step 6).

### Step 4: youth leadership positions

```
POST /organizations/v2/units/{organizationGuid}/leadershipPositions
[ { "userId": 12345678, "positionId": 5, "dateStarted": "2026-09-01", "approved": true, "patrolId": 456 } ]
```

- Position IDs come from the public `GET /lookups/advancements/youthLeadershipPositions` ✔. For example 3 Senior Patrol Leader, 5 Patrol Leader, 15 Scribe, 104 Denner.
- Send `patrolId` only for patrol-level positions.
- Read the current positions first (`GET` on the same path) and end old ones with a `PUT` that sets `dateEnded`, instead of leaving two Patrol Leaders in the same patrol.
- These records count toward rank requirements, so the dates matter. See [organizations-and-rosters.md](../organizations-and-rosters.md#youth-leadership-positions-unit-level).

**Den chiefs** are separate: `POST /organizations/v2/{organizationGuid}/denChief/add` for a youth already in the pack, or the four-step email confirmation for a youth from a troop (see [organizations-and-rosters.md](../organizations-and-rosters.md#den-chiefs)). The confirmation needs the other unit to answer, so a tool can only start it.

### Step 5: connect parents

For each youth whose parent is in the sheet but not in the `parents` roster:

1. `POST /persons/v2/relationshipSearch` with the parent's member ID, names and date of birth.
2. `POST /persons/v2/{youthPersonGuid}/parentGuardianInvitation/create` with `initiatedBy: "InvUL"`.

The parent must accept the invitation themselves, so the tool should finish with a list of who was invited and is still pending. Invitations sit behind a feature flag and may not be available to every unit. See [persons.md](../persons.md#connecting-a-parent-to-a-youth-).

### Step 6: adult positions (registered and functional)

The Position Manager calls in [organizations-and-rosters.md](../organizations-and-rosters.md#adult-positions-position-manager) change **registered** positions, which is part of the unit's registration. The web app:

- expires functional positions, then assigns functional ones, then sends one `reassignPositions` call for registered ones;
- locks the screen for 120 seconds afterwards.

A tool should do the same, in that order, and wait between saves. Check each adult's Youth Protection Training (`GET /persons/v2/{personGuid}/trainings/ypt`) before giving them a position that requires it. Most units will prefer to make these changes by hand, because a mistake changes the council's records.

### Step 7: merit badge counselors for the unit's Scouts

If the unit wants every Scout in a class or patrol assigned to a counselor:

```
POST /advancements/v2/meritBadges/counselors/assignToYouth
[ { "counselorMemberId": 123456789,
    "youths": [ { "effectiveDt": "2026-12-08", "youthMemberId": 234567890, "youthLastName": "Doe",
                  "meritBadgesCounseling": [ { "meritBadgeId": 3 } ] } ] } ]
```

One call can hold many youth. The response lists failures per youth. See [merit-badge-counselors.md](../merit-badge-counselors.md#assigning-a-counselor-to-youth-bulk-) and, for running the class itself, [merit-badge-class-signoff.md](merit-badge-class-signoff.md).

## Order and safety

- **Preview first.** Show the full list of changes (sub-units to create, who moves where, positions started and ended, invitations sent) and get one confirmation.
- **Read, write, read again.** After each step, re-read the roster or sub-unit list and compare with what was intended. Bulk calls can return 200 while some rows failed.
- **One unit at a time.** Every call is scoped to one `organizationGuid`. Never mix units in one run.
- **Don't retry writes blindly.** Retrying a sub-unit create makes a second den; retrying an invitation sends a second email.
- **Keep a log** of what was sent, so a leader can undo it by hand.
- The general guardrails in [building-tools.md](../building-tools.md#guardrails-for-bulk-writes) apply.

## Open questions

- Does adding a youth to a new den remove them from their old den, or can a youth sit in two?
- What does `permissionsForAllScouts: [3]` grant?
- Are den admin (151/152) assignments visible on my.scouting.org, or only in Scoutbook Plus?
- Do leadership position writes return per-row results like the advancement bulk writes?
