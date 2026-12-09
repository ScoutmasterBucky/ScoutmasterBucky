# Public response shapes

Generated from unauthenticated GET requests to `https://api.scouting.org` on 2026-12-08 ✔. Each block shows the **type** of every field, merged across all rows of the response; no values are shown.

How to read the types:

- `string(number)`, `string(bool)`: the value is a string that holds a number or `"True"`/`"False"`.
- `empty-string`: every row had `""`.
- `null`: every row had `null`.
- `"...N items"`: the array had N entries; the first entry's shape is shown and the shapes of the others were merged into it.

The public iCal feed (`text/calendar`) and the scoutconnect-api helpers are described in [calendar-activities-messages.md](calendar-activities-messages.md#public-ical-feeds-) and [other-areas.md](other-areas.md#council-and-location-services).

For what the endpoints mean, see [advancement-catalog.md](advancement-catalog.md) and [lookups.md](lookups.md).

## Advancement catalog

### `GET /advancements/v2/meritBadges?status=all`

HTTP 200.

```json
{
  "meritBadges": [
    {
      "id": "number",
      "categoryId": "number",
      "category": "string",
      "bsaNumber": "string(number)",
      "name": "string",
      "shortName": "string",
      "description": "string",
      "image": "string",
      "eagleRequired": "boolean",
      "centennial": "boolean",
      "dateCreated": "empty-string",
      "dateDiscontinued": "string",
      "lastUpdated": "string",
      "adminNotes": "string",
      "worksheetDOC": "empty-string",
      "worksheetPDF": "string",
      "bsaPamphletNumber": "string(number)",
      "bsaPamphletEdition": "string(number)",
      "bsaPamphletImage": "string",
      "bsaEmblemNumber": "empty-string",
      "bsaEmblemImage": "empty-string",
      "bsaRequirements": "string",
      "pageURL": "string",
      "searchKeywords": "string",
      "sku": "string(number)",
      "price": "string(number)",
      "priceLastUpdated": "string",
      "imageUrl50": "string",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "versions": [
        {
          "versionId": "string(number)",
          "version": "string(number)",
          "versionEffectiveDt": "string",
          "versionExpiryDt": "string",
          "expiredDate": "empty-string"
        },
        "...4 items"
      ]
    },
    "...150 items"
  ]
}
```

### `GET /advancements/v2/meritBadges/3`

HTTP 200.

```json
{
  "id": "number",
  "categoryId": "number",
  "category": "string",
  "bsaNumber": "string(number)",
  "name": "string",
  "shortName": "string",
  "description": "empty-string",
  "image": "string",
  "eagleRequired": "boolean",
  "centennial": "boolean",
  "dateCreated": "empty-string",
  "dateDiscontinued": "empty-string",
  "lastUpdated": "string",
  "adminNotes": "string",
  "worksheetDOC": "empty-string",
  "worksheetPDF": "string",
  "bsaPamphletNumber": "string(number)",
  "bsaPamphletEdition": "string(number)",
  "bsaPamphletImage": "string",
  "bsaEmblemNumber": "empty-string",
  "bsaEmblemImage": "empty-string",
  "bsaRequirements": "string",
  "pageURL": "string",
  "searchKeywords": "string",
  "sku": "string(number)",
  "price": "string(number)",
  "priceLastUpdated": "string",
  "imageUrl50": "string",
  "imageUrl100": "string",
  "imageUrl200": "string",
  "versions": [
    {
      "versionId": "string(number)",
      "version": "string(number)",
      "versionEffectiveDt": "string",
      "versionExpiryDt": "string",
      "expiredDate": "empty-string"
    },
    "...4 items"
  ]
}
```

### `GET /advancements/meritBadges`

HTTP 200.

```json
{
  "meritBadges": [
    {
      "id": "string(number)",
      "categoryId": "string(number)",
      "category": "string",
      "bsaNumber": "string(number)",
      "name": "string",
      "shortName": "string",
      "description": "string",
      "image": "string",
      "eagleRequired": "string(bool)",
      "centennial": "string(bool)",
      "dateCreated": "empty-string",
      "dateDiscontinued": "empty-string",
      "lastUpdated": "string",
      "adminNotes": "string",
      "worksheetDOC": "empty-string",
      "worksheetPDF": "string",
      "bsaPamphletNumber": "string(number)",
      "bsaPamphletEdition": "string(number)",
      "bsaPamphletImage": "string",
      "bsaEmblemNumber": "empty-string",
      "bsaEmblemImage": "empty-string",
      "bsaRequirements": "string",
      "pageURL": "string",
      "searchKeywords": "string",
      "sku": "string(number)",
      "price": "string(number)",
      "priceLastUpdated": "string",
      "imageUrl50": "string",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "versions": [
        {
          "versionId": "string(number)",
          "version": "string(number)",
          "versionEffectiveDt": "string",
          "versionExpiryDt": "empty-string",
          "expiredDate": "empty-string"
        },
        "...1 items"
      ]
    },
    "...143 items"
  ]
}
```

### `GET /advancements/meritBadges/3/requirements`

HTTP 200.

```json
{
  "meritBadgeId": "string(number)",
  "meritBadgeName": "string",
  "version": "string(number)",
  "versionId": "string(number)",
  "versionEffectiveDt": "string",
  "versionExpiryDt": "empty-string",
  "eagleRequired": "string(bool)",
  "imageUrl50": "string",
  "imageUrl100": "string",
  "imageUrl200": "string",
  "requirements": [
    {
      "id": "string(number)",
      "name": "string",
      "listNumber": "string(number)",
      "requirementNumber": "string",
      "sortOrder": "string(number)",
      "childrenRequired": "string(number)",
      "required": "string(bool)",
      "parentRequirementId": "string(number)",
      "daysRequired": "empty-string",
      "counselorApproval": "string(bool)",
      "footer": "empty-string"
    },
    "...22 items"
  ]
}
```

### `GET /advancements/v2/ranks`

HTTP 200.

```json
[
  {
    "id": "number",
    "name": "string",
    "short": "string",
    "reallyShort": "string",
    "level": "number",
    "image": "string",
    "programId": "number",
    "program": "string",
    "searchKeywords": "string",
    "lds": "boolean",
    "sku": "string(number)",
    "price": "number",
    "priceLastUpdated": "string",
    "scoutNet": "string",
    "versions": [
      {
        "versionId": "number",
        "version": "string(number)",
        "header": "string",
        "footer": "string",
        "adminNotes": "string",
        "proofReadDate": "string",
        "active": "boolean",
        "disabledOnQuickEntry": "boolean",
        "expiredDate": "string",
        "versionEffectiveDt": "string",
        "versionExpiryDt": "string",
        "imageUrl100": "string",
        "imageUrl200": "string",
        "imageUrl400": "string"
      },
      "...3 items"
    ]
  },
  "...22 items"
]
```

### `GET /advancements/v2/ranks/1`

HTTP 200.

```json
{
  "id": "number",
  "name": "string",
  "short": "string",
  "reallyShort": "string",
  "level": "number",
  "image": "string",
  "programId": "number",
  "program": "string",
  "searchKeywords": "string",
  "lds": "boolean",
  "sku": "string(number)",
  "price": "number",
  "priceLastUpdated": "string",
  "scoutNet": "string",
  "versions": [
    {
      "versionId": "number",
      "version": "string(number)",
      "header": "string",
      "footer": "string",
      "adminNotes": "string",
      "proofReadDate": "string",
      "active": "boolean",
      "expiredDate": "string",
      "disabledOnQuickEntry": "boolean",
      "versionEffectiveDt": "string",
      "versionExpiryDt": "string",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "imageUrl400": "string"
    },
    "...3 items"
  ]
}
```

### `GET /advancements/v2/ranks/1/requirements`

HTTP 200.

```json
{
  "rankInformation": {
    "name": "string",
    "rankId": "number",
    "version": "string(number)",
    "expiredDate": "empty-string",
    "versionEffectiveDt": "string",
    "versionExpiryDt": "empty-string",
    "short": "string",
    "reallyShort": "string",
    "level": "string(number)",
    "image": "string",
    "programId": "string(number)",
    "searchKeywords": "string",
    "lds": "string(bool)",
    "sku": "string(number)",
    "price": "string(number)",
    "priceLastUpdated": "string",
    "scoutNet": "string",
    "header": "string",
    "footer": "string",
    "adminNotes": "empty-string",
    "proofReadDate": "empty-string",
    "active": "string(bool)",
    "disabledOnQuickEntry": "string(bool)",
    "imageUrl100": "string",
    "imageUrl200": "string",
    "imageUrl400": "string"
  },
  "requirements": [
    {
      "id": "string(number)",
      "versionId": "string(number)",
      "name": "string",
      "short": "string",
      "listNumber": "string(number)",
      "requirementNumber": "string(number)",
      "sortOrder": "string(number)",
      "footer": "empty-string",
      "childrenRequired": "string(number)",
      "required": "string(bool)",
      "parentRequirementId": "string(number)",
      "videoExternalURLId": "empty-string",
      "previousRankRequired": "string(bool)",
      "monthsSinceLastRankRequired": "empty-string",
      "eagleMBRequired": "empty-string",
      "totalMBRequired": "empty-string",
      "serviceHoursRequired": "empty-string",
      "disabledOnQuickEntry": "string(bool)",
      "linkedAdventureId": "empty-string",
      "linkedAwardId": "empty-string",
      "linkedAdventure": {},
      "electiveAdventure": "boolean",
      "linkedElectiveAdventures": [],
      "requiresSSElective": "boolean",
      "ssElectives": []
    },
    "...20 items"
  ]
}
```

### `GET /advancements/ranks`

HTTP 200.

```json
{
  "ranks": [
    {
      "id": "string(number)",
      "name": "string",
      "short": "string",
      "reallyShort": "string",
      "level": "string(number)",
      "image": "string",
      "programId": "string(number)",
      "program": "string",
      "searchKeywords": "string",
      "lds": "string(bool)",
      "sku": "string(number)",
      "price": "string(number)",
      "priceLastUpdated": "string",
      "scoutNet": "string",
      "versionId": "string(number)",
      "version": "string(number)",
      "header": "string",
      "footer": "string",
      "adminNotes": "string",
      "proofReadDate": "empty-string",
      "active": "string(bool)",
      "expiredDate": "empty-string",
      "disabledOnQuickEntry": "string(bool)",
      "imageUrl50": "string",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "imageUrl400": "string"
    },
    "...21 items"
  ]
}
```

### `GET /advancements/ranks/1/requirements`

HTTP 200.

```json
{
  "rankInformation": {
    "rankId": "string(number)",
    "name": "string",
    "version": "string(number)",
    "short": "string",
    "reallyShort": "string",
    "level": "string(number)",
    "image": "string",
    "programId": "string(number)",
    "searchKeywords": "string",
    "lds": "string(bool)",
    "sku": "string(number)",
    "price": "string(number)",
    "priceLastUpdated": "string",
    "scoutNet": "string",
    "header": "string",
    "footer": "string",
    "adminNotes": "empty-string",
    "proofReadDate": "empty-string",
    "active": "string(bool)",
    "disabledOnQuickEntry": "string(bool)"
  },
  "requirements": [
    {
      "id": "string(number)",
      "versionId": "string(number)",
      "name": "string",
      "short": "string",
      "listNumber": "string",
      "requirementNumber": "string",
      "sortOrder": "string(number)",
      "footer": "empty-string",
      "childrenRequired": "string(number)",
      "required": "string(bool)",
      "parentRequirementId": "string(number)",
      "videoExternalURLId": "empty-string",
      "previousRankRequired": "string(bool)",
      "monthsSinceLastRankRequired": "empty-string",
      "eagleMBRequired": "empty-string",
      "totalMBRequired": "empty-string",
      "serviceHoursRequired": "empty-string",
      "disabledOnQuickEntry": "string(bool)",
      "linkedAdventureId": "empty-string",
      "linkedAwardId": "empty-string"
    },
    "...20 items"
  ]
}
```

### `GET /advancements/v2/adventures`

HTTP 200.

```json
{
  "adventures": [
    {
      "id": "number",
      "rankId": "number",
      "rank": "string",
      "name": "string",
      "nameShort": "string",
      "skuName": "string",
      "required": "boolean",
      "expiryDt": "null",
      "sortOrder": "number",
      "sku": "string(number)",
      "price": "number",
      "priceLastUpdated": "string",
      "scoutNet": "string(number)",
      "bsaExternalUrlId": "null",
      "pageUrl": "string",
      "searchKeywords": "null",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "imageUrl300": "string",
      "versions": [
        {
          "versionId": "number",
          "version": "number",
          "versionEffectiveDt": "string",
          "versionExpiryDt": "string",
          "isRequired": "boolean",
          "expiredDate": "string"
        },
        "...3 items"
      ]
    },
    "...148 items"
  ]
}
```

### `GET /advancements/adventures`

HTTP 200.

```json
{
  "adventures": [
    {
      "id": "number",
      "rankId": "number",
      "rank": "string",
      "name": "string",
      "nameShort": "string",
      "skuName": "string",
      "required": "boolean",
      "expiryDt": "null",
      "sortOrder": "number",
      "image": "string",
      "sku": "string(number)",
      "price": "number",
      "priceLastUpdated": "string",
      "scoutNet": "string(number)",
      "bsaExternalUrlId": "null",
      "pageUrl": "string",
      "searchKeywords": "null",
      "versionId": "number",
      "version": "number",
      "header": "null",
      "footer": "null",
      "adminNotes": "null",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "imageUrl300": "string"
    },
    "...301 items"
  ]
}
```

### `GET /advancements/adventures/4/requirements`

HTTP 200.

```json
{
  "adventureId": "number",
  "rankId": "number",
  "rank": "string",
  "name": "string",
  "nameShort": "string",
  "skuName": "string",
  "required": "boolean",
  "sortOrder": "number",
  "sku": "string(number)",
  "price": "number",
  "priceLastUpdated": "string",
  "scoutNet": "string(number)",
  "bsaExternalUrlId": "null",
  "pageUrl": "string",
  "searchKeywords": "null",
  "versionId": "number",
  "version": "number",
  "versionEffectiveDt": "string",
  "versionExpiryDt": "null",
  "header": "null",
  "footer": "null",
  "adminNotes": "null",
  "image": "string",
  "imageUrl100": "string",
  "imageUrl200": "string",
  "imageUrl300": "string",
  "requirements": [
    {
      "id": "number",
      "versionId": "number",
      "listNumber": "string(number)",
      "number": "string(number)",
      "name": "string",
      "nameShort": "string",
      "sortOrder": "number",
      "footer": "null",
      "childrenRequired": "null",
      "required": "boolean",
      "parentRequirementId": "null",
      "mappingId": "null",
      "newRequirementId": "null",
      "oldRequirementId1": "null",
      "oldRequirementId2": "null"
    },
    "...5 items"
  ]
}
```

### `GET /advancements/awards`

HTTP 200.

```json
{
  "awards": [
    {
      "id": "string(number)",
      "name": "string",
      "short": "string",
      "category": "string",
      "itemNumber": "string(number)",
      "rankId": "string(number)",
      "rank": "string",
      "image": "string",
      "imageSmall": "empty-string",
      "sku": "string(number)",
      "skuName": "string",
      "price": "string(number)",
      "priceLastupdated": "string",
      "adultAward": "string(bool)",
      "adminNotes": "string",
      "unitTypeId": "string(number)",
      "program": "string",
      "unitType": "string",
      "scoutNet": "string(number)",
      "showOnEvents": "string(bool)",
      "showOnQuickEntry": "string(bool)",
      "activeDate": "empty-string",
      "expiredDate": "empty-string",
      "imageUrl100": "string",
      "imageUrl200": "string",
      "imageUrl300": "string",
      "imageUrl400": "string",
      "versions": [
        {
          "awardVersionId": "number",
          "version": "string(number)",
          "rankId": "null",
          "rank": "null",
          "expiredDate": "string",
          "versionEffectiveDt": "string",
          "versionExpiryDt": "string",
          "image": "null"
        },
        "...1 items"
      ]
    },
    "...352 items"
  ]
}
```

### `GET /advancements/awards/1`

HTTP 200.

```json
{
  "id": "string(number)",
  "name": "string",
  "short": "string",
  "category": "empty-string",
  "itemNumber": "empty-string",
  "rankId": "empty-string",
  "rank": "empty-string",
  "image": "null",
  "imageSmall": "empty-string",
  "sku": "empty-string",
  "skuName": "string",
  "price": "string(number)",
  "priceLastUpdated": "null",
  "adultAward": "string(bool)",
  "adminNotes": "string",
  "unitTypeId": "empty-string",
  "unitType": "null",
  "scoutNet": "empty-string",
  "showOnEvents": "string(bool)",
  "showOnQuickEntry": "string(bool)",
  "activeDate": "null",
  "expiredDate": "null",
  "imageUrl100": "empty-string",
  "imageUrl200": "empty-string",
  "imageUrl300": "empty-string",
  "imageUrl400": "empty-string",
  "versions": [
    {
      "awardVersionId": "number",
      "version": "string(number)",
      "rankId": "null",
      "rank": "null",
      "expiredDate": "string",
      "versionEffectiveDt": "string",
      "versionExpiryDt": "string",
      "image": "null"
    },
    "...1 items"
  ]
}
```

### `GET /advancements/awards/1/requirements`

HTTP 200.

```json
{
  "awardId": "string(number)",
  "awardName": "string",
  "awardVersionId": "number",
  "version": "string(number)",
  "versionExpiredDate": "string",
  "versionEffectiveDt": "string",
  "versionExpiryDt": "string",
  "versionImage": "empty-string",
  "image": "empty-string",
  "imageUrl100": "empty-string",
  "imageUrl200": "empty-string",
  "imageUrl300": "empty-string",
  "imageUrl400": "empty-string",
  "requirements": []
}
```

### `GET /advancements/ssElectives`

HTTP 200.

```json
[
  {
    "ssElectiveId": "number",
    "ssName": "string",
    "imageUrl050": "string",
    "imageUrl100": "string",
    "imageUrl200": "string",
    "imageUrl300": "string",
    "imageUrl400": "string",
    "expireDate": "empty-string",
    "unitTypeId": "number",
    "rankId": "null",
    "createdOn": "string",
    "createdBy": "string",
    "modifiedOn": "string",
    "modifiedBy": "string",
    "versions": [
      {
        "ssVersionId": "number",
        "ssElectiveId": "number",
        "version": "number",
        "expireDate": "string",
        "header": "empty-string",
        "footer": "empty-string",
        "adminNotes": "empty-string",
        "createdOn": "string",
        "createdBy": "string",
        "modifiedOn": "string",
        "modifiedBy": "string",
        "versionEffectiveDt": "string",
        "versionExpiryDt": "string"
      },
      "...4 items"
    ]
  },
  "...15 items"
]
```

### `GET /advancements/v2/adventures/1`

HTTP 200.

```json
{
  "id": "number",
  "rankId": "number",
  "rank": "string",
  "name": "string",
  "nameShort": "string",
  "skuName": "string",
  "required": "boolean",
  "sortOrder": "number",
  "sku": "string(number)",
  "price": "number",
  "priceLastUpdated": "string",
  "scoutNet": "string(number)",
  "bsaExternalUrlId": "null",
  "pageUrl": "string",
  "searchKeywords": "null",
  "imageUrl100": "string",
  "imageUrl200": "string",
  "imageUrl300": "string",
  "versions": [
    {
      "versionId": "number",
      "version": "number",
      "versionEffectiveDt": "string",
      "versionExpiryDt": "string",
      "expiredDate": "string"
    },
    "...2 items"
  ]
}
```

### `GET /advancements/v2/ssElectives/1`

HTTP 200.

```json
{
  "ssElectiveId": "number",
  "ssName": "string",
  "imageUrl050": "string",
  "imageUrl100": "string",
  "imageUrl200": "string",
  "imageUrl300": "string",
  "imageUrl400": "string",
  "expireDate": "empty-string",
  "unitTypeId": "number",
  "rankId": "null",
  "createdOn": "string",
  "createdBy": "string",
  "modifiedOn": "string",
  "modifiedBy": "string",
  "versions": [
    {
      "ssVersionId": "number",
      "ssElectiveId": "number",
      "version": "number",
      "expireDate": "string",
      "header": "empty-string",
      "footer": "empty-string",
      "adminNotes": "empty-string",
      "createdOn": "string",
      "createdBy": "string",
      "modifiedOn": "string",
      "modifiedBy": "string",
      "versionEffectiveDt": "string",
      "versionExpiryDt": "string"
    },
    "...4 items"
  ]
}
```

### `GET /advancements/ranks/1`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "short": "string",
    "reallyShort": "string",
    "level": "string(number)",
    "image": "string",
    "programId": "string(number)",
    "program": "string",
    "searchKeywords": "string",
    "lds": "string(bool)",
    "sku": "string(number)",
    "price": "string(number)",
    "priceLastUpdated": "string",
    "scoutNet": "string",
    "versionId": "string(number)",
    "version": "string(number)",
    "header": "string",
    "footer": "string",
    "adminNotes": "string",
    "proofReadDate": "string",
    "active": "string(bool)",
    "expiredDate": "empty-string",
    "disabledOnQuickEntry": "string(bool)",
    "imageUrl50": "string",
    "imageUrl100": "string",
    "imageUrl200": "string",
    "imageUrl400": "string"
  },
  "...3 items"
]
```

## Organizations

### `GET /organizations/v2/zip/10001/council`

HTTP 200.

```json
{
  "councilClass": "string(number)",
  "councilName": "string",
  "councilNumber": "string(number)",
  "zipCode": "string(number)",
  "previousCouncilNumber": "empty-string",
  "primaryAddress": {
    "address1": "string",
    "address2": "string",
    "address3": "empty-string",
    "city": "string",
    "county": "string",
    "zipCode": "string(number)",
    "zipCodeEx": "string(number)",
    "state": "string",
    "country": "string"
  },
  "primaryPhone": {
    "country": "string",
    "countryCode": "empty-string",
    "areaCode": "string(number)",
    "prefix": "string(number)",
    "lineNumber": "string(number)",
    "extension": "empty-string"
  },
  "primaryEmail": {
    "email": "empty-string"
  }
}
```

## Lookups

### `GET /lookups/advancements/akelaMeritBadges`

HTTP 200.

```json
[
  {
    "id": "number",
    "short": "string",
    "long": "string",
    "effectiveDt": "string",
    "expiryDt": "string",
    "akImage": "null",
    "scoutbookId": "number",
    "sbImage": "string"
  },
  "...230 items"
]
```

### `GET /lookups/advancements/meritBadgeCategories`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string"
  },
  "...14 items"
]
```

