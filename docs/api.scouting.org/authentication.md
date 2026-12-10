# Authentication

Almost every non-catalog call needs a JSON Web Token (JWT) issued by `auth.scouting.org`. This page covers how the official web app obtains, sends, refreshes and loses that token, and what the open-source clients do instead.

## Summary

| Step | Request | Notes |
|---|---|---|
| Log in | `POST https://auth.scouting.org/api/users/{username}/authenticate` | Body `{password, recaptchaToken}`; the web app also solves an invisible reCAPTCHA. Returns the JWT. |
| Use | Any `https://api.scouting.org` call | Header `Authorization: bearer <jwt>` |
| Refresh | `GET https://auth.scouting.org/api/users/auth/refresh` | Sends the current token and the auth cookie |
| Log out | `GET https://auth.scouting.org/api/users/logout` | Clears the auth cookie |

## The login call 📦📚

```
POST https://auth.scouting.org/api/users/{username}/authenticate
Accept: application/json; version = 2
Content-Type: application/json

{"password": "…", "recaptchaToken": "…"}
```

- `{username}` is the my.scouting.org username, URL-encoded.
- The web app sends the request with `credentials: "include"`, so the browser stores whatever cookie auth.scouting.org sets. The refresh call uses that cookie later.
- The web app counts the login as successful only when the status is 200 **and** the body has no `errors` member.
- **reCAPTCHA:** the web app includes a Google invisible reCAPTCHA token (config key `GOOGLE_RECAPTCHA_INVI_SITE_KEY`). betterScoutlook sends only `{password}`, and mmarseglia's script sends `password` form-encoded to `my.scouting.org/api/users/{username}/authenticate`. Both are reported to work, so the server may not require reCAPTCHA for every client. This was not tested. Never automate around a CAPTCHA.
- **Response (📚, from betterScoutlook and mmarseglia):** the token is in `token`. Clients also check `access_token` and `account.token`. Identity fields such as `personGuid`, `userId` and `memberId` appear at the top level or under `account`. The web app stores the whole response in `localStorage` under the key `LOGIN_DATA`, adding a session-expiry time.
- **Google sign-in:** the web app also supports Google sign-in (`GET /api/users/auth/social`, config key `GOOGLE_SIGN_IN_CLIENT_ID`). scouts-cli does not reimplement any of this. It opens the real site in a browser and reads `LOGIN_DATA.token` from `localStorage` after the person signs in.

### The auth host is strict about `Accept` ✔ verified

`auth.scouting.org` rejects requests whose `Accept` header lacks a version parameter. The header must match `^(.*;\s?)?version\s?=\s?\d$`. Without it the server answers:

```json
{"message":"Invalid request","code":"client_41","errors":[{"message":"\"value\" … fails to match the required pattern: /^(.*;\\s?)?version\\s?=\\s?\\d$/","source":"headers","path":"accept"}]}
```

The web app uses `application/json; version = 2` for login and `application/json; version = 1` for refresh, masquerade and social sign-in.

## Other auth endpoints 📦

All on `https://auth.scouting.org`, all with `credentials: "include"`:

| Method | Path | Headers | Purpose |
|---|---|---|---|
| GET | `/api/users/auth/refresh` | `Accept: …version = 1`, `Authorization: bearer <jwt>` | Refresh the session. The app calls it to extend the session. |
| GET | `/api/users/self_A1A1A1A1-B2B2-C3C3-D4D4-E5E5E5E5E5E5/sessions/current` | same | Older refresh endpoint. The GUID is a literal placeholder in the app's code, not a real person; scouts-cli writes it as `self_{personGuid}`. |
| GET | `/api/users/{memberId}/sessions/masquerade` | same | Impersonate another member. Support staff only. |
| GET | `/api/users/auth/social` | same | Finish Google sign-in |
| GET | `/api/users/logout` | JSON accept/content type | End the session |

Without a token, refresh returns 401 ✔ verified:

```json
{"message":"Missing authentication","errors":[{"strategy":"Bearer","message":"Bad or expired token"}]}
```

The older `sessions/current` endpoint lists more accepted strategies in its 401 body: `simple-jwt-token-header`, `simple-jwt-token-form` and `Bearer`. That suggests the server also accepts the token in a form field. Unknown paths return `{"message":"Not Found","code":"system_4","errors":[]}`. These error formats differ from those of `api.scouting.org`.

## The JWT

Claims as documented by mmarseglia/scouting-api (📚):

