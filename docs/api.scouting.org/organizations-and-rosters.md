# Organizations, rosters and sub-units

This page covers reading a unit's roster, the unit profile, dens and patrols, den chiefs, youth leadership positions, adult positions, the roster "Quick Entry" records, and searching for units. Everything here needs a token 🔒 unless marked otherwise.

## The short version for tool builders

- **Read the roster first.** `GET /organizations/v2/units/{organizationGuid}/youths` returns every youth with `userId`, `memberId` and `personGuid`. That is how a tool maps the memberIds that people type (or that counselor pages use) to the userIds that advancement writes need.
- **Youth with `userId: null` cannot be written to.** They show up on rosters, but no advancement call accepts them. Report them; don't guess.
- **Nothing in Scoutbook Plus adds a youth or adult to a unit.** Membership comes from the registration system (applications, transfers, renewals and council uploads, all on [registration.md](registration.md)). What a tool *can* do in bulk here is put existing members into dens and patrols, assign youth leadership positions, and assign merit badge counselors. See [workflows/bulk-roster-setup.md](workflows/bulk-roster-setup.md).
- **Dens and patrols are fully writable.** You can create, rename and delete them and add or remove members (see [Dens and patrols](#dens-and-patrols-sub-units)).

## Endpoint summary

| Method | Path | Purpose | Src |
|---|---|---|---|
| GET | `/organizations/v2/units/{organizationGuid}/youths` | **Youth roster** | 📦📚 |
| GET | `/organizations/v2/units/{organizationGuid}/adults` | Adult roster | 📦📚 |
| GET | `/organizations/v2/units/{organizationGuid}/parents` | Parent and guardian links to youth | 📦📚 |
| POST | `/organizations/v2/{organizationGuid}/orgYouths` | Youth roster with registration details (a read sent as POST) | 📦📚 |
| POST | `/organizations/v2/{organizationGuid}/orgAdults` | Adult roster with registration and training details (a read sent as POST) | 📦📚 |
| GET | `/organizations/v2/units/{organizationGuid}/subUnits` | Dens or patrols | 📦📚 |
| GET | `/organizations/v2/units/{organizationGuid}/subUnitYouths` | Which youth are in which den or patrol | 📦📚 |
| GET | `/organizations/v2/units/{organizationGuid}/subUnitAdults` | Which adults are attached to which den or patrol | 📦 |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/add` | Create a den or patrol | 📦 |
| PUT | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}` | Rename a den or patrol | 📦 |
| DELETE | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}` | Delete a den or patrol | 📦 |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/youths` | **Bulk:** add youth to a den or patrol | 📦 |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/adults` | **Bulk:** add adults to a den or patrol | 📦 |
| DELETE | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/users?userId=1,2` | **Bulk:** remove members from a den or patrol | 📦 |
| GET | `/organizations/v2/{organizationGuid}/denChief` | A pack's den chiefs | 📦 |
| POST | `/organizations/v2/{organizationGuid}/denChief/add` | Make a youth a den chief of one den | 📦 |
| POST | `/organizations/v2/{organizationGuid}/denChief/remove` | Remove a den chief from a den | 📦 |
| POST | `/advancements/v2/denChief/search` | Find a den chief from another unit | 📦 |
| POST | `/advancements/v2/denChief/emailConfirmation` | Ask that youth's family to confirm | 📦 |
| GET | `/advancements/v2/denChief?c={token}` | Read the request behind an emailed link (✔ no token at the gateway) | 📦 |
| POST | `/advancements/v2/denChief/reviewPosition` | Accept or reject the request | 📦 |
| GET | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | Youth leadership positions for the whole unit | 📦 |
| POST | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | **Bulk:** add youth leadership positions | 📦 |
| PUT | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | **Bulk:** edit youth leadership positions | 📦 |
| GET | `/organizations/v2/units/{organizationGuid}/pendingLeadershipPositions` | Positions waiting for approval | 📦 |
| GET | `/organizations/positions/{organizationGuid}` | Adult positions, limits and who holds them | 📦📚 |
| POST | `/organizations/positions/{organizationGuid}/reassignPositions` | Reassign registered adult positions | 📦 |
| POST | `/persons/positions/{personGuid}/assignFunctional` | Give an adult a functional position | 📦 |
| POST | `/persons/positions/{personGuid}/expireFunctional` | End an adult's functional position | 📦 |
| GET | `/organizations/v2/{organizationGuid}/profile` | Unit profile (✔ no token at the gateway) | 📦📚 |
| GET | `/organizations/v2/{organizationGuid}/key3` | Key 3 leaders with contact details | 📚 |
| PUT | `/advancements/v2/unit/{unitId}` | Set the unit's time zone | 📦 |
| GET | `/organizations/v2/{organizationGuid}/recipients` | Everyone who can receive unit email | 📦📚 |
| POST | `/advancements/v2/{organizationGuid}/sbSchoolInformation/quickEntry` | **Bulk:** set youth school names | 📦 |
| POST | `/advancements/{organizationGuid}/sbEducationRecords` | Read school records | 📦 |
| POST | `/advancements/{organizationGuid}/sbExtendedProfiles` | Read Quick Entry profile records (health form dates, swimming, OA) | 📦 |
| POST | `/advancements/v2/{organizationGuid}/sbExtendedProfile` | Write one of those records | 📦 |
| POST | `/organizations/units/search?unitStatus=all` | Search units in a council or district | 📦 |
| GET | `/organizations/{organizationGuid}/districtAndSubDistricts` | A council's districts | 📦 |
| POST | `/organizations/organizationsWithinRadius` | Units near a point | 📦 |
| POST | `/organizations/camps/search` | Camps, for activity logging | 📦 |
| GET | `/organizations/councils` | Council list | 📚 |
| GET | `/organizations/v2/{organizationGuid}/advancementDashboard` and others | Dashboards; see [Dashboards and summaries](#dashboards-and-summaries) | 📦📚 |

## Choosing the organization

Almost every call here takes an `organizationGuid`: a unit, district or council GUID.

- **Where it comes from:** a user's units are listed in `organizationPositions[]` of `GET /persons/v2/{id}/personprofile` and in `GET /persons/{personGuid}/roleTypes`. See [authentication.md](authentication.md#roles-permissions-and-choosing-a-unit) and [persons.md](persons.md).
- **A `*` suffix:** betterScoutlook strips anything after a `*` in an organization GUID everywhere it handles one. That suggests the API sometimes returns GUIDs with a suffix. Strip it before using a GUID in a path.
- **Several units:** the web app reads multi-unit data by sending one request per GUID in parallel (`getMultipleOrgYouths`, `getMultipleOrgAdults`, `getMultipleSubUnits`, `getUnitDenChiefs`). There is no multi-GUID form of these calls.

## Rosters

### Which roster call to use

| You need | Call |
|---|---|
| memberId ↔ userId ↔ personGuid for every youth, plus ranks and den or patrol | `GET …/units/{organizationGuid}/youths` |
| The same for adults, with email and positions | `GET …/units/{organizationGuid}/adults` |
| Which adults are a youth's parents | `GET …/units/{organizationGuid}/parents` |
| Registration status and expiry dates | `POST …/{organizationGuid}/orgYouths` or `orgAdults` with `includeRegistrationDetails: true` |
| A small list of names and memberIds for messaging | `GET …/{organizationGuid}/recipients` |

### Youth roster: `GET /organizations/v2/units/{organizationGuid}/youths` 📦📚

The response is one object for the unit, with the people in a `users` array.

- **Unit fields:** `id` (numeric unit ID), `number`, `unitType`, `unitTypeId`, `fullName`, `charterName`, `programType`, `akelaOrganizationGuid`, `organizationTypeId`, `councilAcceptGender`.
- **Per youth (`users[]`):**
  - IDs: `userId` (number, may be null), `memberId` (number), `personGuid`.
  - Names: `firstName`, `middleName`, `lastName`, `nameSuffix`, `nickName`, `personFullName`.
  - Person: `dateOfBirth`, `age`, `gender`, `grade`, `memberType`, `isAdult`, `pictureUrl`, `bsaVerifiedDate`.
  - Contact: `address1`, `address2`, `city`, `state`, `zip`, `email`, `homePhone`, `mobilePhone`, `workPhone`. Treat these as sensitive.
  - Ranks: `lastRankApproved` is an object (`id`, `rank`, `level`, `unitType`, `dateEarned`, `leaderApprovedDate`, `leaderApprovedUserId`, `awarded`, `awardedDate`, `awardedUserId`). `highestRanksApproved[]` and `highestRanksAwarded[]` hold one entry per program.
  - Program dates: `dateJoinedBoyScouts`, `dateJoinedSeaScouts`, `dateJoinedVenturing`.
  - `positions[]`: one entry per position the youth holds, with `positionId`, `position`, and the den or patrol fields `denId`, `denNumber`, `denType`, `patrolId`, `patrolName`.
- **Den names:** the roster has no single den name field. Build one from `denType` + `denNumber`, or join with `subUnits`.
- **Size:** about 30 fields per youth. scouts-cli caches this per unit for 24 hours.

### Adult roster: `GET /organizations/v2/units/{organizationGuid}/adults` 📦📚

Same shape as the youth roster. Adults' `positions[]` list every registered and functional position, which is how scouts-cli shows leaders' roles.

### Parents: `GET /organizations/v2/units/{organizationGuid}/parents` 📦📚

A flat array with one row per parent–youth link: `{youthUserId, parentUserId, parentInformation}`. `parentInformation` has `memberId`, `personGuid`, names, `dateOfBirth`, `gender`, address, `email`, phones and `bsaVerifiedDate`.

- The web app has a feature flag (`SBL_7035_NEW_PARENT_RESPONSE`) that converts this response to a newer layout. So the shape may change.
- The den and patrol "add youth" call takes `parentUserIds`, which comes from this list.

### Rosters with registration details: `POST …/{organizationGuid}/orgYouths` and `orgAdults` 📦📚

These are reads sent as POST. The body picks what to include:

```json
{ "includeRegistrationDetails": true, "includeAddressPhoneEmail": false, "includeExpired": false }
```

- **Response:** `{organizationInfo, members[]}`. Note the key is `members` here, not `users`.
  - `organizationInfo`: `organizationGuid`, `organizationName`, `organizationFullName`, `organizationNumber`, `organizationType`, `unitType`, `unitTypeId`, `charterOrgName`, `acceptGender`, `isComingSoonUnit`.
  - Each member: `personGuid`, `memberId` (a **string** here), names, `gender`, `grade`/`gradeId`, `position`, `positionId`, `skPositionCd`, `isFunctional`, `programId`, `program`, `pictureUrl`.
  - Adults also get `key3`, `positionTrained`, `yptStatus`, `yptCompletedDate`, `yptExpiredDate`.
  - `registrarInfo` (when asked for): `dateOfBirth`, `registrationId`, `personPositionId`, `registrationStatus`/`registrationStatusId`, `registrationEffectiveDt`, `registrationExpireDt`, `renewalStatus`, `isManuallyEnded`, `isAutoRenewalOptedOut`, `isYearlyMembership`, `bsaOrderId`, and a few more. Adults also get the background-check fields `CBCRequired`, `CBCCompleted`, `lastCBC`.
- **No userId.** These rosters have no `userId`, so join them to the `units/…/youths` roster on `personGuid`.
- **One row per position.** A person who holds two positions appears twice. The web app de-duplicates on `personGuid`.
- **When to use it:** expiry dates, renewal status and the training status of adults. betterScoutlook uses `orgYouths` as a fallback when `units/…/youths` fails.

### Message recipients: `GET /organizations/v2/{organizationGuid}/recipients` 📦📚

Returns `{leaders[], youths[], parents[]}`.

- Every person has `firstName`, `lastName`, `personGuid`, `memberId`, `hasEmail` and `noEmails`.
- Youth also have `hasParentGuardianEmail` and `relationships[]` (each with names, `memberId`, `hasEmail`).
- Parents have a `youths` list.

It is the lightest roster call, and it is what the email call's memberIds come from (see [calendar-activities-messages.md](calendar-activities-messages.md)).

## Unit profile

### `GET /organizations/v2/{organizationGuid}/profile` 📦📚 ✔

- **Gateway check:** this path is the one roster-style call the gateway lets through with no token.
  - An all-zero GUID returned `C400` "must be a valid GUID".
  - A random GUID returned `C404` "Organization not found".
  - No real unit was tried, so whether the backend returns a full profile with no token is **not verified**.
- **Identity fields:** `organizationGuid`, `id`, `name`, `number`, `organizationFullName`, `program`, `type`/`typeId`, `organizationType`/`organizationTypeId`, `sbOrganizationId`, `tinyUrl`, `acceptGender`, `isComingSoon`, `lat`, `long`.
- **Hierarchy:** district, council and territory GUIDs, names and numbers.
- **`charter`:** charter organization name, term, effective and expiry dates, `isActive`, `isCurrentCharter`.
- **Contacts:** `key3[]` (position and name), `executiveOfficer`, `primaryAddress`, `primaryPhone`, `webContact[]`, `unitMeetingInformation` (address, `meetingLocation`, `meetingTime`).
- **`advancementEligibility`:** `{adventures, meritBadges, ranks, awards}` booleans. They say which kinds of advancement the unit's program can record.
- **Other:** `unitTimeZoneCode`, `unitTimeZoneLastUpdated`, and `unitForums[]` (the Discourse category linked to the unit).

### Key 3: `GET /organizations/v2/{organizationGuid}/key3` 📚

From the dlaporte spec only. Returns an array with one entry per Key 3 position: organization IDs, then `organizationKey3` (position, `personGuid`, `memberId`, names), `primaryEmailAddress` and `primaryPhone`.

### Time zone: `PUT /advancements/v2/unit/{unitId}` 📦

- **Path:** `unitId` is the numeric unit ID (`id` on the roster and the profile), not the GUID.
- **Body:** the time zone entry picked from `GET /lookups/advancements/unitTimezone` (public). Each entry has one field, `timezoneCode`, an IANA name such as `America/Phoenix`.

## Dens and patrols (sub-units)

`{subUnitType}` is `den` for packs and `patrol` for troops. Sub-unit IDs are numeric.

### Read

- **`GET …/units/{organizationGuid}/subUnits`:** an array of `{subUnitId, subUnitName, denTypeId, denType, isApproved, isForumEnabled, showDlEvents, unitId, dateCreated}`. For a den, `subUnitName` is the den number, as a string.
- **`GET …/subUnitYouths`:** youth with their memberships. Each member has `personGuid` and `subUnitInfo[]`. Each entry holds `denId` or `patrolId`, `denType`, and `denNumber` or `patrolName`. betterScoutlook accepts either `{members:[…]}` or a bare array.
- **`GET …/subUnitAdults`:** the same idea for adults.
- **`swCache`:** the web app tags some reads with `swCache: true`. That is an option for its own service worker cache, not an API parameter. scouts-cli sends `?swCache=true` on `subUnits` anyway, and the call still works, so the API apparently ignores it.

### Create: `POST /organizations/v2/units/{organizationGuid}/{subUnitType}/add`

```json
{ "subUnitName": "3", "subUnitApproved": true, "forumEnabled": false, "denType": "wolves", "showDlEvents": true }
```

- **`denType`:** dens only. The values are `lions`, `tigers`, `wolves`, `bears`, `webelos` and `aol`.
- **Response:** `{id}`, the new sub-unit ID. The web app treats a response without a numeric `id` as a failure.
- **Name rules (checked by the web app):**
  - Only letters, digits, spaces and `: _ ; @ % & / . ' ( ) -` are allowed.
  - Den names must start with a digit, except Arrow of Light dens.

### Rename and delete

- **Rename:** `PUT …/{subUnitType}/{subUnitId}`. The web app sends its rename form as the body. It most likely uses the same fields as create; the exact body was not traced.
- **Delete:** `DELETE …/{subUnitType}/{subUnitId}`. The web app removes the members and den chiefs first, then deletes the sub-unit.

### Add youth: `POST …/{subUnitType}/{subUnitId}/youths` (bulk)

The body is an array, and the web app sends all the youth in **one** request:

```json
[
  { "userId": 12345678, "positionId": 100, "parentUserIds": [23456789] }
]
```

- **`userId`:** the youth's userId from the roster.
- **`positionId`:** the membership position. The web app picks it from the sub-unit type:

  | Sub-unit | positionId | Name |
  |---|---|---|
  | Patrol | 111 | Scouts BSA |
  | Lion den | 209 | Lion Cub |
  | Tiger den | 99 | Tiger Member |
  | Wolf den | 100 | Wolf Member |
  | Bear den | 101 | Bear Member |
  | Webelos den | 102 | Webelos Member |
  | Arrow of Light den | 363 | Arrow of Light |
  | Den with no type | 222 | Youth Member |

- **`parentUserIds`:** the youth's parents, taken from the parents roster. The web app leaves the field out when a youth has none. It probably gives those parents access to the den's pages.

### Add adults: `POST …/{subUnitType}/{subUnitId}/adults` (bulk)

Also one request with an array:

```json
[
  { "userId": 34567890, "positionIds": [151], "permissionsForAllScouts": [3], "isSubUnitAdmin": true }
]
```

- **`positionIds`:** the web app always sends `[151]` ("Den Admin") for a den or `[152]` ("Patrol Admin") for a patrol.
- **`permissionsForAllScouts`:** always `[3]`. What the 3 means was not traced.
- **`isSubUnitAdmin`:** always `true`.

### Remove members: `DELETE …/{subUnitType}/{subUnitId}/users?userId=1,2,3`

Use the comma-separated userIds of youth or adults. There is no body.

### How the web app does a whole den at once

The app's "create with members" and "edit with members" actions run these calls in order:

1. Create (or rename).
2. One youth request.
3. One adult request.
4. One den chief call per den chief.
5. On edit, one removal request.

It collects failures per step instead of stopping. If the sub-unit was just created and **every** member request failed, it deletes the new sub-unit again. A tool can copy that pattern: create, add members, and roll back when nothing stuck.

## Den chiefs

A den chief is a youth (usually from a troop) who helps a Cub Scout den.

### Inside one pack

- **List:** `GET /organizations/v2/{organizationGuid}/denChief`.
- **Add or remove:** `POST /organizations/v2/{organizationGuid}/denChief/add` or `…/remove`, with:

  ```json
  { "userId": 12345678, "memberId": 123456789, "dateStarted": "2026-12-08", "id": "<position record id>", "denId": [987] }
  ```

  - `denId` is an array holding the one den (sub-unit) ID.
  - `id` is the youth's existing den chief position record, from their roster `positions[]` entry with positionId 10. The web app generates a random ID when there isn't one.

### Bringing in a youth from another unit

The web app runs a four-step flow:

1. **Search:** `POST /advancements/v2/denChief/search` with `{lastName, memberId}`, both typed by the leader. The response has `denChief[]` with `programId`, `organizationGuid`, `lastName` and `memberId`. The app only accepts a match whose program is not Cub Scouting and whose unit is a different one.
2. **Ask:** `POST /advancements/v2/denChief/emailConfirmation` with `{lastName, memberId (as a string), sourceOrganizationGuid, targetOrganizationGuid}`. The source is the youth's unit; the target is the pack. An email goes out with a link to `/den-chief-confirmation?c=…&i=…` on advancements.scouting.org.
3. **Show:** that page calls `GET /advancements/v2/denChief?c={token}`.
   - ✔ This passes the gateway with no token.
   - Without a valid `c`, it returns `M400` "Invalid value for c is passed".
4. **Answer:** `POST /advancements/v2/denChief/reviewPosition` with `{c, i, confirm}`.
   - `c` is the link token, `i` the memberId as a number, and `confirm` is true or false.
   - The response includes `sourceOrganizationGuid`, `packId` and `memberId`.
   - The page then calls `POST /organizations/v2/{sourceOrganizationGuid}/denChief/add` with `{packId, memberId, dateStarted}`.
   - A second review fails with the message "Position has already been reviewed".

Whether steps 3 and 4 need the reviewer to be signed in was not verified.

## Youth leadership positions (unit level)

The per-youth history calls are on [youth-advancement.md](youth-advancement.md#leadership-position-history-). The calls below work on the whole unit at once, and back the roster's "Scout Leadership" Quick Entry page.

- **Read:** `GET /organizations/v2/units/{organizationGuid}/leadershipPositions`.
- **Add (bulk):** `POST /organizations/v2/units/{organizationGuid}/leadershipPositions` with an array:

  ```json
  [
    { "userId": 12345678, "positionId": 5, "dateStarted": "2026-09-01", "dateEnded": null, "approved": true, "patrolId": 456 }
  ]
  ```

  - `patrolId` is sent only for new positions that belong to a patrol, such as Patrol Leader.
  - `dateStarted` and `dateEnded` are left out when empty.
- **Edit (bulk):** `PUT` on the same path, with the same element shape plus `userPositionId`, the existing record's ID.
- **Delete:** there is no bulk delete. The web app sends one `DELETE /advancements/v2/youth/{userId}/leadershipPositionHistory/{id}` per record.
- **Position IDs:** `GET /lookups/advancements/youthLeadershipPositions` (public, 82 entries). For example: 3 Senior Patrol Leader, 4 Assistant Senior Patrol Leader, 5 Patrol Leader, 6 Assistant Patrol Leader, 8 Troop Guide, 9 Quartermaster, 10 Den Chief, 15 Scribe, 104 Denner, 105 Assistant Denner.

### Approving pending positions

Youth can request a position themselves, which leaves it pending.

- **List:** `GET /organizations/v2/units/{organizationGuid}/pendingLeadershipPositions`. Each entry has a `position` object with `userId`, `userPositionId`, `bsaMemberId`, `notes` and `isAdult`.
- **Approve:** the web app sends one `PUT /advancements/v2/youth/{userId}/leadershipPositionHistory/{id}` per position, with:

  ```json
  { "userId": 12345678, "id": 2222, "notes": " ", "dateStarted": "2026-09-01", "dateEnded": null, "approved": true }
  ```

  The app sends a single space when there are no notes. That suggests an empty string is rejected.

## Adult positions (Position Manager)

These calls change **registered** positions. That affects the unit's registration, not just Scoutbook settings. The web app shows the screen only to users with the edit-leader permission, and otherwise sends people to the Position Manager on my.scouting.org.

- **Read:** `GET /organizations/positions/{organizationGuid}` returns `{status, orgType, Positions[]}`. Each position has:
  - `PositionId`, `positionLong`, `assigned`, `min`, `max`;
  - flags `isFunctional`, `isPaid`, `isYouthPosition`, `isKey3`, `isCBCRequired`, and `minAge`;
  - `personsAssigned[]`.

  Note the mixed casing in the field names.
- **Registered positions:** `POST /organizations/positions/{organizationGuid}/reassignPositions` with an array, one entry per changed position:

  ```json
  [ { "PositionId": "79", "Assign": [ { "personguid": "…", "EffectiveDt": "…", "ExpiryDt": "…" } ], "Expire": [ … ] } ]
  ```

  - `PositionId` is a string here.
  - The key inside `Assign` is all lower case: `personguid`.
  - The shape of the `Expire` entries was not traced.
- **Functional positions,** one person per call:
  - `POST /persons/positions/{personGuid}/assignFunctional` with `{PositionId (number), OrganizationGuid, EffectiveDt, ExpiryDt}`.
  - `POST /persons/positions/{personGuid}/expireFunctional` with `{PositionId, PkPersonPositionId, OrganizationGuid, ExpiryDt}`.
- **Order and cool-down:** the web app first expires functional positions, then assigns functional ones, then sends one `reassignPositions`. After saving, it locks the screen for 120 seconds and shows a cool-down message. Tools should leave a similar gap between saves.
- **Position IDs:** `GET /lookups/advancements/positions` (public, 295 entries) has every position with `positionCode`, age limits, `isKey3`, `unitTypes`, and so on. `GET /lookups/person/positions` (public) is the registration system's list, with codes such as `001 F`.

## Roster Quick Entry records

The roster's Quick Entry menu has pages for health record dates, swimming classification, school information, OA member data, Scout leadership and the calendar. The leadership page is covered above. The others use these calls:

- **School names (bulk):** `POST /advancements/v2/{organizationGuid}/sbSchoolInformation/quickEntry` with `[{personGuid, schoolName}]`.
  - The web app sends only rows with a non-empty name.
  - School names come from `GET /lookups/person/schools?name=` (public; `name` is required).
- **Reading school records:** `POST /advancements/{organizationGuid}/sbEducationRecords`. It is a read sent as POST. The body was not traced; it is probably a memberId list, like the next call.
- **Reading extended profile records:** `POST /advancements/{organizationGuid}/sbExtendedProfiles` with a JSON array of numeric memberIds.
  - These records are the person-profile "extended profile" attributes: `attributeId`, `classification`, `attributeVal`, `effectiveDt`, `expiryDt`.
  - They hold things like health form dates, swimming classification and OA membership.
  - Swimming classifications come from `GET /lookups/advancements/swimmingClassification` (public).
- **Writing one record:** `POST /advancements/v2/{organizationGuid}/sbExtendedProfile`. The body was not traced.
- **`POST /advancements/{userId}/pictureUpload`:** defined in the web app, but its hook is never exported, so the app appears not to use it. See [persons.md](persons.md) for the profile picture calls that it does use.

## Finding units and other organizations

- **Unit search:** `POST /organizations/units/search?unitStatus=all`.
  - Body: `{unitTypeId, organizationGuid, districtName, expireDate, unitNumber}`. `organizationGuid` is the council or district to search, and `expireDate` uses the app's date format.
  - The response is a list of units. It is used by council and district screens.
- **Districts:** `GET /organizations/{councilGuid}/districtAndSubDistricts` returns `{organizations[]}`, each with an `organizationType` such as `District`. An invalid GUID gives a 400 with the message "CouncilGuid is not valid".
- **Nearby units:** `POST /organizations/organizationsWithinRadius` with `{userLat, userLng, radiusInMeters, radiusInMiles, organizationType: "unit"}`, all sent as strings.
  - The only caller in the web app uses fixed coordinates near national headquarters. It looks like leftover test code, so treat the endpoint as unsupported.
- **Camps:** `POST /organizations/camps/search`. The body is the camp search form from the activity log screens. hexapax/scout-quest sends `{zip, radiusInMiles}` 📚.
- **Councils:** `GET /organizations/councils` 📚 (dlaporte spec only).
- **Council for a ZIP code:** `GET /organizations/v2/zip/{zip}/council` is **public** ✔. It returns `{councilName, councilNumber, councilClass, zipCode, previousCouncilNumber, primaryAddress{…}, primaryPhone{…}, primaryEmail{email}}`. An unknown ZIP gives `M404` "Council not found". Useful for pointing a family to their council.
- **Units under a council or district:** `GET /organizations/{organizationGuid}/childOrganizations?includeStem=true` 📚 (alexbegg/bsa-myscouting-export-unit-pins, which uses it with `GET /organizations/{organizationGuid}/pin` to export every unit's BeAScout pin in a council).

## Dashboards and summaries

All reads. The 📚 rows come only from the dlaporte spec, which was written from observed traffic; the web app bundle doesn't call them.

| Path | What it returns | Src |
|---|---|---|
| `GET /organizations/v2/{organizationGuid}/advancementDashboard` | Unit advancement statistics. scouts-cli passes it through raw. | 📦📚 |
| `GET /organizations/v2/{organizationGuid}/unitActivitiesDashboard?completedActivities=true` | Campout, service and hike totals. The keys are **PascalCase**: `CampOuts{Campouts, NightsCamped, DaysCamped, …}`, `ServiceProjects{ServiceHours, ConservationHours, …}`, `Hikes{…}`. | 📦📚 |
| `POST /organizations/{organizationGuid}/advancementsReadyToBeAwarded` | See [youth-advancement.md](youth-advancement.md#ready-to-be-awarded-) | 📦📚 |
| `GET /organizations/v2/{organizationGuid}/orders` | Advancement purchase orders. See [payments.md](payments.md). | 📦📚 |
| `GET /organizations/v2/{organizationGuid}/unitAdvancementDashboard` | Alternate advancement dashboard | 📚 |
| `GET /organizations/v2/{organizationGuid}/renewalDashboard`, `unitRenewalStatusDashboard` | Recharter and renewal status | 📚 |
| `GET /organizations/v2/{organizationGuid}/youthMembershipDashboard` | Youth membership trends | 📚 |
| `GET /organizations/v2/{organizationGuid}/OLRDashboard`, `OLRLeadsDashboard`, `leadDashboard` | Online registration and prospect leads | 📚 |
| `GET /organizations/{organizationGuid}/leads` | `{leads[], totalNumberOfLeads}` | 📚 |
| `GET /organizations/{organizationGuid}/membershipSummary` | `{totalActiveAdults, totalActiveYouth}` | 📚 |
| `GET /organizations/{organizationGuid}/olrSettings` | Online registration settings (fees, payment types, approvals) | 📚 |
| `GET /organizations/{organizationGuid}/pin` | The unit's BeAScout "pin": meeting details and contacts shown to families looking for a unit | 📚 |
| `GET /organizations/v2/{organizationGuid}/registrations` | Pending and recent applications | 📚 |
| `GET /organizations/{organizationGuid}/orgTrainingSummary` (also under `/v2/`) | Adult training summary | 📚 |
| `GET /organizations/v2/{organizationGuid}/unitRoundtableAttendance` | Roundtable attendance | 📚 |

## Why there is no "add youth to unit"

Every roster call above is a read, and Scoutbook Plus has no call that adds a member. A youth or adult joins a unit through the registration system:

- **Online:** the family applies online through the unit's BeAScout pin (the `pin` and `olrSettings` endpoints read its settings), and a unit leader accepts the application on my.scouting.org.
- **On paper:** the council registrar enters the application.
- **Moving up:** the web app's "promote scouts" link goes to the my.scouting.org Organization Manager roster page (`https://my.scouting.org/{…}/organization-manager/roster`).
- **From another unit:** a Key 3 transfers the member in on my.scouting.org.
- **In bulk, by the council:** a registrar uploads a CSV through "Additional Registration", or adds people to a recharter batch.

All of these are `/registrations` calls made by my.scouting.org; they are documented on [registration.md](registration.md). Each one involves fees, validation or a council decision, which is why this reference does not suggest automating them. Once a youth is registered and appears on the roster, everything else on this page (dens, patrols, positions, counselor assignment) can be done in bulk. [workflows/bulk-roster-setup.md](workflows/bulk-roster-setup.md) puts these together.