### `GET /lookups/advancements/ranks`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "level": "string(number)",
    "programId": "string(number)",
    "programName": "string",
    "unitType": "string"
  },
  "...23 items"
]
```

### `GET /lookups/advancements/positions`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "minAge": "string(number)",
    "maxAge": "string(number)",
    "isAdultPosition": "string(bool)",
    "isLeadershipPosition": "string(bool)",
    "positionCode": "string",
    "isUnitPosition": "string(bool)",
    "isDistrictPosition": "string(bool)",
    "isCouncilPosition": "string(bool)",
    "isTerritoryPosition": "null",
    "isNationalPosition": "string(bool)",
    "isRetired": "string(bool)",
    "akelaSkPositionCd": "string",
    "akelaPositionId": "string(number)",
    "isKey3": "string(bool)",
    "unitTypes": [
      {
        "image": "string",
        "unitTypeId": "string(number)"
      },
      "...1 items"
    ]
  },
  "...295 items"
]
```

### `GET /lookups/advancements/youthLeadershipPositions`

HTTP 200.

```json
[
  {
    "id": "number",
    "name": "string",
    "minAge": "number",
    "maxAge": "number",
    "positionCode": "null",
    "isUnitPosition": "boolean",
    "isDistrictPosition": "boolean",
    "isCouncilPosition": "boolean",
    "isTerritoryPosition": "boolean",
    "isNationalPosition": "boolean",
    "akelaSkPositionCd": "null",
    "akelaPositionId": "number",
    "isKey3": "boolean",
    "unitTypes": [
      {
        "image": "string",
        "unitTypeId": "number"
      },
      "...1 items"
    ]
  },
  "...82 items"
]
```

