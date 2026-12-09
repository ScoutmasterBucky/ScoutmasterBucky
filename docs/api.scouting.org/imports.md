# Advancement file imports

Scoutbook Plus accepts two kinds of advancement files. Both are processed on the server after upload, so they are asynchronous. All calls need a token 🔒. Details come from the web app 📦 and its English UI text.

| Import | For | Format | Endpoints |
|---|---|---|---|
| Vendor import | Units using Troopmaster, Packmaster and similar programs | The vendor's export, sent as a `.txt` file | `/persons/advancementImports` |
| Summer-camp import | Merit badge files from summer camp (the UI names Black Pug) | CSV | `/advancements/v2/organization/{organizationGuid}/meritBadges/importFile…` |

The camp import is the closest built-in feature to "bulk signoff for a merit badge class". A tool could produce a CSV in the camp format and let the unit upload it, instead of making many API calls. The exact CSV column layout is not documented in the app; see [Open questions](#open-questions).

## Vendor import 📦

```
POST /persons/advancementImports?organizationGuid={organizationGuid}
Content-Type: multipart/form-data

file=<file, type text/plain, named import_YYYY-MM-DD.txt>
name=import_YYYY-MM-DD.txt
```

| Method | Path | Purpose |
|---|---|---|
| GET | `/persons/advancementImports?organizationGuid=` | Uploaded files and their processing status |
| POST | `/persons/advancementImports?organizationGuid=` | Upload (multipart, as above) |
| DELETE | `/persons/advancementImports/{importId}` | Cancel a pending file |

- **One file at a time.** Only one file can be imported at a time.
- **Processing is slow.** The UI says "Files are processed hourly" and tells the user to check the History tab. That tab is fed by `POST /advancements/advancementHistory` and shows "{imported}/{total} Records Imported".
- **Size limit.** The UI enforces a maximum file size given in KB; the value comes from app configuration.
- **Who it is for.** The UI says units should ask their vendor how to produce the file, and that Black Pug files are **not** accepted here. They go to the camp import.

### What the official help article says (read 2026-12-08)

The app's "For additional assistance" link (`https://tinyurl.com/2p97x4kj`) leads to the Scoutbook knowledge base article [Upload File & Print Report for Scout Shop in Scoutbook Plus](https://help.scoutbook.scouting.org/knowledge-base/upload-file-print-report-for-scout-shop-in-internet-advancement-2-0/). In summary:

- **Who may import:** any registered adult leader can sign in, but importing needs one of these positions: Chartered Organization Rep, COR/CUR Delegate, Council Unit Representative, Committee Chair, Cubmaster, Scoutmaster, Venturing Crew Advisor, Skipper, Club Sponsor, Exploring Post Advisor, Key 3 Delegate or Unit Support.
- **Format:** a `.txt` file, not CSV. It is not the old Internet Advancement format. The article does not give the layout and sends units to their vendor.
- **Matching:** every member ID in the file must match the first and last name of a youth registered in the unit, spelled exactly as on the official roster. Mismatches are the most common error; they show as a red bar on upload.
- **Processing:** files are processed hourly and stay "Pending" on the Activity tab until done. A file rejected during processing gets a red icon there. Processed advancements are recorded automatically.
- **Editing files:** the article tells users not to edit the vendor's file by hand, but to fix the data in the vendor's program and export again.

### File layout reported by a community project 📚

hexapax/scout-quest (no license; facts only) describes the Scoutbook Plus advancement import file as pipe-delimited (`|`) with 11 columns in this order:

`Unit`, `BSA Member ID`, `First Name`, `Middle Name`, `Last Name`, `Advancement Type`, `Advancement`, `Version`, `Date Completed`, `Approved`, `Awarded`

It also reports a limit of 500 records per file and that only completed items are accepted. This layout has not been checked against a real vendor file. Its columns match the camp import's row fields below one for one (`Unit` ↔ Charter Name), so it may describe either import, or both.

## Summer-camp merit badge import 📦

### Upload

```
POST /advancements/v2/organization/{organizationGuid}/meritBadges/importFile
Content-Type: multipart/form-data

file=<the CSV file>
comment=<optional note, default "Imported from csv file on {date}">
meritBadgeRequirements=true|false
completeMeritBadges=true|false
leaderApproveMeritBadges=true|false
```

The three switches control what is brought in ("Only the items switched on below will be brought into Scoutbook Plus"):

| Switch | Effect |
|---|---|
| `meritBadgeRequirements` | Import requirement completions |
| `completeMeritBadges` | Mark whole badges complete |
| `leaderApproveMeritBadges` | Also leader-approve |

- **Combination rule:** with leader approval on, only one of the other two may be on.
- **The comment:** it is attached to every imported item.

### Lifecycle

| Step | Call | Notes |
|---|---|---|
| 1. Upload | `POST …/meritBadges/importFile` | The file is validated in the background |
| 2. Poll status | `GET …/meritBadges/importFile` | Status record: see below |
| 3. Review rows | `GET …/meritBadges/requirements/importFile` | Parsed rows, each with any `errors` |
| 4a. Commit | `POST …/meritBadges/importFile/{importFileId}/start` | Starts the actual import |
| 4b. Cancel | `DELETE …/meritBadges/importFile/{importFileId}` | |

- **Status record fields:** `processStatus`, and `adminUserId` (who owns the in-progress import). The UI states are `needsReview`, `working`, `done`, `error` and `idle`.
- **Timing:** the UI shows "Total rows", "Uploaded", "Validated", "Processed" and "Result", and says processing may take up to 15 minutes.
- **One import per unit at a time.** If another person's import is running, the unit is locked ("Black Pug Upload Temporarily Disabled. Check back in 30 minutes."). A 403 response means the user may not import for this unit.
- **Old results expire:** a finished import counts as "expired" after a fixed number of days, and the panel returns to idle.

### Row fields (from the review and error log)

When rows have errors, the app can download an error log with these columns. The field names in the API response are in parentheses:

| Column | Field |
|---|---|
| Row | `rowNumber` |
| Charter Name | `charterName` |
| BSA Member ID | `bsaMemberId` |
| First Name / Middle Name / Last Name | `firstName`, `middleName`, `lastName` |
| Advancement Type | `advancementType` |
| Advancement | `advancement` |
| MB Version | `mbVersion` |
| Date Completed | `dateCompleted` |
| Approved | `approved` (boolean) |
| Awarded | `awarded` (boolean) |
| MB ID | `mbId` |
| MB Version ID | `mbVersionId` |
| MB Requirement ID | `mbReqId` |
| User ID | `userId` |
| Record ID | `id` |
| Errors | `errors` (text; empty when the row is fine) |

The columns suggest how rows are matched: the youth by BSA member ID and name, and the badge, version and requirement by name or number. The server resolves those to `mbId`, `mbVersionId` and `mbReqId`.

## Open questions

- **The exact camp CSV layout** (column names and order, requirement numbering, date format). The app sends the file unchanged, so it does not reveal them. The UI links to a help page at `https://tinyurl.com/2p97x4kj` for assistance. Ask a camp that exports Black Pug files for a sample, or the council for the specification, before generating files.
- **The vendor file format** (Troopmaster and Packmaster exports). Only the community report above; get a real vendor export to confirm the delimiter, date format and the values used for Advancement Type, Approved and Awarded.
- **Response bodies for upload and start.** Not observed.
