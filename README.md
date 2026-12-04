# Staff Clock-In Portal (front end)

React + TypeScript + Vite + Chakra UI v3. Staff sign in with their Active Directory username and
password, then tap **Clock in**. Admins also get a dashboard to view, search and export clock-in
records and to grant or remove the admin role. The real backend (ASP.NET Core) is wired in; the MSW mock API is
still available as an opt-in demo.

| Route | Who | What |
|---|---|---|
| `/login` | everyone | AD username + password |
| `/clock-in` | signed in | Clock in; admins see an **Admin dashboard** button |
| `/admin/attendance` | admins | Read-only attendance table: search, date range, sort, pagination, **Export CSV** |
| `/admin/staff` | admins | Staff list with **Make admin** / **Remove admin** |

Times are shown in West Africa Time (`Africa/Lagos`) whatever the device time zone is.

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Mocks are **off by default**. To use them set `VITE_USE_MOCKS=true` in `.env`; otherwise run the
backend on port 5080 (Vite proxies API calls to it). Open http://localhost:5173. With mocks on, any non-empty username and password signs in, and a
username that isn't in the seeded data is created as an **admin** so you can open the dashboard
straight away. Seeded data: 42 staff (3 admins) and about 60 days of weekday clock-ins.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck (`tsc -b`) and production build |
| `npm run preview` | Serve the production build |
| `npm run lint` | Lint with oxlint |

## Mock switches (dev only)

Add `?mock=<name>` to any URL, e.g. `http://localhost:5173/admin/attendance?mock=offsite`. The
choice is kept for the browser tab and an orange banner shows it (click **Clear**, or use
`?mock=none`, to reset).

| Switch | Effect |
|---|---|
| `badlogin` | `401 INVALID_CREDENTIALS` on login |
| `locked` | `423 ACCOUNT_LOCKED` on login |
| `ratelimited` | `429 TOO_MANY_ATTEMPTS` on login |
| `nostaff` | `403 STAFF_NOT_FOUND` on `/me` (shown on Login after sign-in) |
| `offsite` | `403 NOT_ON_OFFICE_NETWORK` on clock-in **and** all admin endpoints |
| `already` | Already clocked in today (status view) |
| `error` | `500` on clock-in and admin endpoints |
| `employee` | `/me` returns only `["employee"]` (no admin button; `/admin` redirects) |
| `forbidden` | Admin endpoints return `403 FORBIDDEN` (lost-admin flow: toast, then `/clock-in`) |
| `lastadmin` | Removing an admin returns `409 LAST_ADMIN` |
| `exportfail` | The CSV export returns `500` |
| `empty` | Admin lists return no results |

Mock sessions and clock-ins are stored in `localStorage` (clear site data to reset). Role changes
are kept in memory and reset on a full page reload.

## Pointing at the real API

In `.env`:

```
VITE_USE_MOCKS=false
VITE_API_BASE_URL=https://your-api.example.com
```

Restart the dev server. See [docs/BACKEND_HANDOFF.md](docs/BACKEND_HANDOFF.md) for the full
contract, what the backend must enforce, CORS/cookie requirements, the CSV format and every
`// BACKEND:` marker.

## Layout

```
src/api/         fetch client, types (contract), endpoint wrappers; the only code that calls fetch
src/auth/        authService, session context/provider (user, roles, isAdmin), route guards
src/mocks/       MSW handlers, seeded data, in-memory staff store, ?mock= switches
src/pages/       LoginPage, ClockInPage, admin/ (layout, Attendance tab, Staff tab)
src/components/  shared UI; admin/ holds the tables, filters, export button and role dialog
src/hooks/       URL query state, debounce, search box
src/lib/         username, time (WAT) and download helpers (pure functions)
src/theme/       Chakra system, toaster, provider
```