| Claim | Meaning |
|---|---|
| `uid` | numeric **userId** of the signed-in person |
| `mid` | **memberId** (string) |
| `pgu` | **personGuid** |
| `ugu` | user GUID |
| `user` | username |
| `scope` | e.g. `["bsa-core"]` |
| `stk` | session security key |
| `amr` | authentication methods, e.g. `["st"]` |
| `orig.uri`, `dest.uri` | origin host, and the hosts the token is meant for |
| `aud` | `"bsa"` |
| `iss` | `"login-api"` |
| `sub`, `jti`, `iat`, `exp` | standard JWT claims |

- **Lifetime:** about 8 hours, from the sample's `exp − iat` of 28800 s and scouts-cli's documentation.
- **Decoding:** clients only base64url-decode the payload to read `uid`, `mid` and `pgu`. No client verifies the signature.
- **How the app reacts to a bad token:** it clears the stored token when the API answers 401 with either of these bodies:
  - `{"errorCode":"C401","errorDesc":"Revoked token"}`
  - `{"errorCode":"M401","errorDesc":"Wrong JWT Signature"}`
- **Missing token:** answered with `{"errorCode":"M401","message":"Unauthorized","errorDesc":"Missing JWT Token"}` ✔ verified.

## Headers sent to api.scouting.org 📦

The web app's two HTTP clients both send:

| Header | Value | Required? |
|---|---|---|
| `Authorization` | `bearer <jwt>` (one client capitalizes `Bearer`) | Yes, except for public endpoints |
| `Accept` | `application/json`; some calls ask for `application/json; version = 2` | Recommended |
| `Content-Type` | `application/json`, or the browser's multipart type for file uploads | For bodies |
| `x-esb-url` | base64 of the current page URL, e.g. `btoa("https://advancements.scouting.org/roster")` | Unknown. scouts-cli always sends it, betterScoutlook never does, and both work. It appears to be for gateway analytics. |

Notes:

- **Cookies:** requests to `/organizations/*` are sent without credentials; the rest are sent with them. The open-source clients send no cookies at all and still work, so the JWT is the real credential.
- **Service worker:** inside the browser, the app routes calls through a same-origin path, `/apis/esb/...`. That path is handled by a service worker and adds an `x-target-url` header. Direct clients should ignore this and call `https://api.scouting.org` themselves.

## CORS ✔ verified

| Host | Allowed origin | Details |
|---|---|---|
| `api.scouting.org` | `https://advancements.scouting.org` only | `Access-Control-Allow-Origin: https://advancements.scouting.org` with `Access-Control-Allow-Credentials: true`. Exposed headers: `x-correlation-id`, `x-esb-build`, `x-esb-host`. Preflight allows `authorization`, `content-type` and `x-esb-url`, and caches for 30 s. |
| `auth.scouting.org` | `https://advancements.scouting.org` only | Preflight from advancements gets 204 with `POST` allowed. Preflight from another origin gets 400. |

- A request from any other origin, such as `https://scoutmasterbucky.com` or a `null` origin, gets no `Access-Control-Allow-Origin` header.
- So a web page on another site cannot read API responses, public or not. [building-tools.md](building-tools.md) covers the workarounds.

## Roles, permissions and choosing a unit

The token identifies the person, not a unit. Each call names the unit itself, through `{organizationGuid}` in the path or body, and the server checks the person's positions in that unit.

- **What units can this person act for?** 📚
  - `GET /persons/v2/{userId}/personprofile` returns `organizationPositions[]`: each entry has the organization GUID, name, number, unit type, program and positions.
  - `GET /persons/{personGuid}/roleTypes?includeParentRoles=true&includeScoutbookRoles=true` returns an array of role entries ✔. Each has `roleId`, `role` (the position name, such as `"Merit Badge Counselor"` or `"Committee Member"`), `effectiveDate`, `expireDate`, `organizationGuid`, `organizationName`, `organizationNumber`, `organizationType`, `programType`, `charterOrgName`, `councilguid`, and `roleTypes[]` of `{roleType}` permission objects such as `{"roleType": "Council Registered"}`.
    - **Each role appears twice** for the same `organizationGuid` (seen 2026-12-10): a Scoutbook copy with `sbRoleId`, empty dates, a lowercase `organizationType` (`"councils"`, `"units"`) and the plain organization name; and a registration copy with `status`, real `effectiveDate`/`expireDate`, a capitalized `organizationType` and the organization number added to the name (`"Example Council 123"`). Merge them by `organizationGuid` before listing a person's registrations.
    - Unit roles from Scoutbook's own permissions (such as "Calendar Editor" or "MBC List") and alumni or parent entries are in the same list. A parent entry has `dateStarted`, `dateEnded` and `roleTypes: [{"roleType": "Parent"}]` instead of the usual fields.
  - `GET /persons/{personGuid}/myScout` returns a parent's linked youth and their units.
  - `GET /persons/v2/{personGuid}/toolkits` returns the organizations and tools the person may open (📚 dlaporte).