### `GET /lookups/person/positions`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "short": "string",
    "code": "string(number)",
    "typeCode": "string",
    "key3": "boolean",
    "plus3": "boolean",
    "organizationTypeId": "string(number)",
    "organizationType": "string",
    "packPosition": "boolean",
    "troopPosition": "boolean",
    "teamPosition": "boolean",
    "crewPosition": "boolean",
    "shipPosition": "boolean",
    "explorerPosition": "boolean",
    "stemPosition": "boolean",
    "paidRegistrationRequired": "boolean",
    "isAdult": "boolean",
    "cbcRequired": "boolean",
    "extendedAccessEligible": "string",
    "directContact": "boolean",
    "effectiveDate": "string",
    "expiryDate": "string",
    "functionalPositionFlag": "boolean"
  },
  "...764 items"
]
```

### `GET /lookups/advancements/calendarEventTypes`

HTTP 200.

```json
[
  {
    "id": "number",
    "name": "string",
    "shortCode": "string",
    "pack": "boolean",
    "den": "boolean",
    "troop": "boolean",
    "patrol": "boolean",
    "crew": "boolean",
    "ship": "boolean",
    "post": "boolean",
    "club": "boolean",
    "lab": "boolean",
    "effectiveDt": "string",
    "expiryDt": "string"
  },
  "...26 items"
]
```

### `GET /lookups/advancements/activityTypes`

HTTP 200.

```json
[
  {
    "id": "number",
    "description": "string"
  },
  "...5 items"
]
```

### `GET /lookups/advancements/activityCategories`

HTTP 200.

```json
[
  {
    "id": "number",
    "name": "string",
    "description": "string",
    "actTypeId": "number",
    "effectiveDt": "string",
    "expiryDt": "string"
  },
  "...51 items"
]
```

### `GET /lookups/advancements/swimmingClassification`

HTTP 200.

```json
[
  {
    "id": "number",
    "name": "string",
    "short": "string",
    "effectiveDt": "string",
    "expiryDt": "null"
  },
  "...3 items"
]
```

### `GET /lookups/person/relationshipTypes`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "gender": "string"
  },
  "...57 items"
]
```

