# Backend handoff: Staff Clock-In portal

> **Update:** the backend now exists. This document is the original proposed contract. What was
> actually built (AD via the channel API, superadmin role, browser recovery, device checks, account
> status) is in [BACKEND_IMPLEMENTATION.md](BACKEND_IMPLEMENTATION.md); where the two differ, that file wins.

The front end is complete and runs end to end against MSW mocks. This document tells you
what the real API must do. Read this plus `src/api/types.ts` and `src/mocks/handlers.ts`;
you should not need to read any component.

- **Contract source of truth:** `src/api/types.ts` (types) and `src/api/auth.ts`, `attendance.ts`, `admin.ts` (paths).
- **Executable spec:** `src/mocks/handlers.ts` returns exactly the statuses and bodies below (seeded data in `src/mocks/data.ts`).
- The contract is a **proposal**. If you change a path or shape, update only `src/api/` and `types.ts` (open item 4).
- **Offices are out of scope for now** (open item 8): no office field, filter or column anywhere. Every allowed network counts as "the office".

## 1. Roles

- Every user has the role `employee`. Some also have `admin`. `GET /me` returns `roles: ("employee" | "admin")[]`.
- The front end uses roles **only to show or hide UI and to guard routes**. **You must enforce the admin role on every `/admin/*` endpoint**: hiding UI is not security.
- Every staff record gets the `employee` role by default.
- How `admin` is stored, and who gets it first (the **first admin must be seeded**), are backend decisions. Document whatever you choose.

## 2. Time zone

- The UI shows everything in **West Africa Time (`Africa/Lagos`)**, whatever the viewer's device says.
- All timestamps on the wire are **ISO 8601 UTC**.
- `from` / `to` on the admin endpoints are **`YYYY-MM-DD` calendar dates in WAT, both inclusive**. Store UTC and filter by WAT day boundaries: `from` starts at 00:00 WAT, `to` ends at 24:00 WAT (the mock does this in `filterAttendance`).
- "One clock-in per day" means per WAT calendar day.

## 3. Endpoints

All requests use `credentials: "include"` and JSON. Error body for every non-2xx: `{ "code": string, "message": string }`. The front end switches on `code`, never `message`. Any `401` sends the user back to Login.

### Employee endpoints

| Method | Path | Success | Errors | Drives |
|---|---|---|---|---|
| POST | `/auth/login` | `204`, sets session cookie | `401 INVALID_CREDENTIALS`, `423 ACCOUNT_LOCKED`, `429 TOO_MANY_ATTEMPTS`, `403 STAFF_NOT_FOUND` | Login form and its error messages |
| POST | `/auth/logout` | `204`, clears cookie | none | "Sign out" |
| GET | `/me` | `200 { id, firstName, lastName, email, roles }` | `401`, `403 STAFF_NOT_FOUND` | Greeting, role-based UI, startup session check (also called right after login) |
| GET | `/attendance/today` | `200 { clockedIn: boolean, clockedInAt?: string }` | `401` | Clock-In: button view vs status view |
| POST | `/attendance/clock-in` | `201 { clockedInAt }` | `401`, `403 NOT_ON_OFFICE_NETWORK`, `409 ALREADY_CLOCKED_IN { clockedInAt }` | Clock-In button, toast, status view |

- **`POST /auth/login`** body: `{ "username": "firstName.lastName", "password": "..." }`. No domain; you add it. Return the same `401 INVALID_CREDENTIALS` for an unknown account and a wrong password so usernames cannot be enumerated.
- **`GET /me`** doubles as the startup probe: a `401` there simply means "not signed in".
- **`POST /attendance/clock-in`** takes **no body**; you capture device info yourself (section 5). `clockedInAt` is the authoritative time.
- **`409 ALREADY_CLOCKED_IN`** must carry `clockedInAt` at the **top level of the body** next to `code`/`message`. The front end shows the status view from it (not an error).

### Admin endpoints

All require the **`admin` role** and the **office network**. Every one can also return `401`, `403 FORBIDDEN` (not an admin) and `403 NOT_ON_OFFICE_NETWORK`. Apply the checks in this order: 401, office network, admin role.

