# Calendar, events, activities and messages

Unit calendars and events, activity logs (service hours, camping nights, hikes), advancement comments and photos, and unit email. Everything here needs a token 🔒. Bodies come from the official web app 📦 unless marked 📚.

For tool builders, two parts matter most:

- **Activity logs:** a bulk "log service hours / camping nights for everyone who attended" tool is a natural fit. See [Activity logs](#activity-logs).
- **Unit email:** good for notifying families after a bulk sign-off, but treat it with care. See [Unit email](#unit-email).

## Endpoint summary

| Method | Path | Purpose |
|---|---|---|
| POST | `/advancements/events` | Events in a date range (a read sent as POST) |
| GET | `/advancements/events/calendar/{unitId}[/{subUnitId}]` | **Public** iCal feed of a unit, den or patrol calendar ✔ |
| GET | `/advancements/events/{eventId}` | One event, with invitees and reminders |
| POST | `/advancements/events/add` | Create an event |
| PUT | `/advancements/events/{eventId}` | Edit an event |
| DELETE | `/advancements/v2/events/{eventId}` | Delete an event |
| POST | `/advancements/v2/events/recurringEvents/add` | Create a recurring series |
| PUT, DELETE | `/advancements/v2/events/recurringEvents/{recurringEventId}` | Edit or cancel a series (`cancellationDate` on delete) |
| GET, POST, PUT | `/advancements/v2/events/{eventId}/invitees` | Read, add or edit invitees |
| POST | `/advancements/v2/events/{eventId}/invitees/delete` | Remove several invitees |
| POST | `/advancements/v2/events/{eventId}/organizations/add` | Invite more units |
| DELETE | `/advancements/v2/events/{eventId}/units` | Remove a unit from an event |
| GET, POST | `/advancements/v2/events/{eventId}/guests` | Outside guests |
| PUT, DELETE | `/advancements/v2/events/{eventId}/guests/{calendarEventGuestId}` | Edit or remove a guest |
| PUT | `/advancements/v2/events/{eventId}/rsvp` | Record an RSVP |
| POST | `/advancements/v2/events/{eventId}/rsvp/send` | Send RSVP requests |
| POST | `/advancements/events/{eventId}/reminders/add` | Add a reminder (v1 path) |
| PUT | `/advancements/events/{eventId}/reminders/{reminderId}` | Edit a reminder (v1 path) |
| DELETE | `/advancements/v2/events/{eventId}/reminders/{reminderId}` | Delete a reminder (v2 path) |
| POST | `/advancements/v2/events/{eventId}/reminders/send` | Send reminders now |
| GET, POST | `/advancements/v2/events/{eventId}/requirements` | Requirements to be covered at an event |
| POST | `/advancements/v2/events/{eventId}/permissionSlipProfiles` | Profiles for permission slips |
| POST | `/advancements/v2/events/comments` | Event comments (read sent as POST) |
| POST | `/advancements/v2/events/comments/add` | Add an event comment |
| DELETE | `/advancements/v2/events/comments/{commentId}` | Delete an event comment |
| POST | `/advancements/v2/users/{userId}/events/addFile` | Event comment with photos |
| POST | `/advancements/v2/users/{userId}/events/bulkDelete` | Remove a person from many events |
| GET, POST | `/advancements/v2/users/{userId}/calendars` | A user's calendar subscriptions |
| PUT | `/advancements/v2/users/{userId}/calendars/{userCalendarId}` | Change one (color, visibility) |
| POST | `/advancements/v2/activities?page=&perPage=` | **Search activity logs** (paginated) |
| GET | `/advancements/activities/{activityId}` | One activity log with participants |
| POST | `/advancements/v2/activities/add` | **Create an activity log with participants** |
| PUT | `/advancements/v2/activities/{activityId}` | Edit an activity's details |
| DELETE | `/advancements/v2/activities/{activityId}` | Delete an activity |
| POST | `/advancements/v2/activities/{activityId}/registeredParticipants/add` | Add participants |
| PUT | `/advancements/activities/{activityId}/registeredParticipants` | Edit participants' values |
| DELETE | `/advancements/activities/{activityId}/registeredParticipants/{activityRecordId}` | Remove one participant |
| PUT | `/advancements/activities/{activityId}/nonRegisteredOrganizationParticipants/{activityDetailsId}` | Counts of non-members |
| POST | `/advancements/activities/{activityId}/collaborativeOrganizations/add` | Add a partner organization: `{collaborativeOrganizationId}` |
| DELETE | `/advancements/activities/{activityId}/collaborativeOrganizations/{organizationGuid}` | Remove a partner organization |
| POST | `/advancements/v2/activities/approve` | Leader-approve activity records |
| POST | `/advancements/v2/activities/decline` | Decline activity records: `{organizationGuid, activities}` |
| GET | `/advancements/v2/{userId}/userActivitySummary` | One person's totals 📚 |
| POST | `/advancements/v2/users/{youthUserId}/comments` | Advancement comments (read sent as POST) |
| POST | `/advancements/v2/users/{userId}/comments/add` | Add an advancement comment |
| POST | `/advancements/v2/users/{userId}/comments/addFile` | Add a comment with a photo (S3 upload) |
| PUT, DELETE | `/advancements/v2/users/{userId}/comments/{commentId}` | Edit or delete an advancement comment |
| DELETE | `/advancements/v2/users/{userId}/comments/{commentId}/photos/{photoId}` | Delete a photo |
| PUT | `/advancements/users/{userId}/comments/{commentId}` | Older comment edit path |
| GET | `/organizations/v2/{organizationGuid}/recipients` | Who can be emailed |
| POST | `/advancements/v2/{organizationGuid}/email` | **Send unit email** |
| POST | `/advancements/v2/{organizationGuid}/email/attachment` | Send unit email with attachments (multipart) |
| GET | `/events/communications/organizations` | Council and district announcements |
| POST | `/events/communications` | Create an announcement |
| DELETE | `/events/communications/{eventGuid}` | Delete an announcement |

Two related calls live on other pages:

- `PUT /advancements/users/{userId}` (Scoutbook profile settings) is on [persons.md](persons.md).
- The den chief confirmation email is on [organizations-and-rosters.md](organizations-and-rosters.md#den-chiefs).

## Calendar events

### Reading

`POST /advancements/events` is a read sent as POST:

```json
{ "unitId": 123456, "invitedUserId": 12345678, "fromDate": "2026-12-01", "toDate": "2026-12-31", "showDLEvents": true }
```

- **Body fields:**
  - `unitId` is the numeric unit ID, not the GUID.
  - `invitedUserId` limits the results to one person's invitations.
  - `showDLEvents` includes den-level events.
- **Response:** an array of events. Each has:
  - `id`, `name`, `eventType`, `startDate`, `endDate`, `location`, `mapUrl`, `description`, `notes`, `rsvp`, `slipsRequired`;
  - a long list of planning flags (`serviceProject`, `outdoorActivity`, `budgetCompleted`, …);
  - `activityId` when the event is tied to an activity log;
  - `units[]`, which includes den or patrol fields.
- **No-token behavior:** the web app swallows a 401 here and shows an empty calendar.

`GET /advancements/events/{eventId}` adds `users[]` (invitees with `rsvp`, `attended`, `primaryLeader`), `reminders[]` and `requirements[]`.

### Public iCal feeds ✔

The calendar screen's "subscribe" link is a public iCalendar feed. It needs **no token**:

```
GET https://api.scouting.org/advancements/events/calendar/{unitId}
GET https://api.scouting.org/advancements/events/calendar/{unitId}/{subUnitId}
```

- `{unitId}` is the numeric unit ID. The second form is one den's or patrol's calendar.
- The response is `text/calendar`. A unit with no events (or an unknown ID) gets a one-event placeholder calendar named "Please Unsubscribe", with instructions for removing the feed.
- Six public unit websites on GitHub read this feed to show their calendar. They report that times come back in UTC with no `VTIMEZONE`, and that some `DESCRIPTION` values contain raw line breaks. One reported a 404 when the `User-Agent` was `node`; a 2026-12-08 request with that agent got 200.
- **Privacy:** anyone who knows or guesses a unit's numeric ID can read its calendar this way. A tool should not publish or index these feeds for other units.

### Writing

- **Create:** `POST /advancements/events/add` takes the event form as the body. Its fields mirror the read shape above: name, type, dates, location, description, flags, units and invitees.
- **Edit:** `PUT /advancements/events/{eventId}` takes the same form.
- **Event types:** from `GET /lookups/advancements/calendarEventTypes` (public).
- **Recurring events:** `POST …/recurringEvents/add`. Deleting a series takes a `cancellationDate`, so later occurrences can be cancelled without touching earlier ones.
- **Invitees:**
  - Add with `POST …/invitees` and edit with `PUT`.
  - `POST …/invitees/delete` removes several at once. The web app's analytics label says `…/invitees/{userId}`, but the real URL ends in `/delete`.
- **RSVPs and attendance:** `PUT …/rsvp` records a response.
- **Reminders:** the add and edit calls use the **v1** path `/advancements/events/{eventId}/reminders`, but delete uses the **v2** path. `POST …/reminders/send` sends them immediately.

The web app's own bodies were not traced in full. hexapax/scout-quest records these working bodies 📚:

- **Create an event:** `POST /advancements/events/add` with

  ```json
  {
    "userId": 22222222, "unitId": 123456, "name": "Troop meeting",
    "startDate": "2026-12-15T00:30:00Z", "endDate": "2026-12-15T02:00:00Z",
    "description": "<p>…</p>", "eventType": "…", "eventTypeTag": [],
    "rsvp": true, "allDay": false, "slipsRequired": false, "recurrence": null,
    "areRemindersDisabled": false, "sendToRSVPYes": false, "sendToRSVPYesNMaybe": false,
    "outdoorActivity": false, "demographicLookupShort": "NA", "temp": false
  }
  ```

  It returns `{message, eventId}`. Dates are ISO 8601 in UTC; `description` is HTML.
- **Invite people:** `POST /advancements/v2/events/{eventId}/invitees` with `[{userId, attended, primaryLeader}]`.
- **Record RSVPs:** `PUT /advancements/v2/events/{eventId}/invitees` with `{users: [{userId, rsvpCode}]}`, where `rsvpCode` is `"Y"`, `"M"` or `"N"`. It returns `[{userId, message}]`. (The separate `PUT …/rsvp` call is what the web app uses for a person's own answer.)
- **Read event comments:** `POST /advancements/v2/events/comments` with `{calendarEventId}`.

Test event tools against a test unit or a captured request from the web app before writing to a real calendar.

## Activity logs

Activity logs hold the numbers that count toward ranks and awards: service hours, camping nights, hiking miles, and so on. Each activity has details plus one record per participant, and leaders approve the records.

### Types and values

- **Activity types** (`GET /lookups/advancements/activityTypes`, public): 1 Service project, 2 Camping, 3 Hike, 4 Long cruise, 5 Eagle service project.
- **Categories:** `GET /lookups/advancements/activityCategories` (public) gives subcategories, linked to a type through `actTypeId`.
- **Value types** (`activityValueTypeId`), from constants in the web app:

| ID | Value |
|---|---|
| 1 | Hours |
| 2 | Days |
| 3 | Nights |
| 4 | Frost points |
| 5 | Miles |
| 6 | Lowest point |
| 7 | Highest point |
| 8 | Conservation hours |
| 9 | Long cruise days |
| 10 | Eagle project hours |

### Searching: `POST /advancements/v2/activities?page=1&perPage=50` 📦📚

This is one of the few paginated calls. The body filters the results:

```json
{ "activityTypeId": 2, "personGuid": "…", "includeActivities": "…" }
```

- **Response:** `{totalActivities, activities[]}`.
- **Body fields:** the dlaporte spec lists the three above. The web app also sends unit-level filters; those were not traced.

### Reading one: `GET /advancements/activities/{activityId}` 📦📚

The response has:

- **Activity details:** `id`, `name`, `description`, `activityTypeId`, `categoryId`, `startDateTime`, `endDateTime`, `location` and address fields, `hostOrganizationGuid`, `isPersonalActivity`, `personGuid`, `calendarEventId`, `campId`, `benefitGroup`, `benefitOrg`.
- **`nonRegisteredOrgParticipants`:** counts and hours for people who are not members.
- **`collaborativeOrganizations[]`:** partner organizations.
- **`registeredYouths[]` and `registeredAdults[]`:** each record has `userId`, `memberId`, `personGuid`, names, `organizationGuid`, `activityValues[]`, `isApproved`, `isDeclined`, `leaderApprovedId` and `leaderApprovedDate`.

### Creating: `POST /advancements/v2/activities/add` 📦

The body is the activity details plus the participants:

```json
{
  "name": "December campout",
  "activityTypeId": 2,
  "categoryId": 0,
  "hostOrganizationGuid": "…",
  "startDateTime": "…",
  "endDateTime": "…",
  "location": "…",
  "akelaStateId": 0,
  "nonRegisteredYouthCount": 0,
  "registeredYouths": [
    {
      "userId": 12345678,
      "memberId": 123456789,
      "personGuid": "…",
      "organizationGuid": "…",
      "note": "N/A",
      "isApproved": true,
      "leaderApprovedDate": "2026-12-08",
      "leaderApprovedId": 23456789,
      "activityValues": [
        { "activityValueTypeId": 3, "activityValue": 2 },
        { "activityValueTypeId": 2, "activityValue": 3 }
      ]
    }
  ],
  "registeredAdults": []
}
```

- **Participant records:** the web app's form holds one row per person per value. It groups them by `userId` into the shape above, and always sends `note: "N/A"`.
- **Numbers:** counts are parsed to integers and hours to numbers. Empty fields are dropped before sending.
- **Approval:** a leader can create records already approved by filling in `isApproved`, `leaderApprovedDate` and `leaderApprovedId` (the leader's userId).
- **Dates:** `startDateTime` and `endDateTime` go through a date-and-time helper that was not traced. Copy the format from a real request.
- **Values:** the numbers in the example (category, state) are placeholders.

### Changing participants

- **Add:** `POST /advancements/v2/activities/{activityId}/registeredParticipants/add`.
- **Edit values:** `PUT /advancements/activities/{activityId}/registeredParticipants`.
- **Remove one:** `DELETE …/registeredParticipants/{activityRecordId}`.
- **Approve or decline in bulk:**
  - `POST /advancements/v2/activities/approve`.
  - `POST /advancements/v2/activities/decline` with `{organizationGuid, activities}`.

  These back the unit's approval queue.

### Totals

- **One person:** `GET /advancements/v2/{userId}/userActivitySummary` 📚 gives camping, hiking and service totals.
- **Whole unit:** `GET /organizations/v2/{organizationGuid}/unitActivitiesDashboard?completedActivities=true` (see [organizations-and-rosters.md](organizations-and-rosters.md#dashboards-and-summaries)).

## Advancement comments and photos

Leaders, counselors and parents can attach comments to a youth's advancement item or requirement.

- **Read:** `POST /advancements/v2/users/{youthUserId}/comments`, a read sent as POST. The body names the advancement.
- **Add text:** `POST /advancements/v2/users/{userId}/comments/add`. hexapax/scout-quest 📚 sends `{advancementId, advancementType, body, scoutUserId, subject, userId, versionId, requirementId}`, with the leader's own `userId` in the path, and gets back `{message, id}`.
- **Add a photo:** a two-step upload.
  1. `POST /advancements/v2/users/{userId}/comments/addFile`. The body describes the comment and identifies the item with `scoutUserId`, `advancementId` and `requirementId`.
  2. The response includes `preSignedUrl`. The app then sends the image straight to that URL with `PUT` and the image's `Content-Type`. That URL is a pre-signed S3 address, not api.scouting.org.
- **Event photos:** `POST /advancements/v2/users/{userId}/events/addFile` works the same way.
- **Edit or delete:** `PUT` or `DELETE …/comments/{commentId}`, and `DELETE …/comments/{commentId}/photos/{photoId}`.
- **In bulk requirement writes:** counselor Bulk Entry can also attach a comment to each requirement through the `comments: {body}` field. See [youth-advancement.md](youth-advancement.md#variant-1-counselor-bulk-entry).

## Unit email

### Recipients

`GET /organizations/v2/{organizationGuid}/recipients` returns `{leaders[], youths[], parents[]}`. Each person has `memberId`, `hasEmail` and `noEmails`. Youth also have `hasParentGuardianEmail` and `relationships[]`. See [organizations-and-rosters.md](organizations-and-rosters.md#message-recipients-get-organizationsv2organizationguidrecipients-).

### Sending: `POST /advancements/v2/{organizationGuid}/email` 📦📚

```json
{
  "to": { "memberId": [] },
  "cc": { "memberId": [123456789] },
  "bcc": { "memberId": [234567890, 345678901] },
  "subject": "Merit badge class results",
  "body": "<div><div><p>…</p></div></div>"
}
```

- **Recipients are memberIds,** never email addresses. The server looks up the addresses.
- **What the web app sends:** an empty `to`, the people picked as direct recipients in `cc`, and everyone else in `bcc`. scouts-cli sends `to` and `bcc` only.
- **`body` is HTML.** The web app renders its rich-text editor into a `<div>`. On one of its two message screens, a checkbox labeled "Include Safeguarding Youth Notice in youth messages" (on by default) appends a fixed notice block to the HTML. The notice is added by the browser, not the server, so a tool must add its own if it wants one.
- **`subject`:** the web app rejects some characters in subjects ("Invalid characters"). The exact pattern was not traced.
- **Response:** `{message}`, for example "Email sent.".

### With attachments: `POST /advancements/v2/{organizationGuid}/email/attachment`

The body is `multipart/form-data`:

- one part named `data`, holding the JSON object above as a string;
- one `files` part per attachment, each with its file name.

### Guardrails

scouts-cli requires a typed, random confirmation code before every send, and records each attempt in a local audit log (see [building-tools.md](building-tools.md)). A Scoutmaster Bucky tool that emails families should do at least as much:

- preview the message;
- show the recipient count;
- require an explicit confirmation;
- never send automatically after a bulk write.

## Council and district announcements

`/events/communications` handles announcements that councils and districts push to units.

- **Read:** `GET /events/communications/organizations` returns `{events[]}`. Each event has `eventGuid`, the organization, `communicationType`, event name, type and location, `announcementTitle`, `announcementMessage`, start and end times, and audit fields.
- **Create:** `POST /events/communications`. The body includes `targetOrganizations[]` (each with `organizationGuid`).
- **Delete:** `DELETE /events/communications/{eventGuid}`.
