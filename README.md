# ScoutmasterBucky.com Web Site


## Building

First, get the prerequisites.

    npm install

Next, you simply run the `build` script.

    npm run build

Live server.

    npm run start

The live server shows the merit badge history photos from this computer's copy
of the filestore (the shared folder served as filestore.scoutmasterbucky.com). It
looks for `C:/filestore`, then `~/filestore`. If the copy is somewhere else, set
`FILESTORE_DIR` to its folder, either in the shell or in a `.env` file at the top
of the repository (it is not committed).

    FILESTORE_DIR=/mnt/shared/filestore


## Events

Event files can have the following metadata.

* `host` - The person or organization putting on the event. This will show up above the date in the banner.
* `title` - The name of the event. Shows up below the date in the banner and is the text of the link in the calendar.
* `subtitle` - Additional description line. Shown as the second line in the calendar.
* `eventDateStart` - When the event starts. Appears in the header.
* `eventDateEnd` - When the event starts. Appears in the header.
* `multipleDays` - If this spans multiple days, set this to `true` to show the both dates in the header.
* `hideTimes` - When set to `true`, only shows the event dates.
* `borderColor` - When `online` is true, defaults to gold. When `meritBadge` is true, defaults to green. Otherwise defaults to black.
* `bannerDateColor` - Defaults to black.
* `location` - Array of strings for the location of the event.
* `meritBadge` - If `true`, uses the merit badge event colors and template. This is for a Scoutmaster Bucky merit badge event, not an outside event.
* `online` - If `true`, uses the online event colors and template. This is for a Scoutmaster Bucky online event, not an outside event.
* `onSaleDate` - If set, this will show "Tickets go on sale MMMM D, YYYY" as long as that day is in the future.
* `eventBriteEventId` - For the generation of the registration link. Used for online events only.
* `registrationLink` - When there is a link to a registration page, set this property and a "Register Here" button will automatically be added to the end.
* `icon` - Image to show in association in the event card.
* `hidden` - True if the event should be hidden.


## Merit Badge Requirements

Merit badge requirements are stored in `src/data/merit-badges/*/requirements.yaml`. These are the requirements scouting.org shows, which are the official ones. `bun download-updates.ts merit-badges` saves each scouting.org page as `BADGE.html.orig`, and `src/data/merit-badges/z-integrate-updates` rebuilds `requirements.yaml` from any page that changed.

Every version Scoutbook has, from the Scouting America API, is stored beside it as `requirements-YEAR.yaml`, and the same download writes them. That includes the latest Scoutbook version, even though scouting.org shows the same version: the two are maintained separately and don't always match. `versions.yaml` lists each version's effective and expiration dates from the API. The page shows only years, such as "In effect from 2010 - 2024" or "In effect from 2025 - present", and a version always starts in its own year, because the API's effective date is often months earlier (October 2024 for most 2025 versions).

The merit badge page shows `requirements.yaml` as "Current Scouts BSA requirements", and a drop-down switches to each "YEAR Scoutbook Version". Picking one puts it in the address as `?year=2025`, so a refresh or a shared link shows the same version.

Each `requirements-YEAR.yaml` starts with a line like this:

    # AUTO: Generated from Scouting America API version 464, hash 0123456789ab

The hash is of the generated text. The next download leaves a file alone while the API's text still has the same hash, so hand edits stay until the requirements change upstream. When they do, the file is regenerated and the download says to review it with `git diff`. Comments at the top that don't start with `# AUTO:` are kept.

Each requirements file is a list of these types of items - let's call them "Requirement List
Items":

* Detail
* Requirement


### Detail

Adds text between requirements that look like just another paragraph. Useful
for separators, headings, and additional information that isn't a requirement.

```
- detail: true
  text: |-
      This is HTML content. You can <b>bold</b> or do other HTML-related things.
```

Properties:

* `detail`: Must be `true`
* `text`: HTML to display


### Requirement

Lists a requirement, which may have child requirements.

```
- requirement: 1
  text: |-
      Do <b>ONE</b> of the following:
```

Shows this one requirement.

```
- requirement: 2
  text: |-
      Showing how to use children
  children:
      - requirement: a
        text: |-
            Children can be requirements or any other type of object allowed at
            the top-level of the file, such as a note or callout.
      - requirement: b
        text: |-
            Children can have their own children.
        children:
            - detail: true
              text: |-
                  This message is for "requirement 2 b"
      - detail: true
        text: |-
            A note for "requirement 2"
```

This illustrates how notes and children can be added. Children can be any type
of "Requirement List Item."

Merit badge requirements can also have resources associated with them.

```
- requirement: 3
  text: |-
      This requirement has resources.
  resources:
      - href: https://youtu.be/dQw4w9WgXcQ
        text: Video on how to do the requirement
        type: video
      - href: https://en.wikipedia.org/wiki/Merit_badge
        text: Wikipedia article on merit badges
        type: website
```

Requirement types that are currently accepted are pdf, podcast, video, website, and website with videos.

Properties:

* `children`: Optional, list of "Requirement List Items"
* `requirement`: The number or letter of the requirement
* `resources`: Optional, list of resources to display
* `text`: HTML to display


Data Validation
---------------

YAML files and JSON data are both vetted against a schema to ensure proper parsing and that there's no structural errors. When it does not validate, an error message can be seen. Here is the top of a sample error.

```
Error: Error in data file: merit-badges/bird-study/index.md
    /4/children/0: must have required property 'requirement'
    /4/children/0: must have required property 'detail'
    /4/children/0: must match exactly one schema in oneOf
```

There are two important things to notice. First, this indicates that this is for the Bird Study merit badge. Most likely that means the error applies to `requirements.yaml` that builds the merit badge. The second important thing is the `/4/children/0` part. It will tell you how far the parsing worked until it found an error.

Programmers start counting at 0. Sorry. That's just the way it is, but it is an important thing to remember when counting. When looking at the Bird Study requirements file, we will look for the **sixth** item in the list. The number displayed in the error comes from a library and it's not easy to just increment it by one for human consumption.

* First item (index 0) is requirement 1
* Second item (index 1) is requirement 2
* Third item (index 2) is requirement 3
* Fourth item (index 3) is requirement 4
* Fifth item (index 4) is requirement 5

That requirement has children, and the first item (number 0) in that list has a problem. In my example it turned out that I had a typo in a property name.

This doesn't tell you how to fix it, but does help find and locate the errors.


Merit Badges from the Scouting America API
------------------------------------------

`./download-merit-badge-api.ts` (run with Bun) downloads every merit badge from api.scouting.org, every version of its requirements, and its 200px image. No login is needed. Files go to `download/scouting-api/`, which git ignores:

* `merit-badges-all.json` - the full badge list, <https://api.scouting.org/advancements/v2/meritBadges?status=all>
* `merit-badges/<id>/` - `badge.json`, one `<year>-v<versionId>.json` per requirements version, and `<id>_200.png`
* `versions.json` - every known version ID and the badge it belongs to
* `report.md` - a table of every badge and version, plus anything odd the scan found

After downloading, it looks for things the API will serve but does not list: badge IDs missing from the list, and version IDs missing from the sequence (plus a few past the highest one). Version IDs are one sequence for all merit badges, so no two badges share one, and the only way to find where a missing ID belongs is to try it against every badge. The first scan makes about 11,000 small requests (around 10 minutes). Gaps below the highest known ID that no badge accepts are remembered in `scan-cache.json`, so later runs only retry the IDs past the highest one (`--lookahead`, about 3,750 requests); `--rescan` checks everything again. Run with `--help` for the other options.