| Method | Path | Query / body | Success | Extra errors |
|---|---|---|---|---|
| GET | `/admin/attendance` | `q?`, `from`, `to`, `page` (1-based), `pageSize` (25), `sort` (`clockedInAt:desc` \| `clockedInAt:asc` \| `name:asc` \| `name:desc`) | `200 Paginated<AttendanceRecord>` | `400 INVALID_RANGE` |
| GET | `/admin/attendance/export` | `q?`, `from`, `to` | `200 text/csv` + `Content-Disposition: attachment; filename="attendance_<from>_to_<to>.csv"` | `400 RANGE_REQUIRED`, `400 RANGE_TOO_LARGE` |
| GET | `/admin/staff` | `q?`, `page`, `pageSize` | `200 Paginated<StaffMember>` | none |
| PUT | `/admin/staff/:id/roles/admin` | none | `204` (grants admin) | `404 STAFF_NOT_FOUND` |
| DELETE | `/admin/staff/:id/roles/admin` | none | `204` (removes admin) | `404 STAFF_NOT_FOUND`, `409 LAST_ADMIN` |

Shared shapes (see `src/api/types.ts`):

```ts
type AttendanceRecord = {
  id: string                  // DB-generated record ID
  employee: { id: string; name: string; username: string }
  clockedInAt: string         // ISO 8601 UTC
  device: { ip: string; machineName: string | null }
}
type StaffMember = { id: string; name: string; username: string; roles: ("employee" | "admin")[] }
type Paginated<T> = { items: T[]; page: number; pageSize: number; total: number }
```

- **`GET /admin/attendance`**: `from` and `to` are required; a missing/invalid date or `from > to` is `400 INVALID_RANGE`. Default sort is `clockedInAt:desc`. For equal names the mock breaks ties newest-first.
- **Search (`q`)**: attendance matches name, username, **exact** record ID, IP address and machine name. Staff matches name and username. The front end debounces and sends it server-side.
- **Pagination** is server-side, 25 rows per page (the front end always sends `pageSize=25`).
- **Export**: same filters as the list, but **every page**, newest first.
  - `from` and `to` are required (`400 RANGE_REQUIRED`) and the span may be at most **1 year** (`400 RANGE_TOO_LARGE`). The front end treats 366 inclusive days as the limit.
  - Set `Content-Disposition` with the file name. If the API is on another origin, add it to `Access-Control-Expose-Headers`, otherwise the front end falls back to `attendance_<from>_to_<to>.csv`.
  - CSV columns, in this order: `ID, Name, Username, Date (WAT), Time (WAT), Timestamp (ISO UTC), IP, Machine name, User agent`. The mock writes `Date` as `YYYY-MM-DD` and `Time` as 24-hour `HH:mm`; quote any cell containing a comma, quote or newline.
  - Auditing exports (who, what range, when) is recommended; the backend decides.
- **Role changes**: `409 LAST_ADMIN` when removing the last remaining admin. The UI hides "Remove admin" on your own row, but the API should still protect itself.

## 4. What the backend must enforce

1. **Office network check on clock-in and on every `/admin/*` endpoint**, returning `403 NOT_ON_OFFICE_NETWORK`. The browser can't reliably see its public IP. *(Open item 3: does the existing API already do this, and with what error?)*
2. **One clock-in per staff member per day (WAT)**; a repeat returns `409 ALREADY_CLOCKED_IN` with the existing record.
3. **Map the AD account to a staff record** (`objectGUID` or `sAMAccountName`); `403 STAFF_NOT_FOUND` if none.
4. **The `admin` role on every `/admin/*` endpoint** (`403 FORBIDDEN` otherwise). The front end's checks are cosmetic.
5. **Never allow the last admin to be removed** (`409 LAST_ADMIN`).

## 5. Device info captured at clock-in

The front end sends nothing for this; the backend records it.

- **IP:** from the request. If a proxy or load balancer sits in front of the API, read the real client IP from `X-Forwarded-For` (trusting only known proxies), or every record will show the proxy's IP.
- **Machine name:** reverse DNS lookup of the IP. Domain-joined bank computers usually resolve; personal phones and tablets usually won't, so store `null` when there is no result. Browsers cannot read the machine name, so the front end can't supply it.
- **User agent:** store the raw `User-Agent` header too (it is a CSV column).

## 6. Active Directory login