- **Permission failures:** a call without the right position returns 403. The app shows a generic "not authorized" message for any `errorCode` matching `.403`, such as `C403` or `M403`.
- **Restrictions seen in the web app** 📦:
  - Only council registrar tools can add merit badges to a counselor's profile.
  - District and council advancement administrators can assign counselor badges only when searching by district or council.
- **GUID suffix:** betterScoutlook strips anything after a `*` in organization GUIDs it receives, which suggests some responses carry a `*…` suffix (📚).

## What the open-source clients do

| Client | How it gets a token | Notes |
|---|---|---|
| scouts-cli (MIT) | Opens advancements.scouting.org in a real Chrome profile and reads `localStorage.LOGIN_DATA.token`. Fallback: paste a token copied from DevTools. | Caches the token with `exp` and logs in again when it expires. No refresh. |
| betterScoutlook (GPL-3.0) | `POST auth…/authenticate` with `{password}`, plus `Origin` and `Referer` set to advancements.scouting.org | Keeps the token in memory only. |
| mmarseglia (Apache-2.0) | `POST my.scouting.org/api/users/{username}/authenticate`, form-encoded | Shell script |

The betterScoutlook author reports that logins kept working after an account was suspended. Do not rely on authentication alone to decide whether someone is still an active leader.

### What other community projects report 📚

A wider GitHub search (2026-12-08; see [sources.md](sources.md#other-public-projects)) found about a dozen more projects that sign in. Their code and notes add these points. None were tested here, because testing needs a password.

- **The my.scouting.org sign-in is broken.** Two projects (hexapax/scout-quest, kbenfield-716ths/SPIVY-Scouts) say `POST https://my.scouting.org/api/users/{username}/authenticate` has returned 503 since about March 2026. Use `auth.scouting.org`. The mmarseglia script and older projects still point at my.scouting.org.
- **The `Accept` version is strict on the auth host:** no version, or one other than 1 or 2, gives 400; the wrong one of the two gives 410 on sign-in and 404 on refresh (scouting-commons). Extra spaces in the header (`version = 2`) are accepted.
- **A form-encoded password works** as well as JSON (dannon/scoutbook-exploration).
- **Error bodies:** a validation error is `{message, code, errors[{message, source, path}]}` (for example a password shorter than 8 characters). A refused sign-in is 403 `{message, code: "idp-106", errors: ["SSOAuthentication"]}`; projects report that `idp-106` also appears when sign-in is throttled.
- **Throttling and account flags:** SPIVY-Scouts sends a fixed User-Agent and tries exactly once, because repeated attempts with changing headers got their account flagged. A tool must never retry a failed sign-in in a loop.
- **reCAPTCHA:** the advancements.scouting.org sign-in page has a reCAPTCHA v2 checkbox. Projects that need a session for longer either have a person sign in once in a real browser profile and reuse it (hexapax reuses the cookies for about 30 days) or copy the token from a signed-in browser. Do not try to get around the CAPTCHA.
- **Token lifetime:** most projects see about 8 hours. hexapax reports 30 to 60 minutes and treats any 401 as "expired".
- **Refresh:** `GET https://auth.scouting.org/api/users/auth/refresh` with `Accept: application/json; version=1` and the bearer token (or the `token` cookie) returns a new 8-hour token with `grantType: "credentials-bsa-jwt"`. The old token keeps working and the `sessionToken` does not change (scouting-commons). Only one project (DJRickyB/scoutmaster) refreshes, and only after a 401.
- **Login response fields** (scouting-commons): `token`, `sessionToken` (64 hex characters), `personGuid`, `userGuid`, `account{username, userId}`, `membership{memberId, email}`, `profile{…}`, `hasMasqueradeRole`, `grantType: "password-myst"`, `isMfaSignedUp` and `mfaDeliveryMethods`. It also sets `token` and `SessionToken` cookies on `.scouting.org`. The `sessionToken` is what the older report engines accept (see [other-areas.md](other-areas.md#report-engines)).
- **Multi-factor sign-in** exists: scouting-commons lists `/api/users/mfa/send-code`, `/validate`, `/signup` and `/signup-confirmation` on auth.scouting.org. A tool that signs in with a password must expect an MFA step for some accounts.
