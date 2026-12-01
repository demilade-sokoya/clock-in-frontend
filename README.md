# Staff Clock-In Portal (front end)

React + TypeScript + Vite + Chakra UI v3. Staff sign in with their Active Directory username and
password, then tap **Clock in**. Two screens: Login (`/login`) and Clock-In (`/clock-in`).
Front end only: the API is mocked with MSW until the backend is wired up.

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173. With mocks on, any non-empty username and password signs in.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck (`tsc -b`) and production build |
| `npm run preview` | Serve the production build |
| `npm run lint` | Lint with oxlint |

## Mock switches (dev only)

Add `?mock=<name>` to any URL, e.g. `http://localhost:5173/login?mock=locked`. The choice is kept
for the browser tab until you load another one; use `?mock=none` to reset.

| Switch | Effect |
|---|---|
| `badlogin` | `401 INVALID_CREDENTIALS` on login |
| `locked` | `423 ACCOUNT_LOCKED` on login |
| `ratelimited` | `429 TOO_MANY_ATTEMPTS` on login |
| `nostaff` | `403 STAFF_NOT_FOUND` on `/me` (shown on Login after sign-in) |
| `offsite` | `403 NOT_ON_OFFICE_NETWORK` on clock-in |
| `already` | Already clocked in today (status view) |
| `error` | `500` on clock-in |

Mock sessions and clock-ins are stored in `localStorage`; clear site data to reset.

## Pointing at the real API

In `.env`:

```
VITE_USE_MOCKS=false
VITE_API_BASE_URL=https://your-api.example.com
```

Restart the dev server. See [docs/BACKEND_HANDOFF.md](docs/BACKEND_HANDOFF.md) for the full
contract, what the backend must enforce, CORS/cookie requirements, and every `// BACKEND:` marker.

## Layout

```
src/api/      fetch client, types (contract), endpoint wrappers; the only code that calls fetch
src/auth/     authService, session context/provider, route guard
src/mocks/    MSW handlers + ?mock= switches (executable contract)
src/pages/    LoginPage, ClockInPage
src/lib/      username and time helpers (pure functions)
src/theme/    Chakra system, toaster, provider
```
