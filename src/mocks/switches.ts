/**
 * mocks/switches.ts — dev-only `?mock=` scenario switches.
 *
 * Open the app with e.g. `/?mock=offsite` to force a state without a backend.
 * The value is saved in sessionStorage so it survives in-app navigation (React Router
 * drops the query string) and reloads, until you open another `?mock=` URL or `?mock=none`.
 *
 * Supported:
 *   badlogin | locked | ratelimited | nostaff   (login / me)
 *   offsite   403 NOT_ON_OFFICE_NETWORK on clock-in AND every admin endpoint
 *   already   already clocked in today
 *   error     500 on clock-in AND every admin endpoint
 *   employee  /me returns only ["employee"] (no admin button; /admin redirects)
 *   forbidden admin endpoints return 403 FORBIDDEN (lost-admin flow)
 *   lastadmin removing an admin returns 409 LAST_ADMIN
 *   exportfail the CSV export returns 500
 *   empty     admin lists return no results
 */

export type MockSwitch =
  | 'badlogin'
  | 'locked'
  | 'ratelimited'
  | 'nostaff'
  | 'offsite'
  | 'already'
  | 'error'
  | 'employee'
  | 'forbidden'
  | 'lastadmin'
  | 'exportfail'
  | 'empty'

const KEY = 'mock.switch'

/**
 * Reads `?mock=` from the current URL and remembers it for this tab.
 * Call once at startup, before the first request.
 */
export function captureMockSwitch(): void {
  try {
    const value = new URLSearchParams(window.location.search).get('mock')
    if (value === null) return
    if (value === '' || value === 'none') sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, value)
  } catch {
    // sessionStorage unavailable (private mode): switches simply won't persist.
  }
}

/**
 * @returns The active scenario for this tab, or undefined for the happy path.
 */
export function getMockSwitch(): MockSwitch | undefined {
  try {
    return (sessionStorage.getItem(KEY) as MockSwitch | null) ?? undefined
  } catch {
    return undefined
  }
}
