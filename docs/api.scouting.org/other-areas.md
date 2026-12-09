# Other areas and hosts

Endpoints that matter less for unit tools: commissioner tools, the older report engines, address autocomplete, council and membership-growth services, and the retired Scoutbook site. The full list is in [endpoint-index.md](endpoint-index.md#commissioners) and [endpoint-index.md](endpoint-index.md#other-hosts).

## Commissioners (`/commissioners/v2/…`)

Unit commissioners and district staff use these. The web app only uses the manual unit health entries; the other 40-odd paths come from the scouting-commons list 📚 (taken from the my.scouting.org app), without bodies. All need a token 🔒.

| Group | Paths (under `/commissioners/v2`) |
|---|---|
| Unit health | `organizations/{organizationGuid}/unitsHealth/details`, `…/totals`, `…/manualEntry` (GET, POST, PUT) |
| Unit contacts and assessments | `units/contacts` (POST, PUT, DELETE), `{id}/units/contacts`, `{contactGuid}/unitContactDetails`, `{id}/contactHistory`, `units/contacts/simpleAssessment`, `units/contacts/detailedAssessment` (questions, answer options, unit service plans), `sendScheduledAssessment` |
| Assignments | `{id}/commissioner/assignedUnits` (GET, POST, DELETE), `organizations/{organizationGuid}/units/allUnits`, `…/unassignedUnits`, `…/assignedCommissioners`, `…/members/commissioners`, `…/childUnits` |
| Roundtables | `organizations/{organizationGuid}/roundtable` (GET, POST), `organizations/roundtable/{roundtableGuid}` (GET, PUT, DELETE), `…/nextRoundtable` |
| Connections (outreach records) | `organizations/{organizationGuid}/connections` with comments and goals, `…/connectionsSummary`, `organizations/connections/{connectionGuid}` |
| Dashboard | `organizations/{organizationGuid}/dashboard` |

Visit types come from the public lookup `/lookups/commissioners/visitTypes`.

## Report engines

Scoutbook Plus and my.scouting.org still produce many reports through two older report engines. They return HTML, PDF, CSV or JSON, and some take a session cookie instead of the JWT.

### `reportspd.scouting.org` (`sbreports.aspx`)

```
GET https://reportspd.scouting.org/advancements/webscript/output/sbreports.aspx
    ?Method=ExecuteScriptSet&ScriptSetCode={reportCode}&ScriptCode={output}&OrganizationGUID={organizationGuid}…
```

- **Roster lite (JSON):** the web app reads `ScriptSetCode=SBLUnitRosterLiteReport&ScriptCode=PrintJSON&OrganizationGUID=…` through its normal API client and caches it for an hour. It is a lighter roster than the `/organizations` calls.
- **Report Builder CSV** 📚: `ScriptSetCode=SBReportBuilderOutput&ScriptCode=PrintCSV&ReportID={reportId}` downloads a report the user saved in Report Builder. freeload101/youth-advancement-api sends only the cookie `SessionToken=<sessionToken from the login response>`, with no bearer token. The CSV has one column per scout.
- **Other output modes** seen in community code and lists: `ReportPresentation` (an HTML page), `PrintEXP`, `UserDataPresentation`, and `Method=ExecuteContainerAPI&Container=…&API=…`.
- **Report codes** in the web app include: SBReportBuilderOutput, SBRosterBuilderReport, SBInProgressMBReport, SBIARReport (individual advancement), SBAttendanceReport, SBALActivityLogReport, SBAuditLogReport, SBPLPaymentLogReport, SBOAEligibilityReport, SBTroopRecognitionReport, SBPackRecognitionReport, the Cub, Scouts BSA, Venturing and Sea Scout history reports (some also "_ByMemberID"), SBEagleScoutRankApplication, SBTentmateReport, SBL_SummitApplication, SBL_QuatermasterAwardApplication, SBLCounselorsRegisteredInOtherCouncils, YPTAgingReport, TrainedLeaderStatus, the activity summary reports, and council reports (OLRCouncilAdvancementReport… and SBLServiceHoursEagleScoutProjectByCouncilReport).

### `my.scouting.org` (`/vim2/WebScript/Output/proxy.aspx` and `/mystrpt/…`)

- **Unit roster report:** the web app posts `{PersonGUIDList: [...]}` to `…/proxy.aspx?Method=ExecuteScriptSet&ScriptSetCode=SBLUnitRosterReport&ScriptCode=ReportPresentation&OrganizationGUID=…&ProgramID=…` and opens the HTML it returns. It sends the request with browser credentials (cookies) and treats a `ResponseCode` of 1 as success.
- **Training certificate (PDF):** `…/proxy.aspx?Method=ExecuteScriptSet&ScriptCode=TrainingCertificatePDF&ScriptSetCode=TrainingCertificate&MemberID=…&PersonGUID=…&EnrollmentID=…`. The adult profile page opens this for the Youth Protection Training certificate; `enrollmentId` comes from `/persons/v2/{personGuid}/trainings/ypt`. scouting-commons also lists a multi-person version (`TrainingCertificateMultiPerson`).
- **Trained-leader and YPT status reports** 📚 (freeload101/SCRIPTS): `GET /mystrpt/webreport/output/?method=loadreportpage&reportcode=TrainedLeadersStatus2` (or `YPTStatusReport`) with `OrganizationGUID`, `SessionGUID`, `ToolName` and `IsStaff=0` returns an HTML page containing a `ContextToken`. Then `GET /mystrpt/webreport/output/proxy.aspx?Method=CreateReportFileOutputFromContext&ContextToken=…&ExportFileName=…&OutputFormat=@Download@TEXT&ColumnList=…` returns the CSV.
- **Session calls** 📚 (alexbegg, 2023): `POST /_security/Security/LoginSessionToken?RequestId={new guid}` with a `BSA-path` header and `{SessionToken}` returns a `SessionId`; `GET /_security/SecurityV2/BackPack/Get/ID/{personGuid}` with `BSA-path` and `BSA-session` headers returns the person's organization. These are older and may no longer work.

The report engines answer with HTML error pages rather than the API's JSON errors, so check the content type before parsing.

## Address autocomplete (Precisely)

Address fields use a third-party service, Precisely:

1. `GET https://api.scouting.org/registrations/v2/precisely/token` 🔒 returns a short-lived Precisely token.
2. `POST https://api.cloud.precisely.com/v1/autocomplete` or `/v2/express-autocomplete` with that token and an `x-transaction-id` header returns address suggestions.

A Scoutmaster Bucky tool has no reason to call this.

## Council and location services

- **`GET https://api.scouting.org/organizations/v2/zip/{zip}/council`** is public ✔; see [organizations-and-rosters.md](organizations-and-rosters.md#finding-units-and-other-organizations).
- **`scoutconnect-api.scouting.org`** 📚 (found by scouting-commons through route probing; no app is known to use it):

  | Call | Result on 2026-12-08 |
  |---|---|
  | `GET /councils?zipCode={zip}` | Public ✔: `[{councilNumber, name, address, phone, email, website, id}]`. Without `zipCode`: 400 "Required parameter 'zipCode' is not present." |
  | `GET /zip-codes/{zip}/coordinates` | Public ✔: `{latitude, longitude}` |
  | `GET /organizations/{organizationId}`, `GET /organizations/legacy-unit/{legacyUnitId}`, `POST /organizations/search` | Not probed |

  Its errors use the `application/problem+json` format (`{title, status, detail, instance, correlationId}`), unlike api.scouting.org.

- **Membership growth services** 📚: two Amazon API Gateway hosts (`36id0ffy8a.execute-api.us-east-1.amazonaws.com` and `3sst4ddzq4.execute-api.us-east-1.amazonaws.com`) serve council tools in my.scouting.org: recruiting prospects, units started, new-unit growth tracking, organization goals and council-district ZIP assignments. Not useful to a unit.

## Legacy Scoutbook (retired)

The original Scoutbook site (`/mobile/*.asp` pages) is gone. On 2026-12-08, `https://scoutbook.scouting.org/mobile/login.asp` redirected to `https://advancements.scouting.org/`, and `www.scoutbook.com` did not accept connections.

Several community projects scraped those pages (logging in with a form, exporting roster and advancement CSVs, marking rank requirements complete, editing events). They no longer work, and the index lists their paths only for history. The current web app still has a "single sign-on to legacy Scoutbook" link builder (`/mobile/includes/ajax.asp?Action=SBLtoScoutbookSSO`), which now lands on the same redirect.

## Other notes

- **Impersonation:** `GET /api/users/{memberId}/sessions/masquerade` on auth.scouting.org (and a `DELETE` to stop) lets support staff act as another member. The `toolkits` response has a `Masquerade` flag. Ordinary accounts can't use it.
- **Forum:** the app's help page links to the Scoutbook change log on `discussions.scouting.org`, and new dens and patrols are created with `forumEnabled: false`. No forum API calls are used.
- **Scout Shop:** see [payments.md](payments.md#sending-a-purchase-order-to-the-scout-shop).