### `GET /lookups/person/grades`

HTTP 200.

```json
[
  {
    "id": "number",
    "gradeName": "string",
    "displayOrder": "number"
  },
  "...15 items"
]
```

### `GET /lookups/registrations/applicationStatus`

HTTP 200.

```json
[
  {
    "id": "number",
    "applicationStatusCode": "number",
    "systemStatus": "string",
    "applicantStatus": "string",
    "applicationStatusDescription": "string",
    "dashboardStatus": "string",
    "waitingOnApplicant": "boolean",
    "effectiveDt": "string",
    "expiryDt": "empty-string",
    "applicationNoteText": "empty-string"
  },
  "...11 items"
]
```

### `GET /lookups/trainings/courses`

HTTP 200.

```json
[
  {
    "programId": "number",
    "programName": "string",
    "courseId": "number",
    "courseName": "string",
    "courseTypeId": "number",
    "courseType": "string",
    "courseDescription": "string",
    "numMonths": "number",
    "effectiveDt": "string",
    "expiryDt": "empty-string",
    "createdBy": "string",
    "createdDt": "string",
    "lastModifiedBy": "string",
    "lastModifiedDt": "string",
    "isDelete": "null",
    "isYrEndExpire": "boolean",
    "numSeasons": "null",
    "courseUri": "string"
  },
  "...243 items"
]
```