- Verify credentials with an **LDAPS bind (port 636)** using the user's own credentials.
- Build the bind identity from `firstName.lastName`: UPN `firstName.lastName@greenwichbankgroup.com` or `DOMAIN\firstName.lastName`. *(Open item 5.)*
- *(Open item 1: IT must confirm on-prem domain controllers are reachable over LDAPS. If the company is cloud-only, only `src/auth/`, `src/api/client.ts` and the Login screen change.)*
- *(Open item 6: usernames like `firstName.lastName2` or hyphenated surnames; the field already accepts them. Open item 2: device binding is undecided.)*

## 7. Security requirements

- **Brute-force protection:** rate limit **per username and per IP** (`429 TOO_MANY_ATTEMPTS`). AD lockout alone lets an attacker lock staff out.
- **Session cookie:** `HttpOnly; Secure; SameSite=Lax` (or `Strict` if the app and API share a site). Long-lived; the front end never sees a token.
- **Never log passwords or request bodies** for `/auth/login`.
- **CORS:** allow exactly the app's origin (no `*`) with `Access-Control-Allow-Credentials: true`, and expose `Content-Disposition` via `Access-Control-Expose-Headers`. Same-origin hosting avoids CORS.
- **HTTPS only** for the site and the API (`Secure` cookies require it).

## 8. Environment variables

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the company API, no trailing slash. Empty = same origin. |
| `VITE_USE_MOCKS` | `true` = MSW mocks, `false` = real API. Unset defaults to `true` in `npm run dev` and `false` in production builds. |
| `VITE_EMAIL_DOMAIN` | Display only: username field suffix, and the domain stripped from a pasted email. |

**Turning off the mocks:** set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL=https://<your api>` in `.env`, then restart `npm run dev` (or rebuild). No code change.

## 9. `BACKEND:` and `TODO(open-item-N)` markers

Refresh with `grep -rnE "BACKEND:|TODO\(open-item" src`. Line numbers were correct when written.

| File:line | What it needs |
|---|---|
| `src/api/auth.ts:12` | `POST /auth/login` → `204` + cookie |
| `src/api/auth.ts:23` | `POST /auth/logout` → `204` |
| `src/api/auth.ts:31` | `GET /me` → `200 { id, firstName, lastName, email, roles }` |
| `src/api/attendance.ts:10` | `GET /attendance/today` → `200 { clockedIn, clockedInAt? }` |
| `src/api/attendance.ts:19` | `POST /attendance/clock-in` → `201 { clockedInAt }`, no request body |
| `src/api/admin.ts:21` | `GET /admin/attendance` list |
| `src/api/admin.ts:34` | `GET /admin/attendance/export` CSV |
| `src/api/admin.ts:44` | `GET /admin/staff` list |
| `src/api/admin.ts:53,62` | `PUT` / `DELETE /admin/staff/:id/roles/admin` |
| `src/api/client.ts:122` | Any `401` returns the user to Login |
| `src/api/client.ts:160` | Expose `Content-Disposition` via CORS for the export file name |
| `src/auth/authService.ts:32,34,43` | Login, `/me` (incl. `STAFF_NOT_FOUND`), logout |
| `src/config/env.ts:17` | `VITE_API_BASE_URL` points at the real API |
| `src/pages/ClockInPage.tsx:71,96` | Today and clock-in calls |
| `src/pages/ClockInPage.tsx:108` | 409 body must include `clockedInAt` at top level |
| `src/pages/ClockInPage.tsx:114` | `403 NOT_ON_OFFICE_NETWORK` from the server-side network check |
| `src/pages/admin/AdminLayout.tsx:45` | `403 NOT_ON_OFFICE_NETWORK` on any admin endpoint replaces the dashboard |
| `src/pages/admin/AdminLayout.tsx:51` | `403 FORBIDDEN` = not (or no longer) an admin |
| `src/components/admin/ExportButton.tsx:59` | Export call and `Content-Disposition` |
| `src/components/admin/RoleChangeDialog.tsx:62` | Role change calls and `409 LAST_ADMIN` |
| `src/mocks/handlers.ts` | Reference implementation of everything above (`adminGate` shows the check order) |

Open items: 1 `authService.ts:8`, 2 `authService.ts:29`, 3 `ClockInPage.tsx:112`, 4 `types.ts:7`,
5 `authService.ts:31`, 6 `lib/username.ts:6`, 7 `components/AuthLayout.tsx:8`, 8 `types.ts:12`.
