# People: profiles, relationships, positions and training

Calls under `/persons` describe one person: their profile, family links, positions, registrations, training and subscriptions. Everything here needs a token 🔒. Bodies come from the official web app 📦; response field lists mostly come from community specs 📚.

These calls do **not** add anyone to a unit. Adding and renewing people happens in the registration system; see [registration.md](registration.md). `POST /persons/{personGuid}/memberships/add` sounds like it might, but its body (`{userName, memberId, councilGuid, isPrimary}`) has no unit; see [registration.md](registration.md#not-about-unit-membership).

## Short version for tool builders

| Need | Call |
|---|---|
| Turn a `userId` from a roster into `memberId` and `personGuid` | `GET /persons/v2/{userId}/personprofile` (the roster usually has both already) |
| Find a youth's parents and guardians, for example to email them | `GET /persons/v2/{personGuid}/relationships`, or the roster's `parents` list |
| Check an adult's Youth Protection Training before giving them a role | `GET /persons/v2/{personGuid}/trainings/ypt` |
| List the units and councils the signed-in user can open | `GET /persons/v2/{personGuid}/toolkits` |
| Check what positions someone holds in the current unit | `POST /persons/v2/{personGuid}/membershipRegistrations` with `{status:["current"], organizationGuid}` |
| Connect a parent account to a youth | the parent/guardian invitation calls below |

## Endpoint summary

| Method | Path | Purpose |
|---|---|---|
| GET | `/persons/v2/{userId or personGuid}/personprofile` | Full profile. The web app calls it with either ID |
| GET | `/persons/{personGuid}/profile` | Older, shorter profile ("Myst" profile) |
| GET | `/persons/v2/{personGuid}/profile` | Profile, v2 📚 |
| PUT | `/persons/v2/{personGuid}/profile` | Update profile details, such as the bio |
| POST | `/persons/v2/{personGuid}/deleteProfileInfo` | Clear one kind of profile detail |
| POST, PUT | `/persons/{personGuid}/profilePicture` | Add or replace the profile picture |
| PUT | `/advancements/users/{userId}` | Scoutbook-side profile settings |
| GET | `/persons/{userId}/myScout` | Youth linked to a parent account |
| GET | `/persons/v2/{personGuid}/relationships?includeIneligibles=false` | Parents, guardians and other family |
| DELETE | `/persons/v2/{personGuid}/relationships/{relationshipId}` | Remove a family link |
| POST | `/persons/v2/relationshipSearch` | Find an adult by member ID and name, to invite them |
| GET | `/persons/v2/{personGuid}/parentGuardianInvitation` | Pending invitations for a youth |
| GET | `/persons/v2/{personGuid}/parentGuardianInvitation/{invitationId}` | One invitation |
| POST | `/persons/v2/{personGuid}/parentGuardianInvitation/create` | Invite an adult to connect to a youth |
| POST | `/persons/v2/{personGuid}/parentGuardianInvitation/{parentRequestId}/accept` | Accept an invitation |
| DELETE | `/persons/v2/{personGuid}/parentGuardianInvitation/{parentRequestId}` | Withdraw or decline an invitation |
| GET | `/persons/{personGuid}/renewalRelationships` | Family members, with renewal status |
| GET | `/persons/{personGuid}/roleTypes` | Kinds of roles held (leader, youth, parent) per organization |
| GET | `/persons/{personGuid}/positions` | Every registered position 📚 |
| POST | `/persons/v2/{personGuid}/membershipRegistrations` | Registrations, filtered (a read sent as POST) |
| PUT | `/persons/{personGuid}/membershipRegistrations/{registrationId}` | Change one registration |
| POST | `/persons/{personGuid}/memberships` | Member IDs and councils (a read sent as POST) 📚 |
| GET | `/persons/v2/{personGuid}/trainings/ypt` | Youth Protection Training status |
| POST | `/persons/{personGuid}/trainings` | Full training history (a read sent as POST) 📚 |
| POST | `/persons/v2/{personGuid}/trainings/positionTrainingRequirements` | Training needed for each position (a read sent as POST) 📚 |
| GET | `/persons/v2/{personGuid}/toolkits` | Organizations the person can open, with admin flags 📚 |
| GET | `/persons/v2/{personGuid}/tools`, `/persons/v2/{personGuid}/{organizationGuid}/tools` | Tools and permissions, overall or in one organization 📚 |
| GET, POST | `/persons/{personGuid}/subscriptions` | Email topics the person is subscribed to, or add one |
| PUT | `/persons/{personGuid}/subscriptions/{subscriptionId}` | Opt in or out of one topic |
| POST | `/persons/positions/{personGuid}/assignFunctional`, `…/expireFunctional` | Functional positions; see [organizations-and-rosters.md](organizations-and-rosters.md#adult-positions-position-manager) |
| GET, POST | `/persons/advancementImports` | Vendor advancement files; see [imports.md](imports.md#vendor-import-) |

The dlaporte spec also lists v2 forms of `roleTypes`, `subscriptions` and `renewalRelationships`, and says elsewhere that no v2 form exists. The web app uses the v1 paths for all three.

## Profiles

### `GET /persons/v2/{id}/personprofile` 📦📚

The web app calls this with a numeric `userId` (youth and adult profile pages) and with a `personGuid` (the "complete profile"). pkaeding/scoutbook-xls reports that the two forms return different extras 📚: with a personGuid, `organizationPositions` (the units and positions; see [authentication.md](authentication.md#roles-permissions-and-choosing-a-unit)); with a userId, `currentProgramsAndRanks` (den type, den number, den ID and rank ID). The response has:

- **`profile`:** `personGuid`, `personId`, `memberId`, `userId`, names (`firstName`, `middleName`, `lastName`, `nameSuffix`, `nickName`, `fullName`, `certificateName`), `dateOfBirth`, `gender`, `schoolName`, membership dates (`memberSinceDate`, `dateJoinedBoyScouts`, …), Eagle Scout fields (`isEagle`, `eagleId`, extension fields), `pictureUrl`, `ownerCouncilOrgGuid`, criminal background check flags (`isCbcAuthorized`, `cbcCompleted`), and status flags (`ineligibleFlag`, `isDeceased`, `isSuspended`).
- **Contact and detail blocks:** addresses, phones, emails and other details.
- **`sbExtendedProfile`:** the Scoutbook-only data that Quick Entry edits (health form dates, swimming classification, Order of the Arrow details). See [organizations-and-rosters.md](organizations-and-rosters.md#roster-quick-entry-records).

Treat this response as sensitive: it holds dates of birth, contact details and background check flags. A tool should read only the fields it needs and not store the rest.

### Changing profile details 📦

- **Update:** `PUT /persons/v2/{personGuid}/profile`. The web app sends only the part being changed. For the bio it sends `{myBio: {attributeVal: "…"}}`.
- **Clear:** `POST /persons/v2/{personGuid}/deleteProfileInfo` with `{type}`. The type names come from a constant in the app: `phone`, `address`, `email`, `webContact`, `handicap`, `specialNeeds`, `religion`, `hobbies`, `education`, `myBio`, `employer`, `grade` and `school`.
- **Picture:** `POST` or `PUT /persons/{personGuid}/profilePicture`. The body was not traced.
- **Scoutbook settings:** `PUT /advancements/users/{userId}`. The body was not traced.

A flag in the app (`SBL_6986_USE_ONLY_AKELA_PROFILE`) switches some screens between the Scoutbook profile and the membership-system ("Akela") profile, so which call a screen uses can change.

## Family links

### Reading

- **`GET /persons/v2/{personGuid}/relationships?includeIneligibles=false`** returns an array. Each entry has `id` (the relationshipId), the other person's `firstName`, `lastName`, `personGuid`, `memberId` and `userId`, `relationshipTypeId`, `relationship` (the name), `guardianFlag`, and `effectiveDt` and `expiryDt`.
- **`GET /persons/{userId}/myScout`** is what a parent sees. It returns one row per youth per position: the youth's `userId`, `memberId` and `personGuid`, names, `relationship`, `missingRelationship`, and the unit (`orgGuid`, `unitId`, `organizationName`, `unitType`, `unitNumber`, `program`), plus `position` and `positionId`.
- **`GET /persons/{personGuid}/renewalRelationships`** lists family members with what a renewal needs: each person's unit, position, registration and expiry, and flags such as `isEligibleForRenew`, `isAutoRenewalOptedOut` and `isUnitLess`.
- **Relationship types** come from `GET /lookups/person/relationshipTypes` (public; see [lookups.md](lookups.md)).

### Connecting a parent to a youth 📦

Leaders and parents connect an adult account to a youth in three steps.

1. **Find the adult.** `POST /persons/v2/relationshipSearch`:

   ```json
   { "memberId": 123456789, "firstName": "Pat", "lastName": "Example", "dateOfBirth": "…" }
   ```

   The response gives the adult's `firstName`, `lastName`, `dateOfBirth`, `gender` and `personGuid`. The search form only allows adults (born 18 to 100 years ago) and can also take a `zipCode`.

2. **Create the invitation.** `POST /persons/v2/{youthPersonGuid}/parentGuardianInvitation/create`:

   ```json
   {
     "organizationGuid": "…",
     "targetPersonGuid": "…",
     "firstName": "Pat",
     "lastName": "Example",
     "gender": "F",
     "dateOfBirth": "…",
     "relationshipTypeId": 12,
     "initiatedBy": "InvUL"
   }
   ```

   - `targetPersonGuid` and the names come from step 1. `organizationGuid` is the current unit.
   - `initiatedBy` is `"InvPG"` when a parent or guardian sends it and `"InvUL"` when a unit leader does.
   - The form also has an "is guardian" checkbox, which must be off for some relationship types. It is not sent in the body shown above, so it may be implied by the relationship type.
   - Creating invitations sits behind a feature flag (`SBL_5371_YOUTH_INVITATIONS_CREATING`), so it may not be turned on for everyone.

3. **Accept.** The invited adult accepts with `POST /persons/v2/{personGuid}/parentGuardianInvitation/{parentRequestId}/accept` and `{relationshipTypeId, setPrimaryInfo: false}`.

Pending invitations are listed by `GET …/parentGuardianInvitation`. `DELETE …/parentGuardianInvitation/{parentRequestId}` withdraws one, and `DELETE /persons/v2/{personGuid}/relationships/{relationshipId}` removes an existing link.

Because the adult must accept, a bulk "connect parents" tool can only send invitations, not finish the job.

## Positions and registrations

- **`GET /persons/{personGuid}/positions`** 📚 lists every position across all registrations. Each entry has `PositionLong`, `PKPositionId`, `PKPersonPositionId`, `EffectiveDt`, `ExpiryDt`, `OrganizationGuid`, the unit and council, and flags (`IsKey3`, `IsFunctional`, `CBCRequired`, `Positiontrained`, `isYearlyMembership`, `isUnitLess`). Note the capitalized field names.
- **`POST /persons/v2/{personGuid}/membershipRegistrations`** 📦📚 is a read sent as POST. The web app sends `{status: ["current"], organizationGuid}` to work out what the signed-in adult can do in the current unit: their unit positions, sub-unit positions and functional positions. Each entry has the organization (number, name, type, district, council), `positionId`, `position`, `isFunctional`, `effectiveDate`, `expireDate`, background check flags, `registrationId`, `charterId` and `programId`.
- **`PUT /persons/{personGuid}/membershipRegistrations/{registrationId}`** changes one registration. The body was not traced.
- **`GET /persons/{personGuid}/roleTypes`** gives, per organization, the role and a list of `roleTypes` (for example leader, youth or parent).
- **`POST /persons/{personGuid}/memberships`** 📚 returns `[{memberId, personGuid, councilName, councilNumber, isPrimary}]`. A person can have more than one member ID across councils.

## Training

- **`GET /persons/v2/{personGuid}/trainings/ypt`** returns `{firstName, middleName, lastName, personFullName, yptStatus, yptCompletionDate, yptExpireDate, enrollmentId}`. The adult profile page shows the expiry date and a "print certificate" button that opens a legacy report URL built from `memberId`, `personGuid` and `enrollmentId` (see [other-areas.md](other-areas.md)).
- **`POST /persons/{personGuid}/trainings`** 📚 returns the full course history: `courseCode`, `courseName`, `courseCompletedDt`, `courseExpireDt` and so on.
- **`POST /persons/v2/{personGuid}/trainings/positionTrainingRequirements`** 📚 returns, for each position, `trainedStatus` and the `courses` still needed, each with an `lmsUrl`.
- **Unit-wide training:** see the `orgTrainingSummary` dashboard on [organizations-and-rosters.md](organizations-and-rosters.md#dashboards-and-summaries).

## Organizations and tools a person can open

- **`GET /persons/v2/{personGuid}/toolkits`** 📚 returns `{items: [{id, name, orgType, context}], MemberId, SysAdmin, Masquerade, MemAdmin, SecurityToken, …}`. `items` is the list of units, districts and councils the person can work in, which a tool can use to let the user pick a unit. **`SecurityToken` is a credential:** don't log, store or display it.
- **`GET /persons/v2/{personGuid}/{organizationGuid}/tools`** 📚 lists the tools and permissions the person has inside one organization, each with `name`, `description`, `uRL` and `metaData`.

For how the web app decides permissions, see [authentication.md](authentication.md#roles-permissions-and-choosing-a-unit).

## Email subscriptions

`GET /persons/{personGuid}/subscriptions` returns one row per topic: `id`, `topicId`, `topic`, `optOutFlag`, `effectiveDt` and `expiryDt`. The web app adds a topic with `POST` and changes one with `PUT …/subscriptions/{subscriptionId}`. Those bodies were not traced.

This matters for unit email: the roster's recipient list marks people who opted out (`noEmails`), and a tool should respect that.
