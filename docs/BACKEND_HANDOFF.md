# Backend handoff: Staff Clock-In portal

The front end is complete and runs end to end against MSW mocks. This document tells you
what the real API must do. Read this plus `src/api/types.ts` and `src/mocks/handlers.ts`;
you should not need to read any component.

- **Contract source of truth:** `src/api/types.ts` (types) and `src/api/auth.ts` / `src/api/attendance.ts` (paths).
- **Executable spec:** `src/mocks/handlers.ts` returns exactly the statuses and bodies below.
- The contract is a **proposal**. If you change a path or shape, update only `src/api/` and `types.ts` (open item 4).

## 1. Endpoints

All requests use `credentials: "include"` and JSON. All timestamps are ISO 8601 UTC.
Error body for every non-2xx: `{ "code": string, "message": string }`. The front end switches on `code`, never `message`.
Any `401` from an authenticated call sends the user back to Login.

| Method | Path | Success | Errors | Drives |
|---|---|---|---|---|
| POST | `/auth/login` | `204`, sets session cookie | `401 INVALID_CREDENTIALS`, `423 ACCOUNT_LOCKED`, `429 TOO_MANY_ATTEMPTS`, `403 STAFF_NOT_FOUND` | Login: submit and its error messages |
| POST | `/auth/logout` | `204`, clears cookie | none | Clock-In: "Sign out" link |
| GET | `/me` | `200 { id, firstName, lastName, email }` | `401`, `403 STAFF_NOT_FOUND` | Greeting name; startup session check; also called right after login |
| GET | `/attendance/today` | `200 { clockedIn: boolean, clockedInAt?: string, office?: { id, name } }` | `401` | Clock-In: chooses button view vs status view |
| POST | `/attendance/clock-in` | `201 { clockedInAt, office: { id, name } }` | `401`, `403 NOT_ON_OFFICE_NETWORK`, `409 ALREADY_CLOCKED_IN { clockedInAt, office }` | Clock-In: button, toast, status view |

Details:

- **`POST /auth/login`** body: `{ "username": "firstName.lastName", "password": "..." }`. The username has **no domain**; you add it.
  Login error messages shown to users are identical for an unknown account and a wrong password. **Return the same `401 INVALID_CREDENTIALS` for both** so usernames cannot be enumerated.
