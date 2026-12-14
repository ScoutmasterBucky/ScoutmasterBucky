# Endpoint index

Every endpoint found, grouped by area. Generated from [endpoints.json](endpoints.json) (856 endpoints, 2026-12-08).
Area pages explain request and response bodies for the endpoints that matter most.

**Auth column**

- **public ✔**: answered without a token in an unauthenticated probe on 2026-12-08.
- **no token at gateway ✔**: reached the backend without a token; the answer for a real ID was not checked.
- **JWT**: needs `Authorization: bearer <jwt>`. For GETs this was confirmed by a 401 response. For writes it is inferred, except the few sent signed in (see [sources.md](sources.md#checked-signed-in-as-a-counselor)).
- **JWT?**: a GET that was not probed.
- **password / cookie / Precisely token**: see [authentication.md](authentication.md).

**Sources column**

| Code | Source |
|---|---|
| B | advancements.scouting.org web app bundle |
| D | dlaporte/scoutbook-ai-test spec |
| F | dlaporte/scouting-api spec |
| M | mmarseglia/scouting-api spec |
| S | natbros-git/scouts-cli |
| T | tibers/betterScoutlook |
| C | scouting-commons/scouting-api endpoint list (paths only, no bodies) |
| Y | my.scouting.org web app bundle |
| G | other public GitHub projects (named in sources.md) |
| P | found by an unauthenticated probe |

Full details are in [sources.md](sources.md).

Hosts: every path is on `https://api.scouting.org` unless the Host column says otherwise.

## Authentication (auth.scouting.org)

Details: [authentication.md](authentication.md)

| Method | Path | Auth | Summary | Src | Host |
|---|---|---|---|---|---|
| DELETE | `/api/users/{memberId}/sessions/masquerade` | JWT | Listed by scouting-commons (from my.scouting bundle); app function disengageMasquerade. | C | auth.scouting.org |
| GET | `/api/users/{memberId}/sessions/masquerade` | JWT | Privileged: impersonate another member (support staff only). | B | auth.scouting.org |
| POST | `/api/users/{username}/authenticate` | password | Log in with username + password (+ reCAPTCHA token); returns JWT. | BD | auth.scouting.org |
| GET | `/api/users/auth/refresh` | JWT | Refresh the session/JWT using the current token and auth cookie. | B | auth.scouting.org |
| GET | `/api/users/auth/social` | JWT | Complete Google social sign-in. | B | auth.scouting.org |
| GET | `/api/users/logout` | JWT | End the session (clears auth cookie). | B | auth.scouting.org |
| POST | `/api/users/mfa/send-code` | JWT | Listed by scouting-commons (from my.scouting bundle); app function sendCode. | C | auth.scouting.org |
| POST | `/api/users/mfa/signup` | JWT | Listed by scouting-commons (from my.scouting bundle); app function signup. | C | auth.scouting.org |
| POST | `/api/users/mfa/signup-confirmation` | JWT | Listed by scouting-commons (from my.scouting bundle); app function validateSignup. | C | auth.scouting.org |
| POST | `/api/users/mfa/validate` | JWT | Listed by scouting-commons (from my.scouting bundle); app function validateCode. | C | auth.scouting.org |
| GET | `/api/users/self_{guid}/sessions/status` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function getAuthorizationStatus. | C | auth.scouting.org |
| GET | `/api/users/self_A1A1A1A1-B2B2-C3C3-D4D4-E5E5E5E5E5E5/sessions/current` | JWT | Older session-refresh endpoint (literal placeholder GUID in path). | B | auth.scouting.org |
| POST | `/api/users/signup` | JWT | Listed by scouting-commons (from my.scouting bundle); app function signUp. | C | auth.scouting.org |
| POST | `/api/users/signup-confirmation` | JWT | Listed by scouting-commons (from my.scouting bundle); app function signUpConfirmation. | C | auth.scouting.org |

## Advancement catalog

Details: [advancement-catalog.md](advancement-catalog.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/advancements/{advancementType}/{advancementId}/requirements` | public ✔ | Requirements for any advancement type (ranks, meritBadges, awards, adventures); optional versionId. | B |
| GET | `/advancements/adventures` | public ✔ | All Cub Scout adventures, one row per version (v1, string-typed). rankId filter is ignored. | BD |
| GET | `/advancements/adventures/{adventureId}/requirements` | public ✔ | Requirements of an adventure; optional versionId. | BD |
| GET | `/advancements/awards` | public ✔ | All awards (v1, string-typed values). | BD |
| GET | `/advancements/awards/{awardId}` | public ✔ | One award (v1, string-typed values). | DC |
| GET | `/advancements/awards/{awardId}/requirements` | public ✔ | Requirements of an award; optional versionId. | BD |
| GET | `/advancements/meritBadges` | public ✔ | All merit badges, one row per version (v1, string-typed values). | BDF |
| GET | `/advancements/meritBadges/{meritBadgeId}/requirements` | public ✔ | Requirements of a merit badge (v1, string-typed); optional versionId. | BD |
| GET | `/advancements/ranks?status&version&id&programId` | public ✔ | All ranks (v1, string-typed values). | BDFM |
| GET | `/advancements/ranks/{rankId}` | public ✔ | One rank (v1; an array with one element, string-typed values). | C |
| GET | `/advancements/ranks/{rankId}/requirements` | public ✔ | Requirements of a rank (v1); optional versionId. | DFMGC |
| GET | `/advancements/ssElectives` | public ✔ | Sea Scout electives. | BD |
| GET | `/advancements/ssElectives/{ssElectiveId}/requirements?ssVersionId` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/advancements/v2/adventures` | public ✔ | All Cub Scout adventures with nested versions (v2). | B |
| GET | `/advancements/v2/adventures/{adventureId}` | public ✔ | One Cub Scout adventure (v2). | GC |
| GET | `/advancements/v2/meritBadges` | public ✔ | All merit badges with nested versions (v2); ?status=active\|inactive\|all. | BD |
| GET | `/advancements/v2/meritBadges/{meritBadgeId}` | public ✔ | One merit badge (v2). | DC |
| GET | `/advancements/v2/ranks` | public ✔ | All ranks with nested versions (v2). | B |
| GET | `/advancements/v2/ranks/{rankId}` | public ✔ | One rank (v2). | DGC |
| GET | `/advancements/v2/ranks/{rankId}/requirements?versionId` | public ✔ | Requirements of a rank (v2, real JSON types); optional versionId. | BD |
| GET | `/advancements/v2/ssElectives/{ssElectiveId}` | public ✔ | One Sea Scout elective (v2). | C |

## Youth advancement records

Details: [youth-advancement.md](youth-advancement.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/advancements/adult/{personGuid}/ranks` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/advancements/advancementHistory?perPage` | JWT | Unit advancement history / status report (read sent as POST). | BD |
| GET | `/advancements/akelaAwards` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/advancements/setToLeaderApproved` | JWT | Leader-approve completed advancements (creates/returns a purchase order id). | B |
| POST | `/advancements/unapprove` | JWT | Remove approval/award: set advancements back to a lower status. | B |
| GET | `/advancements/v2/{advancementType}/{advancementId}/requirements?versionId` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| PUT | `/advancements/v2/{userId}/{advancementType}/{advancementId}/version` | JWT | Switch a youth to a different requirement version. | B |
| PUT | `/advancements/v2/{userId}/meritBadges/{meritBadgeId}/version` | JWT | Switch a youth's merit badge to another version. | B |
| PUT | `/advancements/v2/{userId}/ranks/{rankId}/version` | JWT | Switch a youth's rank to another version. | B |
| GET | `/advancements/v2/{userId}/userActivitySummary` | JWT | Get User Activity Summary | BDF |
| GET | `/advancements/v2/organization/{organizationGuid}/adventures/{adventureId}/userRequirements` | JWT | Bulk read: adventure requirement status for many youth. | B |
| GET | `/advancements/v2/organization/{organizationGuid}/awards/{awardId}/userRequirements` | JWT | Bulk read: award requirement status for many youth. | B |
| GET | `/advancements/v2/organization/{organizationGuid}/meritBadges/{meritBadgeId}/userRequirements` | JWT | Bulk read: requirement status of one merit badge for many youth (memberId list). | B |
| GET | `/advancements/v2/organization/{organizationGuid}/ranks/{rankId}/userRequirements` | JWT | Bulk read: rank requirement status for many youth. | B |
| POST | `/advancements/v2/users/awards/{awardId}` | JWT | Post User Award | B |
| POST | `/advancements/v2/users/awards/{awardId}/requirements` | JWT | Post User Award Requirements | B |
| POST | `/advancements/v2/youth/{advancementType}/{advancementId}/requirements` | JWT | Un-complete (reset) requirements for many youth. | B |
| GET | `/advancements/v2/youth/{userId}/{advancementType}/{advancementId}/requirements` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/advancements/v2/youth/{userId}/adventures` | JWT | Get Youth Adventures | BD |
| GET | `/advancements/v2/youth/{userId}/adventures/{adventureId}` | JWT? | Listed by scouting-commons (from ScoutingMcp), read-only. | C |
| GET | `/advancements/v2/youth/{userId}/adventures/{adventureId}/requirements` | JWT | Get Youth Adventure Requirements | B |
| GET | `/advancements/v2/youth/{userId}/awards` | JWT | Get Youth Awards | BDF |
| PUT | `/advancements/v2/youth/{userId}/awards/{awardId}` | JWT | Update Youth Award V | B |
| GET | `/advancements/v2/youth/{userId}/awards/{awardId}/requirements` | JWT | Get Youth Award Requirements | BD |
| GET | `/advancements/v2/youth/{userId}/leadershipPositionHistory` | JWT | A youth's leadership position history (v2 path). | F |
| POST | `/advancements/v2/youth/{userId}/leadershipPositionHistory` | JWT | Create Youth Leadership Position | B |
| DELETE | `/advancements/v2/youth/{userId}/leadershipPositionHistory/{positionHistoryId}` | JWT | Delete Youth Leadership Position | B |
| PUT | `/advancements/v2/youth/{userId}/leadershipPositionHistory/{positionHistoryId}` | JWT | Update Youth Leadership Position | B |
| GET | `/advancements/v2/youth/{userId}/meritBadges` | JWT | Get Youth Merit Badges | BDF |
| DELETE | `/advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deleteMeritBadge. | C |
| GET | `/advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}` | JWT | Get Youth Merit Badge Details | BD |
| GET | `/advancements/v2/youth/{userId}/meritBadges/{meritBadgeId}/requirements` | JWT | A youth's requirement-by-requirement status for one merit badge. | DG |
| GET | `/advancements/v2/youth/{userId}/ranks` | JWT | Get Youth Ranks | BDF |
| GET | `/advancements/v2/youth/{userId}/ranks/{rankId}` | JWT | Get Youth Rank Details | B |
| GET | `/advancements/v2/youth/{userId}/ranks/{rankId}/requirements` | JWT | Get Youth Rank Requirements | BD |
| GET | `/advancements/v2/youth/{userId}/ssElectives` | JWT | A youth's Sea Scout electives (v2 path). | B |
| POST | `/advancements/v2/youth/adventures/{adventureId}/requirements` | JWT | Bulk: mark/approve adventure requirements for many youth. | B |
| POST | `/advancements/v2/youth/awards/{awardId}/requirements` | JWT | Bulk: mark/approve award requirements for many youth. | B |
| POST | `/advancements/v2/youth/meritBadges/{meritBadgeId}/requirements` | JWT | Bulk: mark/approve merit badge requirements for many youth in one call. | B |
| POST | `/advancements/v2/youth/ranks/{rankId}/requirements` | JWT | Bulk: mark/approve rank requirements for many youth. | B |
| POST | `/advancements/verifyUserAdvancement` | JWT | Pre-check whether an advancement can be recorded for a youth. | B |
| GET | `/advancements/youth/{userId}` | JWT | Only seen in a spec that records its error behavior (401 without token; 405 with token). Not a usable read. | M |
| POST | `/advancements/youth/{userId}` | JWT | Start an advancement for one youth (generic form used by the app). | B |
| POST | `/advancements/youth/{userId}/{advancementType}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| PUT | `/advancements/youth/{userId}/{advancementType}/{advancementId}` | JWT | Update a youth's advancement summary (approve, award, dates). | B |
| PUT | `/advancements/youth/{userId}/adventures/{adventureId}` | JWT | Update one youth's adventure record. | B |
| ? | `/advancements/youth/{userId}/awards` | JWT | Listed by scouting-commons (from route probing). | C |
| PUT | `/advancements/youth/{userId}/awards/{awardId}/{userAwardId}` | JWT | Update one youth's award record. | B |
| GET | `/advancements/youth/{userId}/leadershipPositionHistory?summary` | JWT | Get Youth Leadership Positions | BDFM |
| POST | `/advancements/youth/{userId}/meritBadges` | JWT | Start a merit badge for one youth (choose version). | B |
| PUT | `/advancements/youth/{userId}/meritBadges/{meritBadgeId}` | JWT | Update one youth's merit badge record (e.g. completion date). | B |
| ? | `/advancements/youth/{userId}/ranks` | JWT | Listed by scouting-commons (from route probing). | C |
| PUT | `/advancements/youth/{userId}/ranks/{rankId}` | JWT | Update one youth's rank record (dates, approval, award). | B |
| GET | `/advancements/youth/{userId}/ssElectives` | JWT | A youth's Sea Scout electives. | B |
| POST | `/advancements/youth/adventures` | JWT | Bulk: record whole adventures for many youth. | B |
| POST | `/advancements/youth/awards` | JWT | Bulk: record whole awards for many youth. | B |
| POST | `/advancements/youth/meritBadges` | JWT | Bulk: record whole merit badges as completed/approved/awarded for many youth. | B |
| POST | `/advancements/youth/ranks` | JWT | Bulk: record whole ranks for many youth. | B |

## Merit badge counselors and classes

Details: [merit-badge-counselors.md](merit-badge-counselors.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/advancements/meritBadges/counselors/{userId}/profile` | JWT | Merit badge counselor profile (v1 path). | D |
| GET | `/advancements/v2/meritBadges/counselors/{memberId}/profile` | JWT | Counselor profile including badges counseled. | B |
| GET | `/advancements/v2/meritBadges/counselors/{personGuidOrMemberId}/dashboard` | JWT | Counselor dashboard: assigned youth and their badges. | B |
| POST | `/advancements/v2/meritBadges/counselors/assignMeritBadges` | JWT | Add merit badges a counselor may counsel. | B |
| POST | `/advancements/v2/meritBadges/counselors/assignToYouth` | JWT | Assign a counselor to youth for specific merit badges (bulk). | B |
| GET | `/advancements/v2/meritBadges/counselors/classes` | JWT | List a counselor's classes. | B |
| POST | `/advancements/v2/meritBadges/counselors/classes` | JWT | Create a counselor class (merit badge + list of scouts). | B |
| DELETE | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}` | JWT | Delete a counselor class. | B |
| PUT | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}` | JWT | Rename/describe a counselor class. | B |
| POST | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts` | JWT | Add scouts to a counselor class. | B |
| POST | `/advancements/v2/meritBadges/counselors/classes/{counselorClassId}/scouts/removeMembership` | JWT | Remove scouts from a counselor class. | B |
| POST | `/advancements/v2/meritBadges/counselors/removeFromYouth` | JWT | Unlink a counselor from youth entirely. | B |
| POST | `/advancements/v2/meritBadges/counselors/removeMeritBadges` | JWT | Remove merit badges from a counselor. | B |
| POST | `/advancements/v2/meritBadges/counselors/search` | JWT | Search merit badge counselors (read sent as POST). | B |
| POST | `/advancements/v2/meritBadges/counselors/youths/assigned` | JWT | Which counselors are assigned to which youth (read sent as POST). | B |
| POST | `/advancements/v2/meritBadges/counselors/youths/removeMeritBadges` | JWT | Unlink a counselor from specific merit badges of specific youth. | B |
| POST | `/advancements/v2/organization/{organizationGuid}/meritBadges/printBlueCard` | JWT | Generate blue cards for a unit's youth. | B |
| POST | `/advancements/v2/organization/meritBadges/printBlueCard` | JWT | Generate blue cards (counselor view, across units). | B |

## Advancement file imports

Details: [imports.md](imports.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/advancements/v2/organization/{organizationGuid}/meritBadges/importFile` | JWT | Summer-camp CSV import: current file status. | B |
| POST | `/advancements/v2/organization/{organizationGuid}/meritBadges/importFile` | JWT | Summer-camp CSV import: upload file and options. | B |
| DELETE | `/advancements/v2/organization/{organizationGuid}/meritBadges/importFile/{importFileId}` | JWT | Summer-camp CSV import: cancel. | B |
| POST | `/advancements/v2/organization/{organizationGuid}/meritBadges/importFile/{importFileId}/start` | JWT | Summer-camp CSV import: commit after review. | B |
| GET | `/advancements/v2/organization/{organizationGuid}/meritBadges/requirements/importFile` | JWT | Summer-camp CSV import: parsed rows and errors. | B |
| GET | `/persons/advancementImports?organizationGuid` | JWT | Vendor (Troopmaster/Packmaster) import history (?organizationGuid=). | B |
| POST | `/persons/advancementImports?organizationGuid` | JWT | Upload a vendor advancement file (?organizationGuid=). | B |
| DELETE | `/persons/advancementImports/{importId}` | JWT | Cancel a pending vendor import. | B |

## Organizations, rosters and sub-units

Details: [organizations-and-rosters.md](organizations-and-rosters.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| POST | `/advancements/{organizationGuid}/sbEducationRecords` | JWT | Get Education Records | B |
| POST | `/advancements/{organizationGuid}/sbExtendedProfiles` | JWT | Read Quick Entry profile records for a list of memberIds (read sent as POST). | B |
| POST | `/advancements/{userId}/pictureUpload` | JWT | Create Picture Upload | B |
| POST | `/advancements/v2/{organizationGuid}/sbExtendedProfile` | JWT | Post Sb Extended Profile | B |
| POST | `/advancements/v2/{organizationGuid}/sbSchoolInformation/quickEntry` | JWT | Bulk set youth school names: [{personGuid, schoolName}]. | B |
| GET | `/advancements/v2/denChief?c` | public ✔ | Den chief email-confirmation link target (?c=token); no JWT needed. Probe: 400 "Required query parameter c not specified". | B |
| POST | `/advancements/v2/denChief/emailConfirmation` | JWT | Send the den chief confirmation email. | B |
| POST | `/advancements/v2/denChief/reviewPosition` | JWT | Accept or reject a den chief request from the emailed link: {c, i, confirm}. | B |
| POST | `/advancements/v2/denChief/search` | JWT | Find a den chief candidate from another unit by {lastName, memberId}. | B |
| PUT | `/advancements/v2/unit/{unitId}` | JWT | Update unit settings (the app uses it to set the unit time zone). | B |
| GET | `/organizations/{organizationGuid}/adjustedOLRSettings` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/{organizationGuid}/advancementsReadyToBeAwarded?advancementType&orderBy` | JWT | Advancements approved and waiting to be awarded. | BD |
| GET | `/organizations/{organizationGuid}/availablePositions` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/{organizationGuid}/childOrganizations?includeStem=true` | JWT? | Units under a council or district. Query `includeStem=true`. Bearer token. | GC |
| GET | `/organizations/{organizationGuid}/districtAndSubDistricts` | JWT | Districts and sub-districts of a council. | B |
| GET | `/organizations/{organizationGuid}/leads` | JWT | Membership leads (prospective-member inquiries). | DC |
| GET | `/organizations/{organizationGuid}/members` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/{organizationGuid}/membershipSummary` | JWT | Membership counts for an organization. | DC |
| GET | `/organizations/{organizationGuid}/olrSettings` | JWT | Online registration settings. | DC |
| PUT | `/organizations/{organizationGuid}/olrSettings` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/{organizationGuid}/orgTrainingSummary` | JWT | Training summary for the adults of an organization. | DC |
| GET | `/organizations/{organizationGuid}/pin` | JWT | Unit registration / BeAScout pin information. | DGC |
| PUT | `/organizations/{organizationGuid}/pin` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/{organizationGuid}/pin/addContactPersons` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/{organizationGuid}/pin/contactPersons/{contactPersonId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/{organizationGuid}/registrations/dashboard` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/{organizationGuid}/subCouncilAndServiceAreas` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/{organizationGuid}/units` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/alumniMembershipSummary` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/organizations/camps/search` | JWT | Search camps (read sent as POST). | B |
| GET | `/organizations/councils` | JWT | List of councils. | DC |
| POST | `/organizations/organizationsWithinRadius` | JWT | Find organizations near a latitude/longitude (read sent as POST). | B |
| GET | `/organizations/orgTypePositions/{organizationTypeId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/positions/{organizationGuid}` | JWT | Get Org Positions | BD |
| POST | `/organizations/positions/{organizationGuid}/reassignPositions` | JWT | Reassign registered adult positions: [{PositionId, Assign:[{personguid, EffectiveDt, ExpiryDt}], Expire:[...]}]. | B |
| POST | `/organizations/units/search?unitStatus` | JWT | Search units in a council or district (read sent as POST); ?unitStatus=all. | B |
| POST | `/organizations/v2/{organizationGuid}/adults` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/advancementDashboard` | JWT | Get Org Advancements Dashboard | BDF |
| POST | `/organizations/v2/{organizationGuid}/advancementsReadyToBeAwarded` | JWT | Advancements approved and waiting to be awarded (v2 path). | F |
| POST | `/organizations/v2/{organizationGuid}/assignDistrict` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/{organizationGuid}/assignUnitsToDistrict` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/cbcAccount` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/cbcAccount` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/charters` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/charters` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/{organizationGuid}/charters/{charterId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/{organizationGuid}/charters/{charterId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/charters/{charterId}/feeRecap/{id}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/charters/{charterId}/feeRecapSummary` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/charters/{charterId}/lflGroup` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/charters/{charterId}/lflGroup` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/{organizationGuid}/charters/{charterId}/lflGroup` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/{organizationGuid}/charters/{charterId}/lflGroup/{lflGroupId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/charters/{charterId}/members` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/organizations/v2/{organizationGuid}/charters/{charterId}/term` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/{organizationGuid}/councilStructure` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/{organizationGuid}/councilStructure/{councilStructureId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/denChief` | JWT | Get Unit Den Chiefs | B |
| POST | `/organizations/v2/{organizationGuid}/denChief/{action}` | JWT | Generic form of denChief/add and denChief/remove used when saving a den: add or remove a den chief; the last segment is the literal action add or remove. | B |
| POST | `/organizations/v2/{organizationGuid}/denChief/add` | JWT | Add Den Chief | B |
| POST | `/organizations/v2/{organizationGuid}/denChief/remove` | JWT | Remove Den Chief | B |
| GET | `/organizations/v2/{organizationGuid}/districtAdvancementDashboard` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/districts` | JWT? | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/glAccount` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/organizations/v2/{organizationGuid}/glAccount/{glAccountId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/glCashAccount` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/glCashAccount` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/{organizationGuid}/glCashAccount/{glCashAccountId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/key3` | JWT | Key 3 leaders of an organization with primary email and phone. | DC |
| GET | `/organizations/v2/{organizationGuid}/leadDashboard` | JWT | Leads dashboard. | DC |
| GET | `/organizations/v2/{organizationGuid}/manualCharterInfo` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/manualCharterInfo` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/members` | JWT? | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/membershipPinDashboard` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/nonUnitRenewalEmail?year` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/OLRDashboard` | JWT | Online registration dashboard. | DC |
| GET | `/organizations/v2/{organizationGuid}/olrFees` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/organizations/v2/{organizationGuid}/olrFees` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/OLRLeadsDashboard` | JWT | Online registration leads dashboard. | DC |
| POST | `/organizations/v2/{organizationGuid}/orgAdults` | JWT | Registrar-style adult roster (read sent as POST). | BDF |
| GET | `/organizations/v2/{organizationGuid}/orgTrainingSummary` | JWT | Training summary for the adults of an organization (v2 path). | F |
| POST | `/organizations/v2/{organizationGuid}/orgYouths` | JWT | Registrar-style youth roster with registration details (read sent as POST). | BDF |
| GET | `/organizations/v2/{organizationGuid}/profile` | no token at gateway ✔ | Organization profile (charter, district, council, Key 3, meeting place). Probe: 400 "Invalid request - \". | BDF |
| PUT | `/organizations/v2/{organizationGuid}/profile` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/promoCodes?promoCode` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/organizations/v2/{organizationGuid}/promoCodes` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| DELETE | `/organizations/v2/{organizationGuid}/promoCodes/{promoCodeId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| PUT | `/organizations/v2/{organizationGuid}/promoCodes/{promoCodeId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/recharterFees` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/organizations/v2/{organizationGuid}/recharterFees` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/recipients` | JWT | Get Recipients | B |
| GET | `/organizations/v2/{organizationGuid}/registrations` | JWT | Registrations in an organization. | DC |
| GET | `/organizations/v2/{organizationGuid}/renewalDashboard` | JWT | Renewal (recharter) dashboard. | DFC |
| POST | `/organizations/v2/{organizationGuid}/sendYPTEmail` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/trainingSummary` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/{organizationGuid}/unitActivitiesDashboard` | JWT | Get Org Activity Dashboard | BDF |
| GET | `/organizations/v2/{organizationGuid}/unitAdvancementDashboard` | JWT | Unit advancement dashboard (alternate). | DFC |
| POST | `/organizations/v2/{organizationGuid}/unitRenewal` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/{organizationGuid}/unitRenewals` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/unitRenewalStatusDashboard` | JWT | Unit renewal status dashboard. | DFC |
| GET | `/organizations/v2/{organizationGuid}/unitRoundtableAttendance` | JWT | Roundtable attendance for units. | DFC |
| POST | `/organizations/v2/{organizationGuid}/uploadPersonsCouncilRequirements` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/{organizationGuid}/youthMembershipDashboard` | JWT | Youth membership dashboard. | DC |
| POST | `/organizations/v2/{organizationGuid}/youths` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/organizations/v2/communityOrganizations/{organizationGuid}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/communityOrganizations/{organizationGuid}/address` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/communityOrganizations/{organizationGuid}/address/{addressId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/address/{addressId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/communityOrganizations/{organizationGuid}/personnel` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/communityOrganizations/{organizationGuid}/personnel/{personnelId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/personnel/{personnelId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/communityOrganizations/{organizationGuid}/phone` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/communityOrganizations/{organizationGuid}/phone/{phoneId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/phone/{phoneId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/profile` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/communityOrganizations/{organizationGuid}/units` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/communityOrganizations/{organizationGuid}/webContact` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/communityOrganizations/{organizationGuid}/webContact/{webContactId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/webContact/{webContactId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/communityOrganizations/add` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/organizations/v2/communityOrganizations/search` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/organizations/v2/NESAMembershipDownload?page&perPage&currentStatusId&startDate&finishDate` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/organizations/v2/NESAregistrations?currentStatusId&page&perPage&sortOrder&startDate&finishDate` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/organizations/v2/organizations/{organizationId}` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/organizations/v2/orgPersonSelection` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}` | JWT | Delete a den or patrol. | B |
| PUT | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}` | JWT | Rename/update a den or patrol. | B |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/adults` | JWT | Add adults to a den or patrol. | B |
| DELETE | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/users?userId` | JWT | Remove members from a den or patrol (?userId=comma list). | B |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/{subUnitId}/youths` | JWT | Add youth to a den or patrol. | B |
| POST | `/organizations/v2/units/{organizationGuid}/{subUnitType}/add` | JWT | Create a den or patrol. | B |
| GET | `/organizations/v2/units/{organizationGuid}/adults` | JWT | Unit adult roster. | BDF |
| POST | `/organizations/v2/units/{organizationGuid}/expire` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | JWT | Get Unit Leadership Positions | B |
| POST | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | JWT | Bulk add youth leadership positions: [{userId, positionId, dateStarted, dateEnded, approved, patrolId?}]. | B |
| PUT | `/organizations/v2/units/{organizationGuid}/leadershipPositions` | JWT | Bulk edit youth leadership positions: same elements plus userPositionId. | B |
| GET | `/organizations/v2/units/{organizationGuid}/parents` | JWT | Parent/guardian links for the unit's youth. | BDF |
| GET | `/organizations/v2/units/{organizationGuid}/pendingLeadershipPositions` | JWT | Get Unit Pending Leadership Positions | B |
| GET | `/organizations/v2/units/{organizationGuid}/subUnitAdults` | JWT | Get Sub Unit Adults | B |
| GET | `/organizations/v2/units/{organizationGuid}/subUnits` | JWT | Get Sub Units | BDF |
| GET | `/organizations/v2/units/{organizationGuid}/subUnitYouths` | JWT | Get Sub Unit Youths | B |
| GET | `/organizations/v2/units/{organizationGuid}/youths` | JWT | Unit youth roster. | BDF |
| POST | `/organizations/v2/units/add` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/organizations/v2/zip/{zip}/council` | public ✔ | Council serving a ZIP code, with its address, phone and email (no token). Unknown ZIP: M404 "Council not found". | GC |

## Persons, relationships and training

Details: [persons.md](persons.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/persons/{memberId}/personGuid` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/{personGuid}/advancementsCompleted` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/{personGuid}/alumniAwards` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/persons/{personGuid}/alumniProfile` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/persons/{personGuid}/alumniRegistrations` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/persons/{personGuid}/alumniSettings` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| DELETE | `/persons/{personGuid}/alumniSettings/{extendedProfileId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/{personGuid}/alumniSettings/options` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/persons/{personGuid}/alumniSettings/options` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/{personGuid}/applications` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/{personGuid}/eagleExtension` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/{personGuid}/eagleInformation` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| PUT | `/persons/{personGuid}/membershipRegistrations/{registrationId}` | JWT | Save Membership Registration | B |
| DELETE | `/persons/{personGuid}/memberships` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/{personGuid}/memberships` | JWT? | Listed by scouting-commons (from route probing), read-only. | C |
| POST | `/persons/{personGuid}/memberships` | JWT | Query a person's memberships (read sent as POST). | DC |
| PUT | `/persons/{personGuid}/memberships` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| DELETE | `/persons/{personGuid}/memberships/add` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/{personGuid}/memberships/add` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/{personGuid}/myScout` | JWT | Youth linked to the signed-in parent/guardian (one row per position). | BD |
| GET | `/persons/{personGuid}/nesaRegistrations` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| PUT | `/persons/{personGuid}/personalInfo` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/{personGuid}/positions` | JWT | A person's registered positions. | DC |
| GET | `/persons/{personGuid}/positionTrained` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/{personGuid}/profile` | JWT | Get User Myst Profile | BD |
| PUT | `/persons/{personGuid}/profile/{extendedProfileId}/extendedProfile` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/{personGuid}/profile/extendedProfile` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/{personGuid}/profile/hobbies/{hobbyId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| PUT | `/persons/{personGuid}/profile/hobbies/{hobbyId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/{personGuid}/profilePicture` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/persons/{personGuid}/profilePicture` | JWT | Create Profile Picture | B |
| PUT | `/persons/{personGuid}/profilePicture` | JWT | Update Profile Picture | B |
| GET | `/persons/{personGuid}/renewalRelationships` | JWT | Get Person Renewal Relationships | BD |
| GET | `/persons/{personGuid}/roleTypes?includeParentRoles&includeScoutbookRoles` | JWT | Get Role Types | BD |
| GET | `/persons/{personGuid}/subscriptions` | JWT | Get User Subscriptions | BD |
| POST | `/persons/{personGuid}/subscriptions` | JWT | Create Subscription | B |
| DELETE | `/persons/{personGuid}/subscriptions/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/{personGuid}/subscriptions/{subscriptionId}` | JWT | Update Subscription | B |
| POST | `/persons/{personGuid}/trainings` | JWT | Query a person's training records (read sent as POST). | DC |
| DELETE | `/persons/{personGuid}/trainings/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deletePersonTraining. | C |
| PUT | `/persons/{personGuid}/trainings/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function editPersonTraining. | C |
| POST | `/persons/{personGuid}/trainings/add` | JWT | Listed by scouting-commons (from my.scouting bundle); app function addTraining, addTrainingToPerson. | C |
| POST | `/persons/orgPersonSearch?level` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function searchOrgMembers. | C |
| POST | `/persons/positions/{personGuid}/assignFunctional` | JWT | Give an adult a functional position: {PositionId, OrganizationGuid, EffectiveDt, ExpiryDt}. | B |
| POST | `/persons/positions/{personGuid}/expireFunctional` | JWT | End an adult functional position: {PositionId, PkPersonPositionId, OrganizationGuid, ExpiryDt}. | B |
| POST | `/persons/search` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/sendNesaReceiptEmail` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/{memberId}/personprofile/clone` | JWT | Copy a person from another council. Body `{organizationGuid, memberId, firstName, lastName, dateOfBirth, sourceCouncilGuid}`. Returns `{memberId, personGuid, IsCreatedNewMainPerson}`. | C |
| GET | `/persons/v2/{personGuid}/{organizationGuid}/tools` | JWT | Tools the person can use inside one organization. | DC |
| POST | `/persons/v2/{personGuid}/adultAwards` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/persons/v2/{personGuid}/adultAwards/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/v2/{personGuid}/adultAwards/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/CbcForm28573` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/v2/{personGuid}/cbcHistory` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/v2/{personGuid}/cbcHistory` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/v2/{personGuid}/cbcHistory` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/councilRequirements` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/v2/{personGuid}/councilRequirements` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/persons/v2/{personGuid}/councilRequirements/{councilRequirementId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/v2/{personGuid}/councilRequirements/{councilRequirementId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/persons/v2/{personGuid}/deleteProfileInfo` | JWT | Delete Profile Info | B |
| POST | `/persons/v2/{personGuid}/eagleInformation` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/v2/{personGuid}/eagleInformation/{eagleInformationId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/{personGuid}/eagleRank` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/persons/v2/{personGuid}/membershipRegistrations` | JWT | Get Membership Registrations | BD |
| POST | `/persons/v2/{personGuid}/migrateFromArchiveToOLTP` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/persons/v2/{personGuid}/NESAPersonPosition/assign` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/{personGuid}/NESAPersonPosition/expire` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/v2/{personGuid}/parentGuardianInvitation` | JWT | Get Parent Guardian Invitation | BD |
| GET | `/persons/v2/{personGuid}/parentGuardianInvitation/{invitationId}` | JWT | Get Parent Guardian Invitation Details | B |
| DELETE | `/persons/v2/{personGuid}/parentGuardianInvitation/{parentRequestId}` | JWT | Delete Parent Guardian Invitation | B |
| POST | `/persons/v2/{personGuid}/parentGuardianInvitation/{parentRequestId}/accept` | JWT | Post Parent Guardian Invitation Accept | B |
| POST | `/persons/v2/{personGuid}/parentGuardianInvitation/create` | JWT | Post Parent Guardian Invitation | B |
| GET | `/persons/v2/{personGuid}/presignedUrl/{id}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/v2/{personGuid}/presignedUrl/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/privateInformation` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/persons/v2/{personGuid}/privateInformation` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/profile` | JWT | Person profile (v2). | F |
| PUT | `/persons/v2/{personGuid}/profile` | JWT | Update Akela Profile | B |
| POST | `/persons/v2/{personGuid}/profile/hobbies/{hobbyId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| PUT | `/persons/v2/{personGuid}/profile/hobbies/{hobbyId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| DELETE | `/persons/v2/{personGuid}/profilePicture` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/persons/v2/{personGuid}/rank` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| DELETE | `/persons/v2/{personGuid}/rank/{rankId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/persons/v2/{personGuid}/relationships?includeIneligibles` | JWT | Get Relationships | BD |
| POST | `/persons/v2/{personGuid}/relationships` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/persons/v2/{personGuid}/relationships/{relationshipId}` | JWT | Delete Relationship | B |
| PUT | `/persons/v2/{personGuid}/relationships/{relationshipId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/renewalRelationships` | JWT | Relationships used during renewal (v2). | F |
| GET | `/persons/v2/{personGuid}/renewals` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/v2/{personGuid}/roleTypes` | JWT | Role types (v2). | F |
| GET | `/persons/v2/{personGuid}/subscriptions` | JWT | Email/notification subscriptions (v2). | F |
| POST | `/persons/v2/{personGuid}/suspend` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/{personGuid}/suspendInfo` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/v2/{personGuid}/toolkits` | JWT | Organizations and tool contexts the person may open; includes admin/masquerade flags. | DC |
| GET | `/persons/v2/{personGuid}/tools` | JWT | Tools available to a person (v2). | F |
| GET | `/persons/v2/{personGuid}/trainings/positionTrainingRequirements` | JWT? | Listed by scouting-commons (from route probing), read-only. | C |
| POST | `/persons/v2/{personGuid}/trainings/positionTrainingRequirements` | JWT | Training requirements for the person's positions (read sent as POST). | DC |
| GET | `/persons/v2/{personGuid}/trainings/ypt` | JWT | Get Person Trainings YPT | BDF |
| GET | `/persons/v2/{personGuid}/validateEagleRequirement` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/persons/v2/{userId}/personprofile` | JWT | Get Person Profile | BDF |
| POST | `/persons/v2/addPerson` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniAffinityGroups` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniAwards` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniCouncilAffiliations` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniNeedHelpDocument` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniRanks` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/alumniScoutingAssociations` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/eaglePublicSearch` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/persons/v2/eagleRequest/{eagleRequestId}/submit` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/eagleRequest/add` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/persons/v2/findMatchingMemberIds` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/persons/v2/globalSearch` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/persons/v2/masterMemberId` | JWT | Listed by scouting-commons (from route probing), read-only. | C |
| POST | `/persons/v2/masterMemberId` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/persons/v2/masterMemberId/{memberId}` | JWT? | Person Merge (council registrar): the person records grouped under a member ID. | Y |
| POST | `/persons/v2/masterMemberId/{memberId}` | JWT | Person Merge: merge records. Body `{records: [{memberId, userName: null, belongToUser}]}`. | Y |
| GET | `/persons/v2/masterMemberId/{memberId}/mergeStatus` | JWT? | Person Merge: progress of a merge. | Y |
| GET | `/persons/v2/NESAPositionsDictionary?memberId&positionContext` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/persons/v2/nesaRegistrations?userName` | JWT | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/persons/v2/relationshipSearch` | JWT | Post Person Search By Member Id | B |
| POST | `/persons/v2/sendRenewalEmail` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |

## Registration, renewal and transfers

Details: [registration.md](registration.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| PUT | `/registrations/{applicationId}/applicants/{applicantId}/applicantQuestionResponses/{applicantQuestionResponseId}` | JWT | Applicant answers a screening question on their own application. Body `{answer, moreInfo, applicantQuestionId}`. | Y |
| PUT | `/registrations/{applicationId}/applicants/{applicantId}/references/{referenceId}` | JWT | Applicant edits a reference. Body `{firstName, lastName, phoneNumber}`. | Y |
| GET | `/registrations/{organizationGuid}/unitlessMembers` | JWT? | Members registered at a district or council with no unit ("Members Without Unit"). | C |
| GET | `/registrations/{registrationId}` | JWT? | Listed by scouting-commons (from route probing), read-only. | C |
| PUT | `/registrations/{registrationId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/{registrationId}/accept` | JWT | Accept an online application. Body `{positionId}` (303 Youth Member for youth). Needs a unit, district or council acceptance role. | C |
| POST | `/registrations/{registrationId}/acknowledge` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/{registrationId}/applicants/{applicantId}/references` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/{registrationId}/ccRecommend` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/{registrationId}/notes` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/registrations/{registrationId}/notes` | JWT | Add a note to an application. Body `{note, isSystemGenerated: false}`. | C |
| GET | `/registrations/{registrationId}/payments` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/registrations/{registrationId}/payments` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| PUT | `/registrations/{registrationId}/payments/{paymentId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/registrations/{registrationId}/processManualPayment` | JWT | Record a cash or check payment on an application. Body `{paymentAmount, paymentDate}`. | C |
| POST | `/registrations/{registrationId}/refund` | JWT | Refund an application payment. Body `{paymentId, amount}`. | C |
| GET | `/registrations/{registrationId}/shoppingCart` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/registrations/{registrationId}/status` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/{registrationId}/status` | JWT | Change an application's status (return, reassign, applicant submit). Body has `registrationStatusId` plus `ownerGuid`, `appliedToOrgGuid`, `instructions` or `reassignReasonId`. | C |
| GET | `/registrations/{registrationId}/status/public` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/registrations/registrations` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/registrations/alumni` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/registrations/registrations/processPendingRegistrations` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/registrations/registrations/stem` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/unitType/{unitTypeId}/basicRequirements` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/{organizationGuid}/addBatch` | JWT | Create a recharter or new-unit batch. Body `{charterId, batchApplicationTypeId}` (2 recharter, 5 late, 6 long expired, 4 new unit). | C |
| GET | `/registrations/v2/{organizationGuid}/addReg` | JWT? | List Additional Registration uploads (`importId`, `fileType`, status, upload date). | C |
| GET | `/registrations/v2/{organizationGuid}/addReg/{importId}/feeRecap` | JWT? | Presigned link to a fee breakdown CSV for an upload: `{get, expiresAt}`. | C |
| POST | `/registrations/v2/{organizationGuid}/addReg/{regType}` | JWT | Additional Registration: submit a CSV of new members (council AddReg role). | C |
| POST | `/registrations/v2/{organizationGuid}/addReg/{regType}/previewPayment` | JWT | Additional Registration: upload a CSV (`regType` adult, youth or participant) and get it back with fee columns. | C |
| POST | `/registrations/v2/{organizationGuid}/batch` | JWT | List recharter or new-unit batches (read sent as POST). Body `{status: "wip" \| "complete"}`, optionally `charterId`. | C |
| DELETE | `/registrations/v2/{organizationGuid}/batch/{batchId}` | JWT | Delete an unposted recharter batch. | C |
| GET | `/registrations/v2/{organizationGuid}/batch/{batchId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/registrations/v2/{organizationGuid}/batch/{batchId}` | JWT | Update a batch; the only body seen is `{isCorSigned: true}`. | C |
| GET | `/registrations/v2/{organizationGuid}/batch/{batchId}/feeSummary` | JWT? | Fees for a recharter batch, keyed by fee name, with `batchTotalFee`. | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/loadRoster` | JWT | Copy the unit's current roster into a recharter batch. No body. | C |
| GET | `/registrations/v2/{organizationGuid}/batch/{batchId}/persons?memberId` | JWT? | People in a recharter batch (optionally one member), with batch person IDs, positions and flags. | Y |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/persons` | JWT | Update batch people in bulk: `[{batchApplicationPersonId, isRemoved \| isMultiple, USAddress, term}]`. | C |
| PUT | `/registrations/v2/{organizationGuid}/batch/{batchId}/persons/{batchApplicationPersonId}` | JWT | Change one person in a recharter batch. Body: some of `{isRemoved, requestedFkPositionId, fromFkPersonPositionId, fromOrgGuid, memberId, isForm28573Certified, isNewMemberAppCompleted, dob}`. | Y |
| GET | `/registrations/v2/{organizationGuid}/batch/{batchId}/persons/{batchApplicationPersonId}/shoppingCarts` | JWT? | Fees for one person in a recharter batch: `[{feeStructureCode, productAmount, …}]`. | Y |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/persons/add` | JWT | Add a new person to a recharter batch (body on registration.md). | C |
| GET | `/registrations/v2/{organizationGuid}/batch/{batchId}/post` | JWT? | Post (submit) a recharter batch. A GET that changes data. | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/postLfL` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/processPayment` | JWT | Pay for a recharter batch (`productName: "RECHARTER"`, itemized receipt). | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/refreshRoster` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/validateLflGroup` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{organizationGuid}/batch/{batchId}/validateRoster` | JWT | Validate a recharter roster. Body `{isCouncilPaid, unitType, minimum2Youth: true}`. Returns `validationMessages[]`. | C |
| GET | `/registrations/v2/{organizationGuid}/membershipRenewal?positionId&memberId` | JWT? | Defined in the my.scouting.org app but never called; purpose unknown. | Y |
| POST | `/registrations/v2/{organizationGuid}/olrRenewalPaperwork` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{organizationGuid}/processCsu` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/registrations/v2/{organizationGuid}/recharterplus/{regType}/{batchId}` | JWT | Delete the saved CSV rows of a recharter batch. | Y |
| POST | `/registrations/v2/{organizationGuid}/recharterplus/{regType}/{batchId}` | JWT | Save the CSV rows kept with a recharter batch (multipart `file`). `regType` is adult, youth or participant. | Y |
| GET | `/registrations/v2/{organizationGuid}/recharterplus/presignedUrl/{regType}/{batchId}` | JWT? | Presigned S3 links to the saved CSV rows of a recharter batch: `{get, put\|post, expiryDt, status}`. | Y |
| GET | `/registrations/v2/{organizationGuid}/stripe/bankOnFile` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/{organizationGuid}/stripe/bankOnFile` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/v2/{organizationGuid}/validateCsu` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/{organizationGuid}/validateForRecharter` | JWT | Validate an organization's roster for recharter. | DC |
| POST | `/registrations/v2/{personGuid}/expireRegistration` | JWT | Expire a registered position. Body `{personPositionId, registrationId, expireDate}`. | C |
| POST | `/registrations/v2/{registrationId}/AddBLSubscription` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/applyPromoCode` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/registrations/v2/{registrationId}/close` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/doNotAccept` | JWT | Decline an online application. No body. | C |
| DELETE | `/registrations/v2/{registrationId}/militaryPromoCode` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/militaryPromoCode/apply` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/v2/{registrationId}/payments` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/{registrationId}/payments` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/processOLRPaymentToken` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/removeBLSubscription` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/removePromoCode` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/registrations/v2/{registrationId}/shoppingCartNESA` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/registrations/v2/{registrationId}/stripe/processKlarnaOLRPayment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/stripe/processOLRPayment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/{registrationId}/withdraw` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/addReg/bulkNESA` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| GET | `/registrations/v2/batchPersonSearch` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/batchPersonStatus` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/NESA/nonRevenue` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/registrations/v2/orders?isMultiple` | JWT | Listed by scouting-commons (from my.scouting bundle); app function createRenewalOrder. | C |
| GET | `/registrations/v2/orders/{orderId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/orders/{orderId}/accept` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/v2/orders/{orderId}/bsaPayments` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/orders/{orderId}/bsaPayments` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/doNotAccept` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/items` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/registrations/v2/orders/{orderId}/items/{itemId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/primary` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/processUnitRenewalPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/processUnitRenewalPayment/fullDiscount` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/processUnitTokenPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/stripe/processKlarnaOLRRenewalPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/stripe/processOLRRenewalPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/stripe/processUnitRenewalPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/stripe/processUnitTokenPayment/{id}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/{orderId}/withdraw` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/v2/orders/{organizationGuid}/{unitBatchId}/batchOrderPayments` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/orders/{organizationGuid}/{unitBatchId}/batchOrderPayments` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/registrations/v2/orders/{organizationGuid}/{unitBatchId}/batchOrderPayments/{paymentId}` | JWT | Change a unit renewal payment. Body `{paymentMethodType}`. | Y |
| POST | `/registrations/v2/orders/batch` | JWT | Start a unit-paid renewal. Body `{organizationGuid, persons[{personGuid, forMemberId, isBoysLife, fkPersonPositionId, positionId}]}`. | C |
| GET | `/registrations/v2/orders/batch/{batchId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/orders/batch/deleteOrder` | JWT | Remove orders from a unit renewal. Body `{organizationGuid, unitBatchId, orders: [bsaOrderId]}`. | C |
| GET | `/registrations/v2/orders/familyBatch` | JWT? | The signed-in member's family renewal batches. | Y |
| POST | `/registrations/v2/orders/familyBatch` | JWT | Start a family renewal. Body `{persons[{personGuid, forMemberId, isBoysLife, fkPersonPositionId, positionId, renewToOrgGuid}]}`. Returns `familyBatchId`. | Y |
| DELETE | `/registrations/v2/orders/familyBatch/{familyBatchId}/batchOrderPayments` | JWT | Delete a family renewal payment record. | Y |
| GET | `/registrations/v2/orders/familyBatch/{familyBatchId}/batchOrderPayments` | JWT? | Payment records of a family renewal. | Y |
| POST | `/registrations/v2/orders/familyBatch/{familyBatchId}/batchOrderPayments` | JWT | Create a payment record for a family renewal. | Y |
| POST | `/registrations/v2/orders/familyBatch/{familyBatchId}/stripe/processFamilyRenewalPayment/{paymentId}` | JWT | Pay a family renewal with Stripe. | Y |
| POST | `/registrations/v2/orders/familyBatch/deleteOrder` | JWT | Withdraw a family renewal. Body `{familyBatchId}`. | Y |
| POST | `/registrations/v2/orders/promoCode/apply` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/promoCode/military/apply` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/promoCode/military/remove` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/orders/promoCode/remove` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/paymentGroup` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/registrations/v2/paymentGroup/{paymentGroupId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/registrations/v2/paymentGroup/{paymentGroupId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/paymentGroup/{paymentGroupId}/stripe/processKlarnaOLRPayment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/paymentGroup/{paymentGroupId}/stripe/processOLRPayment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/paymentGroup/{paymentGroupId}/stripe/processOLRPaymentToken` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/paymentIntent/cancel` | JWT | Cancel an abandoned Klarna payment. Body `{productName, bsaApplicationId}`. | Y |
| GET | `/registrations/v2/registrations/{registrationId}` | JWT? | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| POST | `/registrations/v2/sendCBCApprovalEmail` | JWT | Send the background check approval email. Body `{memberId}`. | C |
| GET | `/registrations/v2/shoppingCarts` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/registrations/v2/transferIn/unit` | JWT | Transfer members into a unit (Key 3 or delegate). Body `{appliedToOrgGuid, mode: "transfer", members[{appliedPositionId, existingOrgGuid, memberId, personPositionId, registrationId}]}`. | C |
| POST | `/registrations/v2/transferMultiples` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/registrations/v2/transferMultiples/add` | JWT | Transfer selected members from the Organization Manager roster. Body is an array of `{personGuid, memberId, names, isAdult, appliedToOrgGuid, existingOrgGuid, isTransfer, isMultiple, personPositionId, registrationId}`. Returns `[{message, registrationId}]`. | C |
| POST | `/registrations/v2/transferMultiples/addRT` | JWT | Registrar transfer or multiple registration. Body `{appliedToOrgGuid, isTransfer, mode, effectiveDate, members[…]}`. | C |

## Lookups (reference lists)

Details: [lookups.md](lookups.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/lookups/accountCreation/securityQuestions` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchSecurityQuestions. Probe: 404 "/accountCreation/securityQuestions". | C |
| GET | `/lookups/address/addressTypes` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/address/countries` | public ✔ | Countries. | BDFM |
| GET | `/lookups/address/states` | public ✔ | US states and military postal codes. | BD |
| GET | `/lookups/advancements/activityCategories` | public ✔ | Categories for service/activity logs. | BD |
| GET | `/lookups/advancements/activityCollaborativeOrganizations` | public ✔ | Partner organizations for service activities. | BD |
| GET | `/lookups/advancements/activityTypes` | public ✔ | Activity log types (service, camping, hiking, ...). | DC |
| GET | `/lookups/advancements/akelaMeritBadges` | public ✔ | Map registration-system merit badge IDs to Scoutbook IDs (230 rows, public). | PC |
| GET | `/lookups/advancements/calendarEventTypes` | public ✔ | Calendar event types and which unit types may use them. | B |
| GET | `/lookups/advancements/meritBadgeCategories` | public ✔ | Merit badge categories. | DC |
| GET | `/lookups/advancements/positions` | public ✔ | Unit positions with age limits and flags. | BD |
| GET | `/lookups/advancements/ranks` | public ✔ | Lightweight rank list with program and unit type. | DC |
| GET | `/lookups/advancements/swimmingClassification` | public ✔ | Swimming classifications. | BD |
| GET | `/lookups/advancements/unitTimezone` | public ✔ | Time zones a unit may use. | BD |
| GET | `/lookups/advancements/unitTypes` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/advancements/youthLeadershipPositions` | public ✔ | Youth leadership positions (for leadership history). | BD |
| GET | `/lookups/alumni/affinityGroups` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/alumniMembershipLevels` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/councilAffiliations` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/localAwards` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/nesaMembershipLevels` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/scoutingAssociations` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/alumni/subscriptionTopics` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchSubscriptions. | C |
| GET | `/lookups/commissioners/visitTypes` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchCommissionerVisitTypes. | C |
| GET | `/lookups/communications/classifications` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/communications/communicationTypes` | public ✔ | Email/phone communication types. | BD |
| GET | `/lookups/communications/mobilePhoneCarrier` | public ✔ | Mobile phone carriers. | BD |
| GET | `/lookups/communications/phoneCountryCodes` | public ✔ | Phone country codes. | BD |
| GET | `/lookups/communications/socialMedia` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/leads/heardAbouts` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchHeardAbouts. | C |
| GET | `/lookups/leads/leadSources` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchLeadSources. | C |
| GET | `/lookups/leads/leadStatuses` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchLeadStatuses. | C |
| GET | `/lookups/organizations/communityOrganizations/categories` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchCommunityOrganizationsCategories. | C |
| GET | `/lookups/organizations/communityOrganizations/types` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/organizations/expiryDates` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgExpiryDate. Probe: 400 "Required query parameter orgType not specified". | C |
| GET | `/lookups/organizations/positions` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/organizations/programs` | JWT? | Listed by scouting-commons (from route probing), read-only. Probe: 501 "Not implemented". | C |
| GET | `/lookups/organizations/types` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/organizations/unitAffiliations` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitAffilitions. | C |
| GET | `/lookups/organizations/unitedWayOrg` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitedWayOrganizations. | C |
| GET | `/lookups/organizations/units/programs` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitPrograms. | C |
| GET | `/lookups/organizations/units/specialInterestTypes` | public ✔ | Special-interest (Exploring/Venturing) unit types. | DC |
| GET | `/lookups/organizations/unitTypeProgram` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitTypeProgram. | C |
| GET | `/lookups/organizations/unitTypes` | public ✔ | Unit types (Pack, Troop, Team, Crew, Ship, Post, Club). | DC |
| GET | `/lookups/person/concentrations` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchConcentrations. | C |
| GET | `/lookups/person/councilRequirements` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/lookups/person/employers` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/person/ethnicities` | public ✔ | Ethnicity codes. | DC |
| GET | `/lookups/person/genders` | public ✔ | Gender codes. | DC |
| GET | `/lookups/person/grades` | public ✔ | School grades. | BD |
| GET | `/lookups/person/handicaps` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchHandicaps. | C |
| GET | `/lookups/person/industries` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchIndustries. | C |
| GET | `/lookups/person/maritalStatuses` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/person/nameSuffixes` | public ✔ | Name suffixes. | BD |
| GET | `/lookups/person/occupations` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/person/occupationTypes` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/person/persongrades` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchPersonGrades. | C |
| GET | `/lookups/person/positions` | public ✔ | All registered position codes. | BD |
| GET | `/lookups/person/reciprocalRelationships` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchReciprocalRelationships. | C |
| GET | `/lookups/person/relationshipTypes` | public ✔ | Relationship types (Father of, Mother of, ...). | B |
| GET | `/lookups/person/religions` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/person/schools` | public ✔ | School search; requires ?name=. Probe: 400 "Required query parameter name not specified". | B |
| GET | `/lookups/person/specialNeeds` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchSpecialNeeds. | C |
| GET | `/lookups/person/titlePrefixes` | public ✔ | Title prefixes (Dr, Mr, ...). | BD |
| GET | `/lookups/person/titleSuffixes` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchTitleSuffixes. | C |
| GET | `/lookups/productPricing` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/productPricing/{id}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchCouncilFees. | C |
| GET | `/lookups/registrations/applicantQuestions` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchApplicantQuestions. | C |
| GET | `/lookups/registrations/applicationStatus` | public ✔ | Registration application status codes. | DC |
| GET | `/lookups/registrations/applicationTypes` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchApplicationTypes. | C |
| GET | `/lookups/registrations/bsaOrderType` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/registrations/cbcVendors` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchCBCVendors. | C |
| GET | `/lookups/registrations/orderSource` | public ✔ | Listed by scouting-commons (from advancements/directory bundle), read-only. | C |
| GET | `/lookups/registrations/paymentTypes` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/registrations/promoAmountTypes` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchPromoCodesAmountTypes. | C |
| GET | `/lookups/registrations/promoProductPrograms` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchPromoCodesProductPrograms. | C |
| GET | `/lookups/registrations/promoProductTypes` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchPromoCodesProductTypes. | C |
| GET | `/lookups/registrations/reassignReasons` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchReassignReasons. | C |
| GET | `/lookups/registrations/renewalOptoutReasons` | public ✔ | Reasons a member opts out of renewal. | B |
| GET | `/lookups/registrations/statuses` | public ✔ | Listed by scouting-commons (from route probing), read-only. | C |
| GET | `/lookups/trainings/allTrainingCourses` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchAllTrainingCourses. | C |
| GET | `/lookups/trainings/courses` | public ✔ | Training course catalog. | DC |
| GET | `/lookups/userAccounts/securityQuestions` | public ✔ | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUserAccountsSecurityQuestions. | C |

## Calendar, events, activities and messages

Details: [calendar-activities-messages.md](calendar-activities-messages.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/advancements/activities/{activityId}` | JWT | Get Event Activity By Id | BD |
| PUT | `/advancements/activities/{activityId}` | JWT | Update an activity log (v1). | B |
| DELETE | `/advancements/activities/{activityId}/collaborativeOrganizations/{organizationGuid}` | JWT | Remove a collaborating organization from an activity. | B |
| POST | `/advancements/activities/{activityId}/collaborativeOrganizations/add` | JWT | Add collaborating organizations to an activity. | B |
| PUT | `/advancements/activities/{activityId}/nonRegisteredOrganizationParticipants/{activityDetailsId}` | JWT | Edit Non Registered Org Participants | B |
| PUT | `/advancements/activities/{activityId}/registeredParticipants` | JWT | Edit Activity Records | B |
| DELETE | `/advancements/activities/{activityId}/registeredParticipants/{activityRecordId}` | JWT | Delete Activity Record | B |
| POST | `/advancements/events` | JWT | Query calendar events (read sent as POST). | BD |
| GET | `/advancements/events/{eventId}` | JWT | Get Calendar Event | BD |
| PUT | `/advancements/events/{eventId}` | JWT | Update Calendar Event | B |
| PUT | `/advancements/events/{eventId}/reminders/{reminderId}` | JWT | Edit an event reminder (v1 path). | BC |
| POST | `/advancements/events/{eventId}/reminders/add` | JWT | Add a reminder to an event (v1 path). | BC |
| POST | `/advancements/events/add` | JWT | Create a calendar event (v1). | B |
| GET | `/advancements/events/calendar/{unitId}` | public ✔ | Public iCal feed of a unit calendar (no token). A unit with no events gets a "Please unsubscribe" placeholder event. | G |
| GET | `/advancements/events/calendar/{unitId}/{subUnitId}` | public ✔ | Public iCal feed of one den or patrol calendar (no token). | G |
| PUT | `/advancements/users/{userId}` | JWT | Update SBProfile | B |
| PUT | `/advancements/users/{userId}/comments/{commentId}` | JWT | Put Event Comment | B |
| POST | `/advancements/v2/{organizationGuid}/email` | JWT | Post Email | B |
| POST | `/advancements/v2/{organizationGuid}/email/attachment` | JWT | Post Email Attachment | B |
| POST | `/advancements/v2/activities?page&perPage` | JWT | Query activity logs (read sent as POST); ?page&perPage. | BD |
| DELETE | `/advancements/v2/activities/{activityId}` | JWT | Delete Activity | B |
| PUT | `/advancements/v2/activities/{activityId}` | JWT | Update Activity | B |
| POST | `/advancements/v2/activities/{activityId}/registeredParticipants/add` | JWT | Add Activity Records | B |
| POST | `/advancements/v2/activities/add` | JWT | Create an activity log (camping, hiking, service). | B |
| POST | `/advancements/v2/activities/approve` | JWT | Approve activity log records. | B |
| POST | `/advancements/v2/activities/decline` | JWT | Decline activity log records. | B |
| DELETE | `/advancements/v2/events/{eventId}` | JWT | Delete Event | B |
| GET | `/advancements/v2/events/{eventId}/guests` | JWT | Get Guests | BD |
| POST | `/advancements/v2/events/{eventId}/guests` | JWT | Add Guests | B |
| DELETE | `/advancements/v2/events/{eventId}/guests/{calendarEventGuestId}` | JWT | Delete Guest | B |
| PUT | `/advancements/v2/events/{eventId}/guests/{calendarEventGuestId}` | JWT | Update Guest | B |
| GET | `/advancements/v2/events/{eventId}/invitees` | JWT | Get Event Invitees | B |
| POST | `/advancements/v2/events/{eventId}/invitees` | JWT | Add Event Invitee | B |
| PUT | `/advancements/v2/events/{eventId}/invitees` | JWT | Edit Event Invitee | B |
| DELETE | `/advancements/v2/events/{eventId}/invitees/{userId}` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C |
| POST | `/advancements/v2/events/{eventId}/invitees/delete` | JWT | Remove several invitees from an event (body lists them). | BC |
| POST | `/advancements/v2/events/{eventId}/organizations/add` | JWT | Add Event Units | B |
| POST | `/advancements/v2/events/{eventId}/permissionSlipProfiles` | JWT | Post Permission Slip Profiles | B |
| DELETE | `/advancements/v2/events/{eventId}/reminders/{reminderId}` | JWT | Delete an event reminder (v2 path). | BC |
| POST | `/advancements/v2/events/{eventId}/reminders/send` | JWT | Send Event Reminder | B |
| GET | `/advancements/v2/events/{eventId}/requirements` | JWT | Get Event Requirements | B |
| POST | `/advancements/v2/events/{eventId}/requirements` | JWT | Add Event Requirements | B |
| PUT | `/advancements/v2/events/{eventId}/rsvp` | JWT | Post Public Event RSVP | B |
| POST | `/advancements/v2/events/{eventId}/rsvp/send` | JWT | Send Public Event RSVP | B |
| DELETE | `/advancements/v2/events/{eventId}/units` | JWT | Delete Event Unit | B |
| POST | `/advancements/v2/events/comments` | JWT | Get Event Comments | B |
| DELETE | `/advancements/v2/events/comments/{commentId}` | JWT | Delete Event Comment | B |
| POST | `/advancements/v2/events/comments/add` | JWT | Post Event Comment | B |
| DELETE | `/advancements/v2/events/recurringEvents/{recurringEventId}` | JWT | Delete Recurrent Event | B |
| PUT | `/advancements/v2/events/recurringEvents/{recurringEventId}` | JWT | Update Recurrent Event | B |
| POST | `/advancements/v2/events/recurringEvents/add` | JWT | Create Recurrent Event | B |
| GET | `/advancements/v2/users/{userId}/calendars` | JWT | Get Calendar Records | BD |
| POST | `/advancements/v2/users/{userId}/calendars` | JWT | Create Calendar Record | B |
| PUT | `/advancements/v2/users/{userId}/calendars/{userCalendarId}` | JWT | Update Calendar Record | B |
| DELETE | `/advancements/v2/users/{userId}/comments/{commentId}` | JWT | Delete Adv Comment | B |
| PUT | `/advancements/v2/users/{userId}/comments/{commentId}` | JWT | Edit Adv Comment | B |
| DELETE | `/advancements/v2/users/{userId}/comments/{commentId}/photos/{photoId}` | JWT | Delete Adv Comment Photo | B |
| POST | `/advancements/v2/users/{userId}/comments/add` | JWT | Add Adv Comments | B |
| POST | `/advancements/v2/users/{userId}/comments/addFile` | JWT | Add File Adv Comments | B |
| POST | `/advancements/v2/users/{userId}/events/addFile` | JWT | Post Event Comment With Files | B |
| POST | `/advancements/v2/users/{userId}/events/bulkDelete` | JWT | Remove a user from many calendar events. | B |
| POST | `/advancements/v2/users/{youthUserId}/comments` | JWT | Read advancement comments for a youth (read sent as POST). | B |
| POST | `/events/communications` | JWT | Post Events Communications | B |
| DELETE | `/events/communications/{eventGuid}` | JWT | Delete Events Communications | B |
| GET | `/events/communications/{eventGuid}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/events/communications/{eventGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/events/communications/organizations` | JWT | Get Events Communications Organizations | BD |
| POST | `/organizations/v2/communityOrganizations/{organizationGuid}/email` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/organizations/v2/communityOrganizations/{organizationGuid}/email/{emailId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/organizations/v2/communityOrganizations/{organizationGuid}/email/{emailId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |

## Payments, purchase orders and orders

Details: [payments.md](payments.md)

| Method | Path | Auth | Summary | Src | Host |
|---|---|---|---|---|---|
| GET | `/advancements/{userId}/paymentLogs` | JWT | Get User Payment Logs | B | api.scouting.org |
| ? | `/advancements/{userId}/paymentLogs/{logId}` | JWT | Listed by scouting-commons (from route probing). | C | api.scouting.org |
| GET | `/advancements/v2/{organizationGuid}/purchaseOrders` | JWT | Get All Purchase Orders | B | api.scouting.org |
| POST | `/advancements/v2/{organizationGuid}/purchaseOrders` | JWT | Create Purchase Order | B | api.scouting.org |
| GET | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}` | JWT | Get Purchase Order Details | B | api.scouting.org |
| PUT | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}` | JWT | Update Purchase Order | B | api.scouting.org |
| POST | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}/items` | JWT | Update Item Purchase Order | B | api.scouting.org |
| POST | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}/items/delete` | JWT | Delete From Purchase Order | B | api.scouting.org |
| GET | `/advancements/v2/organization/{organizationGuid}/balanceDetails` | JWT | Payment-log balances per member. | B | api.scouting.org |
| GET | `/advancements/v2/organization/{organizationGuid}/paymentLogs` | JWT | Get Unit Payment Logs | B | api.scouting.org |
| DELETE | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}` | JWT | Delete Payment Log | B | api.scouting.org |
| PUT | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}` | JWT | Put Payment Log | B | api.scouting.org |
| POST | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}/processPayment` | JWT | Pay a payment-log entry online. | B | api.scouting.org |
| GET | `/advancements/v2/organization/{organizationGuid}/paymentLogSummary` | JWT | Unit payment-log summary. | B | api.scouting.org |
| POST | `/advancements/v2/users/paymentLogs` | JWT | Post Payment Log | B | api.scouting.org |
| POST | `/advancements/v2/users/paymentLogs/comments` | JWT | Get Payment Log Comments | B | api.scouting.org |
| POST | `/advancements/v2/users/paymentLogs/comments/add` | JWT | Add Payment Log Comments | B | api.scouting.org |
| POST | `/api/payment/checkoutCreate?paidby` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | payments.scouting.org |
| POST | `/api/payment/getMerchantByCouncilNum` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function getMerchantByCouncil. | C | payments.scouting.org |
| POST | `/api/payment/initTransaction` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C | payments.scouting.org |
| POST | `/api/payment/instalPay` | JWT | Listed by scouting-commons (from my.scouting bundle); app function createInstallmentsPlan. | C | payments.scouting.org |
| POST | `/api/payment/validateTransaction` | JWT | Listed by scouting-commons (from advancements/directory bundle). | C | payments.scouting.org |
| POST | `/api/stripe/checkoutCreate` | JWT | Create a Stripe checkout session. | B | payments.scouting.org |
| POST | `/api/stripe/createCheckoutIntent` | JWT | Create a Stripe checkout intent. | B | payments.scouting.org |
| POST | `/api/stripe/createKlarnaPaymentIntent` | JWT | Listed by scouting-commons (from my.scouting bundle); app function createCheckoutKlarnaPaymentIntent. | C | payments.scouting.org |
| GET | `/api/stripe/merchantStatus` | JWT | Unit's Stripe merchant status. | B | payments.scouting.org |
| GET | `/organizations/v2/{organizationGuid}/orders` | JWT | Get Unit Orders | BDF | api.scouting.org |
| GET | `/organizations/v2/payment/{organizationGuid}/stripe/onboardURL` | JWT | Get Organization Onboard Url | B | api.scouting.org |
| GET | `/organizations/v2/payment/{organizationGuid}/stripe/profile` | JWT | Get Organization Payment Profile | B | api.scouting.org |
| POST | `/organizations/v2/payment/{organizationGuid}/stripe/profile` | JWT | Post Organization Payment Profile | B | api.scouting.org |
| PUT | `/organizations/v2/payment/{organizationGuid}/stripe/profile` | JWT | Put Organization Payment Profile | B | api.scouting.org |
| DELETE | `/organizations/v2/payment/{organizationGuid}/stripe/token` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/organizations/v2/payment/{organizationGuid}/stripe/token` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C | api.scouting.org |
| POST | `/organizations/v2/payment/{organizationGuid}/stripe/token` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/organizations/v2/payment/{organizationGuid}/token` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C | api.scouting.org |
| POST | `/organizations/v2/payment/{organizationGuid}/token` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/organizations/v2/units/{organizationGuid}/paymentLogCategories` | JWT | Get Payment Log Categories | B | api.scouting.org |
| GET | `/persons/v2/{memberId}/orders` | JWT? | Listed by scouting-commons (from route probing), read-only. | C | api.scouting.org |
| DELETE | `/persons/v2/payment/{id}/stripe/token` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/persons/v2/payment/{id}/stripe/token` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C | api.scouting.org |
| POST | `/persons/v2/payment/{id}/stripe/token` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| POST | `/rest/V1/guest-carts` | JWT | Listed by scouting-commons (from advancements/directory bundle); app function createGuestCart$. | C | scoutbook.scoutshop.org |
| POST | `/rest/V1/guest-carts/{cartToken}/multiItems` | JWT | Listed by scouting-commons (from advancements/directory bundle); app function updateGuestCart$. | C | scoutbook.scoutshop.org |

## Commissioners

Details: [other-areas.md](other-areas.md)

| Method | Path | Auth | Summary | Src |
|---|---|---|---|---|
| GET | `/commissioners/v2/{contactGuid}/unitContactDetails` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| DELETE | `/commissioners/v2/{id}/commissioner/assignedUnits` | JWT | Listed by scouting-commons (from my.scouting bundle); app function unassignUnitsFromCommissioner. | C |
| GET | `/commissioners/v2/{id}/commissioner/assignedUnits` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchCommissionerAssignedUnits. | C |
| POST | `/commissioners/v2/{id}/commissioner/assignedUnits` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/commissioners/v2/{id}/contactHistory` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/commissioners/v2/{id}/units/contacts` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/childUnits` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/connections` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitConnectionsList. | C |
| POST | `/commissioners/v2/organizations/{organizationGuid}/connections` | JWT | Listed by scouting-commons (from my.scouting bundle); app function addUnitConnection. | C |
| DELETE | `/commissioners/v2/organizations/{organizationGuid}/connections/{connectionGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deleteUnitConnection. | C |
| PUT | `/commissioners/v2/organizations/{organizationGuid}/connections/{connectionGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function editUnitConnection. | C |
| DELETE | `/commissioners/v2/organizations/{organizationGuid}/connections/{connectionGuid}/comments/{commentId}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deleteUnitConnectionCategoryComment. | C |
| DELETE | `/commissioners/v2/organizations/{organizationGuid}/connections/{connectionGuid}/goals/{goalId}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deleteUnitConnectionCategoryGoal. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/connectionsSummary` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgConnectionsSummary. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/dashboard` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgCommissionerDashboard. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/members/commissioners` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgCommissioners. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/nextRoundtable` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgNextRoundtable. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/roundtable` | JWT | Roundtable records. | DC |
| POST | `/commissioners/v2/organizations/{organizationGuid}/roundtable` | JWT | Listed by scouting-commons (from my.scouting bundle); app function addOrgRoundtable. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/units/allUnits` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchAllOrganizationUnits. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/units/assignedCommissioners` | JWT | Commissioners assigned to units. | DC |
| GET | `/commissioners/v2/organizations/{organizationGuid}/units/unassignedUnits` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/commissioners/v2/organizations/{organizationGuid}/unitsHealth/details` | JWT | Unit health details. | DC |
| GET | `/commissioners/v2/organizations/{organizationGuid}/unitsHealth/manualEntry` | JWT | Get Units Health Manual Entry | BD |
| POST | `/commissioners/v2/organizations/{organizationGuid}/unitsHealth/manualEntry` | JWT | Add Units Health Manual Entry | B |
| PUT | `/commissioners/v2/organizations/{organizationGuid}/unitsHealth/manualEntry/{unitHealthIndicatorManualEntryGuid}` | JWT | Update Units Health Manual Entry | B |
| GET | `/commissioners/v2/organizations/{organizationGuid}/unitsHealth/totals` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchOrgUnitsHealthTotals. | C |
| GET | `/commissioners/v2/organizations/connections/{connectionGuid}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUnitConnectionDetails. | C |
| DELETE | `/commissioners/v2/organizations/roundtable/{roundtableGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function deleteRoundtable. | C |
| GET | `/commissioners/v2/organizations/roundtable/{roundtableGuid}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchRoundtable, fetchRoundtableDetails. | C |
| PUT | `/commissioners/v2/organizations/roundtable/{roundtableGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle); app function editOrgRoundtable, editRoundtable. | C |
| POST | `/commissioners/v2/sendScheduledAssessment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/commissioners/v2/units/contacts` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/commissioners/v2/units/contacts/{contactGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| PUT | `/commissioners/v2/units/contacts/{contactGuid}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/commissioners/v2/units/contacts/{contactGuid}/detailedAssessment` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/commissioners/v2/units/contacts/{contactGuid}/detailedAssessment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/commissioners/v2/units/contacts/{contactGuid}/simpleAssessment` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchSimpleAssessment. | C |
| PUT | `/commissioners/v2/units/contacts/{contactGuid}/simpleAssessment` | JWT | Listed by scouting-commons (from my.scouting bundle); app function editSimpleAssessment. | C |
| POST | `/commissioners/v2/units/contacts/detailedAssessment` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/commissioners/v2/units/contacts/detailedAssessment/questionAnswerOptions/{questionId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| GET | `/commissioners/v2/units/contacts/detailedAssessment/questions` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| POST | `/commissioners/v2/units/contacts/detailedAssessment/unitServicePlan` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| DELETE | `/commissioners/v2/units/contacts/detailedAssessment/unitServicePlan/{unitServicePlanId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| GET | `/commissioners/v2/units/contacts/detailedAssessment/unitServicePlan/{unitServicePlanId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C |
| PUT | `/commissioners/v2/units/contacts/detailedAssessment/unitServicePlan/{unitServicePlanId}` | JWT | Listed by scouting-commons (from my.scouting bundle). | C |
| POST | `/commissioners/v2/units/contacts/simpleAssessment` | JWT | Listed by scouting-commons (from my.scouting bundle); app function addSimpleAssessment. | C |

## Other hosts

Details: [other-areas.md](other-areas.md)

| Method | Path | Auth | Summary | Src | Host |
|---|---|---|---|---|---|
| POST | `{requirement link URL on rank.asp} (Action=SubmitDateCompleted)` | cookie | Legacy Scoutbook page (site retired; no longer works). Form `{Action: SubmitDateCompleted, DateCompleted, LeaderApproved: 1}`. Marks a rank requirement complete and leader-approved. | G | scoutbook.scouting.org |
| POST | `/_security/Security/LoginSessionToken?RequestId={guid}` | cookie | Header `BSA-path`. Body `{SessionToken}`. Response `items[0].SessionId`. | G | my.scouting.org |
| GET | `/_security/SecurityV2/BackPack/Get/ID/{personGuid}` | cookie | Headers `BSA-path` and `BSA-session`. Response `items[0].Id` (org). | G | my.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBReportBuilderOutput&ScriptCode=PrintCSV&ReportID={reportId}` | cookie | Report Builder CSV. Only the `SessionToken` cookie is needed. | G | reportspd.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?Method=ExecuteContainerAPI&Container=SBAdvancementStoryReport&API=PrintEditablePDF` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | reportspd.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?Method=ExecuteContainerAPI&ScriptSetCode=SBLServiceAndEagleActivityReport&ScriptCode=ReportPresentation` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | reportspd.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?method=executescriptset&scriptcode=ReportPresentation&ApplicationType=SBL&scriptsetcode={reportCode}` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | reportspd.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLUnitRosterLiteReport&ScriptCode=PrintJSON` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function getUnitRosterLiteReport. | C | reportspd.scouting.org |
| GET | `/advancements/webscript/output/sbreports.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBRSVPReport&ScriptCode=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | reportspd.scouting.org |
| POST | `/advancements/webscript/output/sbreports.aspx?Application=MYST&Method=ExecuteScriptSet&ScriptCode=SaveScoutSelection` | cookie | Listed by scouting-commons (from advancements/directory bundle). | C | reportspd.scouting.org |
| GET | `/councils` | JWT? | Listed by scouting-commons (from route probing), read-only. | C | scoutconnect-api.scouting.org |
| POST | `/leads` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/leads/{leadId}` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C | api.scouting.org |
| GET | `/leads/{leadId}/notes` | JWT? | Listed by scouting-commons (from my.scouting bundle), read-only. | C | api.scouting.org |
| POST | `/leads/{leadId}/notes` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| POST | `/leads/{leadId}/status` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| POST | `/leads/{leadId}/youths` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| POST | `/leads/sendInvitation` | JWT | Listed by scouting-commons (from my.scouting bundle). | C | api.scouting.org |
| GET | `/legacy/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=TrainingCertificateMultiPerson&ScriptCode=TrainingCertificatePDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/mobile/dashboard/admin/adultconnections.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/advancement/rank.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/counselorlist.asp?UnitID` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/counselorresults.asp?UnitID&MeritBadgeID&formfname&formlname&zip&formCouncilID&formDistrictID&Proximity&Availability&Page` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/denpatrol.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/editprofile.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/position.asp?ScoutUserID` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/positions.asp?ScoutUserID` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/unit.asp?UnitID` | cookie | Legacy Scoutbook page (site retired; no longer works). With `Action=Export*`, returns a CSV. | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/admin/unit.asp?UnitID={unitId}&Action={ExportScouts|ExportAdvancement|ExportAdults|ExportLogs|ExportPaymentLogs}` | cookie | Legacy Scoutbook page (site retired; no longer works). With `Action=Export*`, returns a CSV. | G | www.scoutbook.com |
| ? | `/mobile/dashboard/calendar/editevent.asp?EventID={id}&Action=DeleteEvent` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| POST | `/mobile/dashboard/calendar/editevent.asp?EventID={id}` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| POST | `/mobile/dashboard/calendar/editevent.asp?EventID={id}&Action=SaveReminders` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| POST | `/mobile/dashboard/calendar/editevent.asp?EventID={id}&Action=UpdateAdvancementLI` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/calendar/event.asp?EventID={id}` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| GET | `/mobile/dashboard/messages/default.asp?UnitID` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | www.scoutbook.com |
| GET | `/mobile/dashboard/reports/roster.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| POST | `/mobile/dashboard/reports/roster.asp?Action=Print&DenID=&PatrolID=&UnitID=` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | www.scoutbook.com |
| GET | `/mobile/includes/ajax.asp?Action=GetBSAUnitDescription&CouncilID=` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | scoutbook.scouting.org |
| POST | `/mobile/includes/ajax.asp?Action=PostComment&HistoryID=` | cookie | Legacy Scoutbook page (site retired; no longer works). Form `{CommentType: RankRequirement, TypeID, TypeID2, Title, ScoutUserID, Body}`. | G | scoutbook.scouting.org |
| GET | `/mobile/login.asp` | cookie | Legacy Scoutbook page (site retired; no longer works). | G | www.scoutbook.com |
| POST | `/mobile/login.asp?Source=&Redir=` | cookie | Legacy Scoutbook page (site retired; no longer works). Form `{CSRF, Email, Password, RememberEmail}`. | G | www.scoutbook.com |
| GET | `/mystrpt/webreport/output/?method=loadreportpage&reportcode={TrainedLeadersStatus2|YPTStatusReport}&OrganizationGUID&SessionGUID&ToolName&IsStaff` | cookie | Returns the HTML report page that holds a `ContextToken`. | G | my.scouting.org |
| GET | `/mystrpt/webreport/output/proxy.aspx?Method=CreateReportFileOutputFromContext&ContextToken&ExportFileName&OutputFormat&ColumnList` | cookie | Turns a `ContextToken` into a CSV download. | GC | my.scouting.org |
| GET | `/mystrpt/WebReport/Output/proxy.aspx?Method=LoadReportPage&ReportCode={reportCode}` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/mystrpt/WebReport/Output/proxy.aspx?Method=RefreshReport` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| POST | `/mystrpt/WebReport/Output/proxy.aspx?Method=CreateReportInstance&ReportCode=NESAAlumniSearch&ResponseType=@json` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| POST | `/mystrpt/WebReport/Output/proxy.aspx?Method=ExecuteScript&ReportCode={reportCode}&ScriptCode=SavePersonSelection` | cookie | Listed by scouting-commons (from my.scouting bundle). | C | my.scouting.org |
| POST | `/mystrpt/WebReport/Output/proxy.aspx?Method=LoadReportPage&ReportCode=LeaderTrainingReport` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| POST | `/mystrpt/webscript/output11/proxy.aspx?Method=ExecuteContainerAPI&Container=NESAAlumniReport&API=CreateReportInstance` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| POST | `/mystrpt/webscript/output11/proxy.aspx?Method=ExecuteContainerAPI&Container=NESAAlumniReport&API=GenerateReport` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/organizations/{organizationId}` | JWT? | Listed by scouting-commons (from route probing), read-only. | C | scoutconnect-api.scouting.org |
| GET | `/organizations/legacy-unit/{legacyUnitId}` | JWT? | Listed by scouting-commons (from route probing), read-only. | C | scoutconnect-api.scouting.org |
| POST | `/organizations/search` | JWT? | Listed by scouting-commons (from route probing). | C | scoutconnect-api.scouting.org |
| GET | `/prod/councildistrictzips?councilGuid&districtGuid` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function getZips. | C | 3sst4ddzq4.execute-api.us-east-1.amazonaws.com |
| PUT | `/prod/councildistrictzips` | JWT | Listed by scouting-commons (from my.scouting bundle); app function updateZips. | C | 3sst4ddzq4.execute-api.us-east-1.amazonaws.com |
| POST | `/prod/new-unit-growth-tracking` | JWT | Listed by scouting-commons (from my.scouting bundle); app function updateNewUnitGrowthTracking. | C | 36id0ffy8a.execute-api.us-east-1.amazonaws.com |
| GET | `/prod/org-goals` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function getOrgGoals, getMembershipForecast. | C | 3sst4ddzq4.execute-api.us-east-1.amazonaws.com |
| PUT | `/prod/org-goals` | JWT | Listed by scouting-commons (from my.scouting bundle); app function updateOrgGoals. | C | 3sst4ddzq4.execute-api.us-east-1.amazonaws.com |
| GET | `/prod/prospects` | JWT | Listed by scouting-commons (from my.scouting bundle), read-only; app function getProspects. | C | 36id0ffy8a.execute-api.us-east-1.amazonaws.com |
| POST | `/prod/prospects` | JWT | Listed by scouting-commons (from my.scouting bundle); app function updateProspects. | C | 36id0ffy8a.execute-api.us-east-1.amazonaws.com |
| POST | `/prod/units-started` | JWT | Listed by scouting-commons (from my.scouting bundle); app function updateUnitsStarted. | C | 36id0ffy8a.execute-api.us-east-1.amazonaws.com |
| GET | `/registrations/v2/precisely/token` | JWT? | Short-lived token for the Precisely address-autocomplete service. | B | api.scouting.org |
| POST | `/v1/autocomplete` | Precisely token | Precisely address autocomplete (third-party host). | B | api.cloud.precisely.com |
| POST | `/v2/express-autocomplete` | Precisely token | Precisely express address autocomplete (third-party host). | B | api.cloud.precisely.com |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=CommissionerTools3PDFForms&API=ConnectionForm` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=LMSAgent&API=DeeplLink&Program={program}` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=NESAAlumniReport&API=GetColumnNames` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=NESAAlumniReport&API=GetCommunityOrgTypes` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=OLRInvoiceAndConfirmation&API=DownloadPDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=OLRMemberIDCard&API=GenerateContent` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=OLRMultiplePaymentApplications&API=ProcessDownloadPDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=OLRRecharterPapers&API=PrintPaperApproval` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=OLRRecharterTotals&API=PrintPaperWork` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SB_PO_API&API=Get_Pocket_Rank_Cert_PDF` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function downloadPocketCertificatePDF$. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBL_MB_Scout_Matrix&API=GeneratePDF` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function generateClassWorksheet. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBLReportMenu&API=GetReportListByOrg` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function GetReportListByOrg. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBLReportMenu&API=GetReportListByPG` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function GetReportListByPG. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBLReportMenu&API=GetReportListByUser` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function GetReportListByUser. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBLSharedReportsManagerAPI&API=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function GetReportPresentation. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBReportBuilderDesigner&API=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBRosterBuilderDesigner&API=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteContainerAPI&Container=SBRosterReportsManagerAPI&API=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only; app function GetRosterReportPresentation. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=CTUnitAssessmentForm&ScriptCode=FormPresentation` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=GLReportingVIM&ScriptCode=GetReport1334` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=MYSTAccount&ScriptCode=GetSecurityQuestionList` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only; app function getSecurityQuestionList. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=MYSTAccountServices&ScriptCode=GetAccountInfo` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUserAccountInfo. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=MYSTAccountServices&ScriptCode=GetSecurityQuestionList` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only; app function retrieveSecurityQuestionList. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=MYSTAccountServices&ScriptCode=RetrieveSecurityQuestions` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only; app function fetchUserSecurityQuestions. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=NESAAPI&ScriptCode=DeleteAlumniReportPreference` | cookie | Listed by scouting-commons (from advancements/directory bundle). | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=NESAAPI&ScriptCode=GetAlumniReportPreferenceList` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=NESAAPI&ScriptCode=GetColumnDictionary` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=NESAAPI&ScriptCode=GetPreferenceData` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=OLRApplicationForm&ScriptCode=DownloadPDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=OLRInvoiceAndConfirmation&ScriptCode=DownloadPDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=OLRRecharterCertificate&ScriptCode=ProcessPrintEditablePDF` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBEagleScoutRankApplication&ScriptCode=ProcessPrintEditablePDF` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLActivitiesSummaryReport&ScriptCode=ReportPresentation` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLAdvancementReport&ScriptCode=ReportPresentation` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLite&ScriptCode=GetPOListByDate` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLUnitAdvancementSummary&ScriptCode=ReportPresentation` | cookie | Listed by scouting-commons (from my.scouting bundle), read-only. | C | my.scouting.org |
| GET | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=TrainingCertificate&ScriptCode=TrainingCertificatePDF` | cookie | Listed by scouting-commons (from advancements/directory bundle), read-only. | C | my.scouting.org |
| POST | `/vim2/WebScript/Output/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLUnitRosterReport&ScriptCode=ReportPresentation&OrganizationGUID&ProgramID` | cookie | Legacy report engine: unit roster report (cookie session, not JWT). | BC | my.scouting.org |
| GET | `/zip-codes/{zipCode}/coordinates` | JWT? | Listed by scouting-commons (from route probing), read-only. | C | scoutconnect-api.scouting.org |

