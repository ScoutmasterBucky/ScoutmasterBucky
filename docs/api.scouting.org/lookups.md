# Lookups (reference lists)

Lookups under `https://api.scouting.org/lookups/` are **public**: no token, no special headers. All of the lists below were fetched without credentials on 2026-12-08 ✔ (one exception, `unitedWayOrg`, is noted below). Row counts are from that date.

Use them to turn IDs into names, to fill drop-downs, and to check values before a write.

## Behavior

- **Routing happens before auth under `/lookups`.** An unknown lookup path returns `M404` with the path in `errorDesc`. Elsewhere (`/advancements`, `/organizations`, …) an unknown path returns 401 when there is no token.
- **Required parameters are enforced by the gateway.** `GET /lookups/person/schools` with no `name` returns `M400` "Required query parameter name not specified".
- **Types are inconsistent.** Some lists use real numbers and booleans. Others send everything as strings: `"id": "1"`, `"isKey3": "True"`, `""` for no value. See [conventions.md](conventions.md#types-and-empty-values). Normalize before comparing IDs.
- **Response shape:** every lookup that answered returns a bare JSON array.
- **Caching:** these lists change rarely. A tool can cache them for a day or more.

## The lists

### Advancement

| Path | Rows | Fields | Notes |
|---|---|---|---|
| `/lookups/advancements/ranks` | 23 | `id, name, level, programId, programName, unitType` | All strings. IDs 1–7 Scouts BSA, 8–14 Cub Scouts, 15–18 Sea Scouts, 19–22 Venturing, 23 "Venturing Quest" (no program). |
| `/lookups/advancements/meritBadgeCategories` | 14 | `id, name` | Agribusiness, Arts and Crafts, … Transportation. |
| `/lookups/advancements/akelaMeritBadges` | 230 | `id, short, long, effectiveDt, expiryDt, akImage, scoutbookId, sbImage` | Maps the registration system's merit badge IDs (`id`) to Scoutbook IDs (`scoutbookId`). See [advancement-catalog.md](advancement-catalog.md). |
| `/lookups/advancements/youthLeadershipPositions` | 82 | `id, name, minAge, maxAge, positionCode, is…Position flags, akelaPositionId, isKey3, unitTypes[]` | Position IDs for youth leadership records: 3 Senior Patrol Leader, 5 Patrol Leader, 10 Den Chief, 104 Denner, … |
| `/lookups/advancements/positions` | 295 | `id, name, minAge, maxAge, isAdultPosition, isLeadershipPosition, positionCode, is…Position flags, isRetired, akelaSkPositionCd, akelaPositionId, isKey3, unitTypes[]` | All youth and adult positions. Strings for numbers and booleans. Also has the den and patrol membership positions (for example 100 Wolf Member, 111 Scouts BSA, 222 Youth Member). |
| `/lookups/advancements/swimmingClassification` | 3 | `id, name, short, effectiveDt, expiryDt` | 1899 Nonswimmer, 1900 Beginner, 1901 Swimmer. |

### Calendar and activities

| Path | Rows | Fields | Notes |
|---|---|---|---|
| `/lookups/advancements/calendarEventTypes` | 26 | `id, name, shortCode`, one boolean per unit type (`pack, den, troop, patrol, crew, ship, post, club, lab`), `effectiveDt, expiryDt` | Campout (COT), Court of Honor (COH), Den Meeting (DNM), … |
| `/lookups/advancements/activityTypes` | 5 | `id, description` | 1 ServiceProjects, 2 Camping, 3 Hikes, 4 Long Cruise, 5 Eagle Service Project. |
| `/lookups/advancements/activityCategories` | 51 | `id, name, description, actTypeId, effectiveDt, expiryDt` | Subcategories of the activity types. |
| `/lookups/advancements/activityCollaborativeOrganizations` | 48 | `id, name, isBSA` | Partner organizations for service projects. |
| `/lookups/advancements/unitTimezone` | 108 | `timezoneCode` | IANA names, used by the unit time zone setting. |

### People

| Path | Rows | Fields | Notes |
|---|---|---|---|
| `/lookups/person/positions` | 764 | `id, name, short, code, typeCode, key3, plus3, organizationTypeId, organizationType`, one boolean per unit type (`packPosition`, `troopPosition`, …), `paidRegistrationRequired, isAdult, cbcRequired, extendedAccessEligible, directContact, effectiveDate, expiryDate, functionalPositionFlag` | The registration system's position list, with codes such as `001 F`. |
| `/lookups/person/relationshipTypes` | 57 | `id, name, gender` | Parent, guardian and other family relationships. |
| `/lookups/person/grades` | 15 | `id, gradeName, displayOrder` | |
| `/lookups/person/schools?name=` | varies | `id, name, typeId, address, city, stateCode, zip, phone, district` | `name` is required. `name=lincoln` returned 631 rows. Used by the school Quick Entry page. |
| `/lookups/person/genders` | 2 | `id, name, short` | |
| `/lookups/person/ethnicities` | 9 | `id, name, short` | |
| `/lookups/person/nameSuffixes` | 14 | `id, name, short` | |
| `/lookups/person/titlePrefixes` | 5 | `id, name, short` | |

### Organizations, registration and training

| Path | Rows | Fields | Notes |
|---|---|---|---|
| `/lookups/organizations/unitTypes` | 10 | `id, name, short` | 1 Pack, 2 Troop, 3 Team, 4 Crew, 5 Ship, 6 Post, 7 Group, 8 Non Unit, 9 Club, 10 Lab. These are the `unitTypeId` values. |
| `/lookups/organizations/units/specialInterestTypes` | 296 | `id, name, code, isComingSoonUnit` | |
| `/lookups/registrations/applicationStatus` | 11 | `id, applicationStatusCode, systemStatus, applicantStatus, applicationStatusDescription, dashboardStatus, waitingOnApplicant, effectiveDt, expiryDt, applicationNoteText` | Online application states. |
| `/lookups/registrations/renewalOptoutReasons` | 6 | `id, name, description`, dates and audit fields | |
| `/lookups/trainings/courses` | 243 | `programId, programName, courseId, courseName, courseTypeId, courseType, courseDescription, numMonths, isYrEndExpire, numSeasons, courseUri`, dates and audit fields | |

### Address and contact

| Path | Rows | Fields |
|---|---|---|
| `/lookups/address/countries` | 247 | `id, name, short` |
| `/lookups/address/states` | 63 | `id, name, short` |
| `/lookups/communications/communicationTypes` | 19 | `id, classificationId, name, short, doNotDisplay` (email, phone and URL types) |
| `/lookups/communications/mobilePhoneCarrier` | 21 | `id, name, short, effectiveDt, expiryDt` |
| `/lookups/communications/phoneCountryCodes` | 231 | `id, name, short` |

### More lists from the registration and alumni apps

These paths come from the scouting-commons endpoint list (taken from the my.scouting.org and alumni app bundles). The 2026-12-08 probe found 50 of them public ✔. Audit fields (`createdBy`, `lastModifiedBy` and their dates) are left out of the field lists.

| Path | Rows | Fields | Notes |
|---|---|---|---|
| `/lookups/advancements/unitTypes` | 8 | `id, name, short, minAge, maxAge, subUnitType, unitCode` | Like `organizations/unitTypes`, plus the sub-unit name (Den, Patrol) and a one-letter unit code. |
| `/lookups/organizations/positions` | 516 | `positionId, positionShort, positionLong, isPaidRegistration, relationshipType, skPositionTypeCd, isKey3, isPlus3, skPositionCd, functionalPosition`, … | Registration-system positions. |
| `/lookups/organizations/types` | 8 | `id, name` | National, Region, Area, Council, CouncilEntity, Group, Unit, CouncilServiceTerritory. |
| `/lookups/organizations/units/programs` | 8 | `id, name` | Programs. |
| `/lookups/organizations/unitTypeProgram` | 14 | `unitTypeId, unitType, program, programId, businessLine` | Which program each unit type belongs to. |
| `/lookups/organizations/unitAffiliations` | 49 | `affiliateOrganizationId, organizationGuid, affiliateName, effectiveDt, expiryDt` | |
| `/lookups/organizations/communityOrganizations/categories` | 16 | `id, name, short` | Chartered organization categories. |
| `/lookups/organizations/communityOrganizations/types` | 181 | `id, name, short` | Chartered organization types. |
| `/lookups/organizations/expiryDates?orgType=` | | | Needs `orgType`; without it, `M400` "Required query parameter orgType not specified". |
| `/lookups/registrations/applicationTypes` | 12 | `id, applicationName, applicationDescription, effectiveDate, expiryDate` | Traditional Youth, Traditional Adult, … |
| `/lookups/registrations/statuses` | 7 | `id, name, short` | Application statuses. |
| `/lookups/registrations/applicantQuestions` | 6 | `id, questionText, noteTitle, displayOrder, isRequired`, dates | Questions on the adult application. |
| `/lookups/registrations/reassignReasons` | 9 | `id, reassignReasonName, positionNumber, isLead, isApplication`, dates | |
| `/lookups/registrations/paymentTypes` | 4 | `id, name, short` | |
| `/lookups/registrations/bsaOrderType` | 5 | `bsaOrderTypeId, bsaOrderTypeName, bsaOrderTypeDescription`, dates | |
| `/lookups/registrations/orderSource` | 2 | `orderSourceId, orderSourceName, orderSourceDescription`, dates | |
| `/lookups/registrations/cbcVendors` | 12 | `id, name, description, isPreferredFlag`, dates | Background check vendors. |
| `/lookups/registrations/promoAmountTypes`, `promoProductPrograms`, `promoProductTypes` | 2, 4, 8 | `id, name, description`, … | Promo code settings. |
| `/lookups/productPricing` | 591 | `id, feeStructureCode, productPricingTermSku, productPricingLong, organizationGuid, productPricingTermGuid, productPricingTerm, termFee` | Registration fees and terms. |
| `/lookups/trainings/allTrainingCourses` | 607 | `courseId, courseName, courseTypeId, courseType, courseDescription, numMonths, numSeasons, isYearEndExpire, courseUrl, effectiveDt`, … | Every training course, including retired ones. |
| `/lookups/person/reciprocalRelationships` | 75 | `id, relationship, relationshipTypeId, gender, reciprocalRelationship, reciprocalRelationshipTypeId, reciprocalGender` | The other side of each family relationship (for example parent ↔ child). |
| `/lookups/person/persongrades` | 15 | `id, name, short, gradeName, displayOrder` | |
| `/lookups/person/councilRequirements` | 232 | `id, councilId, name, description`, dates | Council-specific requirements for adults. |
| `/lookups/person/concentrations`, `handicaps`, `maritalStatuses`, `religions`, `specialNeeds`, `titleSuffixes` | 10, 9, 8, 32, 6, 8 | `id, name` (some also `short`) | Profile choices. |
| `/lookups/person/employers`, `industries`, `occupations`, `occupationTypes` | 1613, 450, 463, 24 | `id, name` (occupations also `typeId`) | Profile choices. |
| `/lookups/address/addressTypes` | 7 | `id, name, short` | |
| `/lookups/communications/classifications` | 4 | `id, name` | Groups for `communicationTypes`. |
| `/lookups/communications/socialMedia` | 5 | `id, short, name` | |
| `/lookups/commissioners/visitTypes` | 8 | `visitTypeId, visitTypeName, visitTypeCode` | |
| `/lookups/leads/heardAbouts`, `leadSources`, `leadStatuses` | 12, 5, 7 | ids, names, descriptions, dates | Recruiting leads. |
| `/lookups/alumni/affinityGroups`, `alumniMembershipLevels`, `councilAffiliations`, `localAwards`, `nesaMembershipLevels`, `scoutingAssociations`, `subscriptionTopics` | 34, 4, 224, 60, 2, 11, 50 | ids and names; `councilAffiliations` has each council's GUID, number, name and address | Alumni and NESA. |
| `/lookups/userAccounts/securityQuestions` | 4 | `id, typeId, sequence, short, text` | Account recovery questions. |

Three listed paths did not answer with data:

- `/lookups/organizations/programs` returns `M501` "Not implemented".
- `/lookups/organizations/unitedWayOrg` returns `C401` "Missing authentication": unlike the other lookups, this one needs a token.
- `/lookups/accountCreation/securityQuestions` returns `M404`; the working path is `/lookups/userAccounts/securityQuestions`.

## Which lookups matter for the planned tools

- **Merit badge class sign-off:** none are strictly needed. The badge and requirement IDs come from the catalog endpoints on [advancement-catalog.md](advancement-catalog.md).
- **Roster setup:**
  - `unitTypes` and `ranks` decode roster fields.
  - `youthLeadershipPositions` supplies the position IDs for bulk leadership entry.
  - `positions` explains the membership position IDs used when adding youth to dens and patrols (see [organizations-and-rosters.md](organizations-and-rosters.md#add-youth-post-subunittypesubunitidyouths-bulk)).
- **Activity logging:** `activityTypes`, `activityCategories` and `activityCollaborativeOrganizations`.

Full response shapes for the public endpoints are on [public-response-shapes.md](public-response-shapes.md).
