# Registration, renewal, recharter and transfers

Membership is created here. These calls live under `https://api.scouting.org/registrations` and are used by the my.scouting.org web app: Application Manager, Organization Manager, Registrar Tools and a member's own "My Applications" and renewal pages. Scoutbook Plus (advancements.scouting.org) does not call any of them to add members.

Everything on this page comes from the my.scouting.org app's code (build `2f0cc5e44778a1fad4de`) 📦. No request was sent, not even a read, and response shapes are known only from the fields the pages display. Every call needs a token 🔒. The full list is under "Registration, renewal and transfers" in [endpoint-index.md](endpoint-index.md#registration-renewal-and-transfers).

## Short version for tool builders

- **Units can:** accept or decline online applications, transfer members in, move members between units, and pay a unit renewal. Each needs a specific role (see [Who can do what](#who-can-do-what)).
- **Only councils can:** register people from a CSV file ("Additional Registration"), build recharter and new-unit batches, merge duplicate people and set up coming-soon units.
- **Almost every write moves money or changes the council's official records.** Payments, fees, Youth Protection rules and background checks are enforced here. A mistake can't be undone from Scoutbook Plus.
- **Recommendation:** a Scoutmaster Bucky tool should at most read (for example, who is up for renewal) and send the leader to the right my.scouting.org page. It should not submit applications, payments or batches. Scouting America's approval would be the minimum before automating any of it.
- **Nothing here is a shortcut around registration.** Even the council CSV upload runs every person through fee calculation, validation and payment.

## How the my.scouting.org app calls the API

- **Host:** `api.scouting.org` in production. The app picks `apidv`, `apiqa` or `apipp` when it runs on `mydv`, `myqa` (or localhost) or `mypp`.
- **Headers:** `Authorization: bearer <token>`, `Content-Type` and `Accept` both `application/json`, and on the API hosts `x-esb-url` set to the base64 of the current page URL (see [authentication.md](authentication.md#headers-sent-to-apiscoutingorg-)).
- **File uploads:** a multipart body with one `file` field, the token added by hand, no JSON content type, and `Accept: application/csv` (for a preview that comes back as CSV) or `application/json`.
- **Saved files:** some features keep a working CSV in S3. The API hands out a short-lived presigned URL (`{get, put|post, expiryDt}`), and the app reads or writes it directly with `text/csv`.
- **Responses:** 204 means no body; PDFs and CSV come back as files; everything else is JSON. Errors have `{errorCode, errorDesc, message}` (see [conventions.md](conventions.md#errors)).
- **Timeout:** the app gives up after 60 seconds.

## Who can do what

The app reads the user's roles from `GET /persons/{personGuid}/roleTypes` and turns them into permissions per organization and per tool. These checks decide what the **pages** show; the API presumably checks again, but that was not seen.

| Role | What it unlocks here |
|---|---|
| Unit Youth Registration Acceptance | Accept youth applications, return them to the applicant, pass them up to the district |
| Unit Adult Registration Acceptance | Accept adult applications (and acknowledge applicants who answered "yes" to a screening question) |
| Unit Adult Registration Recommend | Recommend adult applications |
| Unit Registration Settings | Unit online-registration and BeAScout pin settings |
| Key 3, Key 3 Delegate | Transfer members in, move members, maintain unit membership, Eagle extensions |
| Unit Key 3 | Unit-paid renewal |
| Extended Key 3, commissioners, membership and training chairs | Maintain unit membership and start transfers |
| District and council registration roles | Accept, reassign and manage applications at their level; refunds; manual payments |
| AddReg | Additional Registration (CSV) and bank-on-file payments |
| BankonFilePayment | Bank-on-file (ACH) setup and transactions |
| Registrar Tools roles | Recharter and new-unit batches, person merge, coming-soon units |

## Online applications

A family applies online (through the unit's BeAScout pin); someone at the unit with an acceptance role then acts on the application.

| Action | Call | Body |
|---|---|---|
| Read status | `GET /registrations/{applicationId}/status` | |
| Change status | `POST /registrations/{applicationId}/status` | Leader side: some of `{registrationStatusId, ownerGuid, appliedToOrgGuid, instructions, reassignReasonId}`. Applicant side: `{statusReasonId, registrationStatusId}` |
| Accept | `POST /registrations/{applicationId}/accept` | `{positionId}`; youth applications use 303 ("Youth Member") ✔ |
| Decline | `POST /registrations/v2/{applicationId}/doNotAccept` | none |
| Notes | `GET` and `POST /registrations/{applicationId}/notes` | `{note, isSystemGenerated: false}` |
| Acknowledge a "yes" screening answer | `POST /registrations/{applicationId}/acknowledge` | none |
| Recommend (adults) | `POST /registrations/{applicationId}/ccRecommend` | none |
| Withdraw, close | `POST /registrations/v2/{applicationId}/withdraw`, `…/close` | none |
| Record a cash or check payment | `POST /registrations/{applicationId}/processManualPayment` | `{paymentAmount, paymentDate}`; the date is `"YYYY-MM-DD HH:mm:ss"`, which the app computes as UTC minus 5 hours |
| Refund | `POST /registrations/{applicationId}/refund` | `{paymentId, amount}` |
| Shopping cart | `GET /registrations/{applicationId}/shoppingCart`, or `GET /registrations/v2/shoppingCarts?applicationId=…&applicationId=…` for several | |

Status codes are in the public lookup `GET /lookups/registrations/applicationStatus` ✔ (see [lookups.md](lookups.md)).

The applicant's own form also uses `POST …/applicants/{applicantId}/references` and `PUT …/references/{referenceId}` with `{firstName, lastName, phoneNumber}`, and `PUT …/applicants/{applicantId}/applicantQuestionResponses/{id}` with `{answer, moreInfo, applicantQuestionId}`.

The call that lists a unit's pending applications was not identified. A "bulk accept" tool would need it. Accepting an application is an official registration decision, so leave it to the official Application Manager.

## Transfers

| Page | Call | Body |
|---|---|---|
| Organization Manager, "Transfer in" (Key 3 or delegate; org type 6) | `POST /registrations/v2/transferIn/unit` | `{appliedToOrgGuid, mode: "transfer", members: [{appliedPositionId: 303, existingOrgGuid, memberId, personPositionId, registrationId}]}` |
| Organization Manager, Roster, "Transfer Selected Members" | `POST /registrations/v2/transferMultiples/add` | An array of `{personGuid, memberId, firstName, middleName, lastName, isAdult, appliedToOrgGuid, existingOrgGuid, isTransfer: true, isMultiple: false, personPositionId, registrationId}`. Returns `[{message, registrationId}]` |
| Registrar Tools recharter roster, "Transfer Member" | `POST /registrations/v2/transferMultiples/addRT` | `{appliedToOrgGuid, isTransfer: true, mode: "transfer", effectiveDate, members: [{existingOrgGuid, memberId, registrationId, personPositionId, appliedPositionId, programId?}]}`; `effectiveDate` is the first of a month |
| Organization Manager, "Members Without Unit" (district or council) | `POST /registrations/v2/transferMultiples/addRT` | Same, with `mode: "multiple"` and `isTransfer: false` |
| The member's own multiple-registration application | `POST /registrations/v2/transferMultiples` | Form body |

- `existingOrgGuid`, `personPositionId` and `registrationId` describe the registration being moved. They come from the member's current registration, for example from `orgYouths` with `includeRegistrationDetails: true` (see [organizations-and-rosters.md](organizations-and-rosters.md#rosters-with-registration-details-post-organizationguidorgyouths-and-orgadults-)) or from `GET /registrations/{organizationGuid}/unitlessMembers`.
- **Members Without Unit** lists people registered at a district or council with no unit, each with `personGuid`, names, `memberId`, `positionId`, `personPositionId`, `organizationGuid`, `registrationId` and `programId`.
- A transfer is the closest thing to "add an existing Scout to my unit". It still moves a registration, so the council sees it.

## Unit-paid renewal

Organization Manager, "Unit Renewal", for a Unit Key 3. Renewals are "orders" identified by `bsaOrderId`, grouped in a `unitBatchId`.

1. **Create** the renewal batch: `POST /registrations/v2/orders/batch` with `{organizationGuid, persons: [{personGuid, forMemberId, isBoysLife, fkPersonPositionId, positionId}]}`. `isBoysLife` adds a Scout Life subscription.
2. **Read** it: `GET /registrations/v2/orders/batch/{batchId}`.
3. **Validate:** `POST /registrations/v2/{unitGuid}/validateForRecharter` with `{isCouncilPaid, unitType, minimum2Youth: true}`.
4. **Payments:** `/registrations/v2/orders/{organizationGuid}/{unitBatchId}/batchOrderPayments`, and `PUT …/{paymentId}` with `{paymentMethodType}`.
5. **Pay:** `processUnitRenewalPayment/{paymentId}`, `processUnitTokenPayment/{paymentId}`, their `stripe/…` versions, or `processUnitRenewalPayment/fullDiscount`.
6. **Accept or decline** each order: `POST /registrations/v2/orders/{orderId}/accept` or `…/doNotAccept`. Adult orders need the adult-acceptance role; youth orders need Unit Key 3.
7. **Remove** orders from the batch: `POST /registrations/v2/orders/batch/deleteOrder` with `{organizationGuid, unitBatchId, orders: [bsaOrderId]}`. **Withdraw:** `POST /registrations/v2/orders/{id}/withdraw`.

A read-only tool could use the renewal and roster expiry data to remind families before a renewal, then send the Key 3 to this page.

## Family renewal (member self-service)

A parent renews their own family:

1. `POST /registrations/v2/orders/familyBatch` with `{persons: [{personGuid, forMemberId, isBoysLife, fkPersonPositionId, positionId, renewToOrgGuid}]}` returns a `familyBatchId`.
2. `GET /registrations/v2/orders/familyBatch` lists the user's family batches.
3. Payments go through `…/familyBatch/{familyBatchId}/batchOrderPayments` (POST, GET, DELETE) and `…/familyBatch/{familyBatchId}/stripe/processFamilyRenewalPayment/{paymentId}`.
4. `POST /registrations/v2/orders/familyBatch/deleteOrder` with `{familyBatchId}` withdraws it.

Promo codes and military discounts use the order promo-code calls (`/registrations/v2/orders/promoCode/apply`, `…/remove`, `…/promoCode/military/apply`, `…/remove`).

## Recharter and new-unit batches (council Registrar Tools)

Recharter is how a unit's charter and roster are renewed for the next term. In this app it is a council registrar tool with three pages: unit information, roster, fees. Units renew their own members through [Unit-paid renewal](#unit-paid-renewal).

### Batch types and status

| `batchApplicationTypeId` | Meaning |
|---|---|
| 2 | Normal recharter |
| 5 | Late recharter (more than 2 months past the charter's expiry) |
| 6 | The charter expired more than a year ago; handled like a new unit |
| 4 | New unit |
| 1 | Not created by these pages but handled specially; probably an online or unit-started recharter (inferred) |

`batchApplicationCurrentStatusId` takes values 2, 3, 6, 7 and 8 in the code. At status 8 the page offers "COR signed".

### Steps

All paths below start with `/registrations/v2/{unitGuid}/batch/{batchId}` unless shown in full.

1. **List batches:** `POST /registrations/v2/{unitGuid}/batch` with `{status: "wip"}` or `{status: "complete"}` (optionally with `charterId`). Each item has `batchApplicationId`, the type and status, `isLfl` (Learning for Life), `charterId`, `paymentType` and a payment summary with the youth, adult, Scout Life, council, charter and joining fees.
2. **Create a charter** if needed: `POST /organizations/v2/{unitGuid}/charters` with `{effectiveDt, expiryDt, programId, term, paymentTypeId, communityGuid}`. The dates are the first and last day of a month.
3. **Create the batch:** `POST /registrations/v2/{unitGuid}/addBatch` with `{charterId, batchApplicationTypeId}`. The app retries twice, then deletes the charter it just made.
4. **Load the current roster** (types 1, 2, 5): `POST …/loadRoster`, no body.
5. **Read the batch roster:** `GET …/persons`, optionally `?memberId=`. Each person has `batchApplicationPersonId`, `personGuid`, `memberId`, names, `dateOfBirth`, position fields, `memberTypeId`, and flags such as `isRemoved`, `isMultiple`, `isNewMember`, `isYearlyMembership` and `isBoysLife`.
6. **Edit the roster:**
   - Remove or re-add people, or mark them as multiple (registered in another unit too): `POST …/persons` with `[{batchApplicationPersonId, isRemoved | isMultiple, USAddress, term}]`.
   - Change one person's position: `PUT …/persons/{batchApplicationPersonId}` with some of `{requestedFkPositionId, fromFkPersonPositionId, fromOrgGuid, memberId, isForm28573Certified}`.
   - Add a new person: `POST …/persons/add` (body under [Adding rows to a recharter](#adding-rows-to-a-recharter)).
   - See one person's fees: `GET …/persons/{batchApplicationPersonId}/shoppingCarts`.
   - Re-sync: `POST …/refreshRoster`.
7. **Validate:** `POST …/validateRoster` with `{isCouncilPaid, unitType, minimum2Youth: true}` (Learning for Life groups: `POST …/validateLflGroup`). The answer is `validationMessages[]` with `{validationId, validationText, validationFlag, validationCategoryUnit, validationCategoryCouncil, validationDetails}`.
8. **Fees:** `GET …/feeSummary` returns an object keyed by fee name, with `{quantity, fee}` rows and a `batchTotalFee`.
9. **Payment** (when not prepaid): `POST …/processPayment` with the amount, `paymentMethod: "MANUAL"`, `productName: "RECHARTER"`, an itemized receipt (recharter fee and registration fees) and the council's address.
10. **Post** the batch: **`GET`** `…/post` (a GET that changes data). Learning for Life uses `POST …/postLfL`.

Other actions: `PUT …` with `{isCorSigned: true}` (status 8), `DELETE …` ("Delete Unposted Charter"), and `POST /organizations/v2/{unitGuid}/manualCharterInfo` with `{manualCharterReceivedDt}` ("Mark Paper Recharter Received").

## Additional Registration (council CSV upload)

Registrar Tools, "Additional Registration", for users with the AddReg role. A registrar builds a spreadsheet of new adults, youth or participants and uploads it. `{regType}` is `adult`, `youth` or `participant`.

### Calls

1. **Preview fees:** `POST /registrations/v2/{organizationGuid}/addReg/{regType}/previewPayment`, multipart CSV, `Accept: application/csv`. The answer is the same CSV with fee columns added (registration, future-year, joining and Scout Life fees, and `amount`). Add `?backdated=true` when back-dating rows.
2. **Submit:** `POST /registrations/v2/{organizationGuid}/addReg/{regType}`, the same file with `Accept: application/json`.
3. **List uploads:** `GET /registrations/v2/{organizationGuid}/addReg`. Each has `importId`, `fileType`, a status such as "Awaiting Processing" and an upload date.
4. **Fee recap:** `GET /registrations/v2/{organizationGuid}/addReg/{importId}/feeRecap` returns `{get, expiresAt}`, a presigned link to a fee breakdown CSV.

Lone Scouts are registered the same way with a one-row file. The app keeps the registrar's work in progress as a saved CSV (`/persons/v2/{personGuid}/presignedUrl/addreg`).

### File columns

The app writes the CSV itself. Booleans are `TRUE`/`FALSE` (except `isform28573`, which is `0`/`1`), dates are `MM-DD-YYYY`, commas are removed from addresses, employers and occupations, and phone numbers that are not 10 digits are blanked.

| Rows for | Columns |
|---|---|
| Adults and participants | `council_number`; applicant name, address (3 lines), city, state, ZIP, county, phone, date of birth, gender, country, ethnicity; `ssn`, `occupation`, `employer`, `email`; `eagle_scout`, `eagle_scout_date_earned`, `ypt_completion_date`; `position`, `applicant_member_id`, `bl_subscription`, `org_guid`, `term_effective_date`, `term_expiration_date`, `is_multiple`, `cbc_auth_date`, `isform28573`, `transfer_member_id`, `paid_transfer`, `advancepay_recharter` |
| Youth | The applicant columns, `youth_grade`, `youth_school`; a parent block (`parent_member_id`, names, address, phone, gender, date of birth, occupation, employer, email, relationship); an adult partner block (`ap_…`); `bl_subscription`, `ap_bl_subscription`, `advancepay_recharter` |

The adult file has a Social Security number column (for background checks). A Scoutmaster Bucky tool must never collect or handle it.

### Adding rows to a recharter

When Additional Registration is opened from a recharter roster, each CSV row becomes a batch person and is sent to `POST …/batch/{batchId}/persons/add`:

```json
{
  "isCouncilPaid": false, "USAddress": true, "term": 12,
  "isMultiple": false, "isNewMember": true, "memberId": null,
  "requestedFkPositionId": 303, "memberTypeId": 1,
  "firstName": "Alex", "lastName": "Example", "dob": "2015-04-01",
  "isNewMemberAppCompleted": false, "pgEmail": "…", "isBoysLife": false,
  "isForm28573Certified": false, "validateSSN": false, "validateAge": true
}
```

- `memberTypeId` is 1 for youth, 2 for adults, 3 for participants (positions 644 Venturing Participant, 730 Unit Participant, 748 Exploring Participant).
- `term` is the number of months between the effective and expiration dates, plus one.
- Multiple registrations also send `fromOrgGuid` and `fromFkPersonPositionId`.

Related person calls: `POST /persons/v2/addPerson` creates a person record (if the member ID exists, the app looks up the existing one), and `POST /persons/v2/{memberId}/personprofile/clone` copies a person from another council with `{organizationGuid, memberId, firstName, lastName, dateOfBirth, sourceCouncilGuid}`.

## Other registrar actions

- **Expire a registered position:** `POST /registrations/v2/{personGuid}/expireRegistration` with `{personPositionId, registrationId, expireDate}`. Functional positions use the Position Manager call instead (see [organizations-and-rosters.md](organizations-and-rosters.md#adult-positions-position-manager)).
- **Coming-soon units:** `GET /registrations/v2/{unitGuid}/validateCsu` (returns `[{validationText, validationDetails}]`), then `POST …/processCsu` with `{specialInterestTypeId}`.
- **Background check email:** `POST /registrations/v2/sendCBCApprovalEmail` with `{memberId}`.
- **Person merge:** `GET /persons/v2/masterMemberId/{memberId}` lists the records under a member ID, `POST` on the same path with `{records: [{memberId, userName: null, belongToUser}]}` merges them, and `GET …/mergeStatus` reports progress.
- **`GET /registrations/v2/{organizationGuid}/membershipRenewal?positionId=&memberId=`:** defined in the app, but nothing calls it. Purpose unknown.

## Not about unit membership

Two calls look like they might add someone to a unit but don't:

- `POST /persons/{personGuid}/memberships/add` sends `{userName, memberId, councilGuid, isPrimary}`. It has no unit, so it most likely attaches a member ID to a person's sign-in account (inferred).
- `PUT /persons/{personGuid}/membershipRegistrations/{registrationId}` saves details of an existing registration.

## Index naming notes

The community endpoint list names some placeholders differently from what the app actually sends. [endpoint-index.md](endpoint-index.md) uses the names below; expect the old names in other projects:

| Name in other lists | What the app sends (used in the index) |
|---|---|
| `/registrations/v2/{registrationId}/expireRegistration` | `{personGuid}` |
| `/persons/v2/{personGuid}/personprofile/clone` | `{memberId}` |
| `/registrations/{id}/unitlessMembers` | `{organizationGuid}` |
| `/registrations/v2/orders/{orderId}/{id}/batchOrderPayments` | `{organizationGuid}/{unitBatchId}` (probably) |

## Open questions

- Which call lists a unit's pending applications?
- What is batch type 1?
- What does the API itself enforce, beyond what the pages hide?
- What does `membershipRenewal` do?
- Response bodies of every write.