- **`GET /me`** is also the startup probe: a `401` there simply means "not signed in" and shows Login. A `403 STAFF_NOT_FOUND` after login shows "Your account isn't set up for clock-in."
- **`POST /attendance/clock-in`** takes no body. The server decides the time (`clockedInAt` is authoritative; the browser clock is never sent).
- **`409 ALREADY_CLOCKED_IN`** must carry `clockedInAt` and `office` at the **top level of the body** next to `code`/`message`. The front end shows the status view from them (it is not an error).
- Error codes the client recognises: `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, `TOO_MANY_ATTEMPTS`, `STAFF_NOT_FOUND`, `NOT_ON_OFFICE_NETWORK`, `ALREADY_CLOCKED_IN`, `UNAUTHENTICATED`. Anything else is shown as "Something went wrong."

## 2. What the backend must enforce

1. **Office network check (server-side).** There are **multiple offices, each with its own IP range**. Compare the caller's public IP (mind your proxy/`X-Forwarded-For` trust settings) to the office ranges; if none match return `403 NOT_ON_OFFICE_NETWORK`. The browser cannot reliably know its public IP. *(Open item 3: does the existing API already do this, and with what error?)*
2. **One clock-in per staff member per day.** A repeat request returns `409 ALREADY_CLOCKED_IN` with the existing record. Define "day" in the office's time zone and tell the front end team if it is not UTC-based.
3. **Record the office on every clock-in** and return it as `office: { id, name }`.
4. **Map the AD account to a staff record.** Use `objectGUID` (stable) or `sAMAccountName`. If there is no staff record return `403 STAFF_NOT_FOUND` (from login and/or `/me`).

## 3. Active Directory login

- Verify credentials with an **LDAPS bind (port 636)** using the user's own credentials.
- Build the bind identity from `firstName.lastName`: either UPN `firstName.lastName@greenwichbankgroup.com` or `DOMAIN\firstName.lastName`. *(Open item 5: which one AD expects. The front end only sends the bare username, so this lives in one place on your side.)*
- *(Open item 1: IT must confirm on-prem domain controllers are reachable over LDAPS. If the company is cloud-only, the sign-in mechanism changes; only `src/auth/`, `src/api/client.ts` and the Login screen are affected.)*
- *(Open item 6: usernames like `firstName.lastName2` or hyphenated surnames. The field accepts them already.)*
- *(Open item 2: device binding is undecided.)*

## 4. Security requirements

- **Brute-force protection:** rate limit **per username and per IP** (return `429 TOO_MANY_ATTEMPTS`). Relying on AD lockout alone lets an attacker lock staff out.
- **Session cookie:** `HttpOnly; Secure; SameSite=Lax` (use `Strict` if the app and API share a site). Long-lived; the front end never sees a token.
- **Never log passwords or request bodies** for `/auth/login`.
- **CORS:** if the API is on a different origin, allow exactly the app's origin (no `*`) and send `Access-Control-Allow-Credentials: true`, with credentialed requests and `Content-Type` allowed. Same-origin hosting avoids CORS.
- **HTTPS only** for both the site and the API (`Secure` cookies require it).

## 5. Environment variables

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the company API, no trailing slash. Empty = same origin. |
| `VITE_USE_MOCKS` | `true` = MSW mocks, `false` = real API. Unset defaults to `true` in `npm run dev` and `false` in production builds. |
| `VITE_EMAIL_DOMAIN` | Display only: username field suffix, and the domain stripped from a pasted email. |

**Turning off the mocks:** set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL=https://<your api>` in `.env`, then restart `npm run dev` (or rebuild). No code change.

## 6. `BACKEND:` and `TODO(open-item-N)` markers

Refresh the list with `grep -rnE "BACKEND:|TODO\(open-item" src`. Line numbers below were correct at the time of writing.

| File:line | What it needs |
|---|---|
| `src/api/auth.ts:12` | `POST /auth/login { username, password }` → `204` + cookie |
| `src/api/auth.ts:23` | `POST /auth/logout` → `204` |
| `src/api/auth.ts:31` | `GET /me` → `200 { id, firstName, lastName, email }` |
| `src/api/attendance.ts:10` | `GET /attendance/today` → `200 { clockedIn, clockedInAt?, office? }` |
| `src/api/attendance.ts:19` | `POST /attendance/clock-in` → `201 { clockedInAt, office }` |
| `src/api/client.ts:111` | Any `401` returns the user to Login |
| `src/auth/authService.ts:32` | Login call and cookie |
| `src/auth/authService.ts:34` | `/me` after login; `403 STAFF_NOT_FOUND` when no staff record |
| `src/auth/authService.ts:43` | Logout |
| `src/config/env.ts:17` | `VITE_API_BASE_URL` points at the real API |
| `src/pages/ClockInPage.tsx:64` | `GET /attendance/today` |
| `src/pages/ClockInPage.tsx:89` | `POST /attendance/clock-in` |
| `src/pages/ClockInPage.tsx:101` | 409 body must include `clockedInAt` and `office` at top level |
| `src/pages/ClockInPage.tsx:107` | `403 NOT_ON_OFFICE_NETWORK` from the server-side IP check |
| `src/mocks/handlers.ts:47,63,70,95,103` | Mock equivalents of the above (reference implementation) |

Open items: 1 `authService.ts:8`, 2 `authService.ts:29`, 3 `ClockInPage.tsx:105`, 4 `types.ts:7`,
5 `authService.ts:31`, 6 `lib/username.ts:6`, 7 `components/AuthLayout.tsx:8`.
