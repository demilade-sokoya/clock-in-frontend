/**
 * mocks/handlers.ts — MSW request handlers implementing the API contract.
 *
 * These double as EXECUTABLE DOCUMENTATION for the backend engineer: each handler
 * returns exactly the status codes and bodies listed in docs/BACKEND_HANDOFF.md.
 * Scenario switches (`?mock=...`) are described in src/mocks/switches.ts.
 */
import { delay, http, HttpResponse } from 'msw'
import { env } from '../config/env'
import type { ApiErrorBody, LoginRequest, Me } from '../api/types'
import type { ClockInRecord } from '../api/types'
import {
  endSession,
  getSessionUsername,
  getTodayClockIn,
  saveClockIn,
  startSession,
} from './state'
import { ensureStaff } from './store'
import { getMockSwitch } from './switches'

/** Builds the full URL a handler should match (respects VITE_API_BASE_URL). */
export const url = (path: string) => `${env.apiBaseUrl}${path}`

/** Builds a `{ code, message, ...extra }` error response. */
export function apiError(status: number, code: string, message: string, extra: object = {}) {
  const body: ApiErrorBody = { code, message, ...extra }
  return HttpResponse.json(body, { status })
}

/** Simulated network latency so loading states are visible. */
export const latency = () => delay(500)

/**
 * Builds the mocked /me response from the staff directory, so roles granted or removed in
 * the Staff tab are reflected. `?mock=employee` forces employee-only.
 */
function meFor(username: string): Me {
  const member = ensureStaff(username)
  const [firstName = '', ...rest] = member.name.split(' ')
  return {
    id: member.id,
    firstName,
    lastName: rest.join(' '),
    email: `${member.username}@${env.emailDomain}`,
    roles: getMockSwitch() === 'employee' ? ['employee'] : member.roles,
  }
}

export const authHandlers = [
  // BACKEND: POST /auth/login → 204 + Set-Cookie (HttpOnly; Secure; SameSite=Lax).
  http.post(url('/auth/login'), async ({ request }) => {
    await latency()
    const { username, password } = (await request.json()) as LoginRequest
    const scenario = getMockSwitch()

    // Error messages are deliberately identical for unknown user vs wrong password.
    if (scenario === 'badlogin') return apiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials')
    if (scenario === 'locked') return apiError(423, 'ACCOUNT_LOCKED', 'Account locked')
    if (scenario === 'ratelimited') return apiError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts')
    if (!username || !password) return apiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials')

    startSession(username)
    return new HttpResponse(null, { status: 204 })
  }),

  // BACKEND: POST /auth/logout → 204, cookie cleared.
  http.post(url('/auth/logout'), async () => {
    await latency()
    endSession()
    return new HttpResponse(null, { status: 204 })
  }),

  // BACKEND: GET /me → 200 { id, firstName, lastName, email, roles } | 401 | 403 STAFF_NOT_FOUND.
  // `roles` only drives which UI is shown; the backend enforces roles on every /admin/* call.
  http.get(url('/me'), async () => {
    await latency()
    const username = getSessionUsername()
    if (!username) return apiError(401, 'UNAUTHENTICATED', 'Not signed in')
    if (getMockSwitch() === 'nostaff') {
      return apiError(403, 'STAFF_NOT_FOUND', 'No staff record for this account')
    }
    return HttpResponse.json(meFor(username))
  }),
]

/** For `?mock=already`: pretends the user clocked in earlier today at 08:15 local time. */
function earlierToday(): ClockInRecord {
  const d = new Date()
  d.setHours(8, 15, 0, 0)
  return { clockedInAt: d.toISOString() }
}

/** @returns Today's existing clock-in (real mock state, or the `already` scenario), if any. */
function existingClockIn(): ClockInRecord | null {
  return getTodayClockIn() ?? (getMockSwitch() === 'already' ? earlierToday() : null)
}

export const attendanceHandlers = [
  // BACKEND: GET /attendance/today → 200 { clockedIn, clockedInAt? } | 401.
  http.get(url('/attendance/today'), async () => {
    await latency()
    if (!getSessionUsername()) return apiError(401, 'UNAUTHENTICATED', 'Not signed in')
    const existing = existingClockIn()
    return HttpResponse.json(existing ? { clockedIn: true, ...existing } : { clockedIn: false })
  }),

  // BACKEND: POST /attendance/clock-in → 201 { clockedInAt }
  //   | 401 | 403 NOT_ON_OFFICE_NETWORK | 409 ALREADY_CLOCKED_IN { clockedInAt }.
  // The server (not the browser) decides the time and checks the office network.
  http.post(url('/attendance/clock-in'), async () => {
    await latency()
    if (!getSessionUsername()) return apiError(401, 'UNAUTHENTICATED', 'Not signed in')

    const scenario = getMockSwitch()
    if (scenario === 'error') return apiError(500, 'SERVER_ERROR', 'Unexpected error')
    if (scenario === 'offsite') {
      return apiError(403, 'NOT_ON_OFFICE_NETWORK', 'Request did not come from an office network')
    }

    // One clock-in per staff member per day: repeat calls return 409 with the existing record.
    const existing = existingClockIn()
    if (existing) return apiError(409, 'ALREADY_CLOCKED_IN', 'Already clocked in today', existing)

    const record = saveClockIn({ clockedInAt: new Date().toISOString() })
    return HttpResponse.json(record, { status: 201 })
  }),
]

/** All handlers registered with the MSW worker. */
export const handlers = [...authHandlers, ...attendanceHandlers]