### `GET /lookups/organizations/unitTypes`

HTTP 200.

```json
[
  {
    "id": "string(number)",
    "name": "string",
    "short": "string"
  },
  "...10 items"
]
```

### `GET /lookups/person/schools?name=lincoln`

HTTP 200.

```json
[
  {
    "zip": "string(number)",
    "address": "string",
    "city": "string",
    "phone": "string(number)",
    "district": "string",
    "name": "string",
    "typeId": "number",
    "stateCode": "string",
    "id": "number"
  },
  "...631 items"
]
```

## Other lookups (field names only)

These were fetched too, but only their field names were recorded.

| Path | Rows | Fields |
|---|---|---|
| `/lookups/address/countries` | 247 | `name`, `short`, `id` |
| `/lookups/address/states` | 63 | `name`, `short`, `id` |
| `/lookups/advancements/activityCollaborativeOrganizations` | 48 | `id`, `name`, `isBSA` |
| `/lookups/advancements/unitTimezone` | 108 | `timezoneCode` |
| `/lookups/communications/communicationTypes` | 19 | `id`, `classificationId`, `name`, `short`, `doNotDisplay` |
| `/lookups/communications/mobilePhoneCarrier` | 21 | `id`, `name`, `short`, `effectiveDt`, `expiryDt` |
| `/lookups/communications/phoneCountryCodes` | 231 | `name`, `short`, `id` |
| `/lookups/organizations/units/specialInterestTypes` | 296 | `id`, `name`, `code`, `isComingSoonUnit` |
| `/lookups/person/ethnicities` | 9 | `id`, `name`, `short` |
| `/lookups/person/genders` | 2 | `id`, `name`, `short` |
| `/lookups/person/nameSuffixes` | 14 | `id`, `name`, `short` |
| `/lookups/person/titlePrefixes` | 5 | `id`, `name`, `short` |
| `/lookups/registrations/renewalOptoutReasons` | 6 | `id`, `name`, `description`, `effectiveDt`, `expiryDt`, `createdBy`, `createdDt`, `lastModifiedBy`, `lastModifiedDt` |
| `/lookups/address/addressTypes` | 7 | `id`, `name`, `short` |
| `/lookups/advancements/unitTypes` | 8 | `id`, `name`, `short`, `minAge`, `maxAge`, `subUnitType`, `unitCode` |
| `/lookups/alumni/affinityGroups` | 34 | `id`, `name`, `logo`, `effectiveDt`, `expiryDt`, `createdBy`, `createdDt`, `lastModifiedBy`, `lastModifiedDt` |
| `/lookups/alumni/alumniMembershipLevels` | 4 | `id`, `name`, `short`, `typeId` |
| `/lookups/alumni/councilAffiliations` | 224 | `organizationGuid`, `councilLong`, `councilNumber`, `sKCouncilId`, `address1`, `address2`, `address3`, `city`, `state`, `county`, `zip5`, `zip4`, `effectiveDt`, `expiryDt`, `fKOrganizationBusinessMonthId`, `hQCity`, `classification` |
| `/lookups/alumni/localAwards` | 60 | `id`, `name`, `effectiveDt`, `expiryDt`, `createdBy`, `createdDt`, `lastModifiedBy`, `lastModifiedDt` |
| `/lookups/alumni/nesaMembershipLevels` | 2 | `id`, `name`, `short`, `typeId` |
| `/lookups/alumni/scoutingAssociations` | 11 | `id`, `name`, `logo`, `effectiveDt`, `expiryDt`, `createdBy`, `createdDt`, `lastModifiedBy`, `lastModifiedDt` |
| `/lookups/alumni/subscriptionTopics` | 50 | `id`, `topic`, `parentTopicId`, `parentTopic`, `effectiveDt`, `expiryDt` |
| `/lookups/commissioners/visitTypes` | 8 | `visitTypeId`, `visitTypeName`, `visitTypeCode` |
| `/lookups/communications/classifications` | 4 | `id`, `name` |
| `/lookups/communications/socialMedia` | 5 | `id`, `short`, `name` |
| `/lookups/leads/heardAbouts` | 12 | `id`, `heardAboutName`, `positionNumber`, `effectiveDate`, `expiryDate` |
| `/lookups/leads/leadSources` | 5 | `id`, `leadSourceName`, `leadSourceDescription`, `positionNumber`, `effectiveDate`, `expiryDate` |
| `/lookups/leads/leadStatuses` | 7 | `id`, `leadStatusCode`, `systemStatus`, `dashboardStatus`, `leadStatusDescription`, `leadNoteText`, `effectiveDate`, `expiryDate` |
| `/lookups/organizations/communityOrganizations/categories` | 16 | `id`, `name`, `short` |
| `/lookups/organizations/communityOrganizations/types` | 181 | `id`, `name`, `short` |
| `/lookups/organizations/positions` | 516 | `positionId`, `positionShort`, `positionLong`, `isPaidRegistration`, `relationshipType`, `skPositionTypeCd`, `isKey3`, `isPlus3`, `skPositionCd`, `functionalPosition`, `relationshipTypeId`, `isDirectContact`, `isAdult`, `isYouth`, `isCBCRequired`, `isDisplayed`, `isExtendedAccess` |
| `/lookups/organizations/types` | 8 | `id`, `name` |
| `/lookups/organizations/unitAffiliations` | 49 | `affiliateOrganizationId`, `organizationGuid`, `affiliateName`, `effectiveDt`, `expiryDt`, `createdDt`, `createdBy`, `lastModifiedDt`, `lastModifiedBy` |
| `/lookups/organizations/units/programs` | 8 | `id`, `name` |
| `/lookups/organizations/unitTypeProgram` | 14 | `unitTypeId`, `unitType`, `program`, `programId`, `businessLine` |
| `/lookups/person/concentrations` | 10 | `id`, `name` |
| `/lookups/person/councilRequirements` | 232 | `id`, `councilId`, `name`, `description`, `effectiveDt`, `expiryDt`, `createdDt`, `createdBy`, `lastModifiedDt`, `lastModifiedBy` |
| `/lookups/person/employers` | 1613 | `id`, `name` |
| `/lookups/person/handicaps` | 9 | `id`, `short`, `name` |
| `/lookups/person/industries` | 450 | `id`, `name` |
| `/lookups/person/maritalStatuses` | 8 | `id`, `short`, `name` |
| `/lookups/person/occupations` | 463 | `id`, `name`, `typeId` |
| `/lookups/person/occupationTypes` | 24 | `id`, `name`, `short` |
| `/lookups/person/persongrades` | 15 | `id`, `name`, `short`, `gradeName`, `displayOrder` |
| `/lookups/person/reciprocalRelationships` | 75 | `id`, `relationship`, `relationshipTypeId`, `gender`, `reciprocalRelationship`, `reciprocalRelationshipTypeId`, `reciprocalGender` |
| `/lookups/person/religions` | 32 | `id`, `short`, `name` |
| `/lookups/person/specialNeeds` | 6 | `id`, `short`, `name` |
| `/lookups/person/titleSuffixes` | 8 | `id`, `name`, `short` |
| `/lookups/productPricing` | 591 | `id`, `feeStructureCode`, `productPricingTermSku`, `productPricingLong`, `organizationGuid`, `productPricingTermGuid`, `productPricingTerm`, `termFee` |
| `/lookups/registrations/applicantQuestions` | 6 | `id`, `questionText`, `noteTitle`, `displayOrder`, `effectiveDt`, `expiryDt`, `isRequired` |
| `/lookups/registrations/applicationTypes` | 12 | `id`, `applicationName`, `applicationDescription`, `effectiveDate`, `expiryDate` |
| `/lookups/registrations/bsaOrderType` | 5 | `bsaOrderTypeId`, `bsaOrderTypeName`, `bsaOrderTypeDescription`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/cbcVendors` | 12 | `id`, `name`, `description`, `isPreferredFlag`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/orderSource` | 2 | `orderSourceId`, `orderSourceName`, `orderSourceDescription`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/paymentTypes` | 4 | `name`, `short`, `id` |
| `/lookups/registrations/promoAmountTypes` | 2 | `id`, `name`, `description`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/promoProductPrograms` | 4 | `id`, `name`, `description`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/promoProductTypes` | 8 | `id`, `name`, `description`, `fkFeeStructureCode`, `applySequence`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/reassignReasons` | 9 | `id`, `reassignReasonName`, `positionNumber`, `isLead`, `isApplication`, `effectiveDt`, `expiryDt` |
| `/lookups/registrations/statuses` | 7 | `id`, `name`, `short` |
| `/lookups/trainings/allTrainingCourses` | 607 | `courseId`, `courseName`, `courseTypeId`, `courseType`, `courseDescription`, `numMonths`, `numSeasons`, `isYearEndExpire`, `courseUrl`, `effectiveDt`, `expiryDt`, `createdBy`, `createdDt`, `lastModifiedBy`, `lastModifiedDt` |
| `/lookups/userAccounts/securityQuestions` | 4 | `sequence`, `short`, `typeId`, `id`, `text` |
