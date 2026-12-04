/**
 * mocks/handlers.ts — MSW request handlers implementing the API contract.
 *
 * These double as EXECUTABLE DOCUMENTATION for the backend engineer: each handler
 * returns exactly the status codes and bodies listed in docs/BACKEND_HANDOFF.md.
 * Scenario switches (`?mock=...`) are described in src/mocks/switches.ts.
 */
import { delay, http, HttpResponse } from 'msw'
import { env } from '../config/env'
import type {
  ApiErrorBody,
  AttendanceRecord,
  AttendanceSort,
  ClockInRecord,
  LoginRequest,
  Me,
  Paginated,
} from '../api/types'
import { addDays, daysInclusive, formatTime24, isValidYmd, MAX_EXPORT_DAYS, toWatDate, watDayStartMs } from '../lib/time'
import { seedAttendance, type MockAttendance } from './data'
import {
  endSession,
  getSessionUsername,
  getTodayClockIn,
  saveClockIn,
  startSession,
} from './state'
import { adminCount, ensureStaff, findStaffByUsername, getStaff, setAdmin } from './store'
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
  http.post(url('/auth/activity'), () => getSessionUsername()
    ? new HttpResponse(null, { status: 204 })
    : apiError(401, 'UNAUTHENTICATED', 'Not signed in')),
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

/**
 * Shared gate for EVERY admin endpoint, in the order the real backend should apply it:
 * 401 (no session) → office network → admin role. Returns an error response, or null to proceed.
 * BACKEND: every /admin/* endpoint must enforce all three. Hiding UI is not security.
 */
function adminGate(): Response | null {
  const username = getSessionUsername()
  if (!username) return apiError(401, 'UNAUTHENTICATED', 'Not signed in')
  const scenario = getMockSwitch()
  if (scenario === 'error') return apiError(500, 'SERVER_ERROR', 'Unexpected error')
  if (scenario === 'offsite') {
    return apiError(403, 'NOT_ON_OFFICE_NETWORK', 'Request did not come from an office network')
  }
  const isAdmin = findStaffByUsername(username)?.roles.includes('admin') ?? false
  if (scenario === 'forbidden' || scenario === 'employee' || !isAdmin) {
    return apiError(403, 'FORBIDDEN', 'Admin access required')
  }
  return null
}

/**
 * The seeded records plus the signed-in user's own clock-in today (if they made one in this
 * mock), so a clock-in done in the app shows up in the admin table.
 */
function allAttendance(): MockAttendance[] {
  const base = seedAttendance()
  const username = getSessionUsername()
  const own = getTodayClockIn()
  if (!username || !own) return base
  const person = ensureStaff(username)
  const day = toWatDate(own.clockedInAt)
  return [
    // One clock-in per person per WAT day: the live record replaces any seeded one for today.
    ...base.filter((r) => !(r.employee.id === person.id && toWatDate(r.clockedInAt) === day)),
    {
      id: 'ATT-900001',
      employee: { id: person.id, name: person.name, username: person.username },
      clockedInAt: own.clockedInAt,
      device: { ip: '10.20.10.50', machineName: 'GBG-LT-0001.greenwichbank.local' },
      userAgent: navigator.userAgent,
    },
  ]
}

/** Case-insensitive match on name, username, IP and machine name; EXACT match on record ID. */
function matchesQuery(record: MockAttendance, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  return (
    record.employee.name.toLowerCase().includes(needle) ||
    record.employee.username.toLowerCase().includes(needle) ||
    record.id.toLowerCase() === needle ||
    record.device.ip.includes(needle) ||
    (record.device.machineName ?? '').toLowerCase().includes(needle)
  )
}

/**
 * Filters by search text and by the inclusive WAT date range. Records are stored in UTC and
 * compared against WAT day boundaries: `from` starts at 00:00 WAT, `to` ends at 24:00 WAT.
 */
function filterAttendance(q: string, from: string, to: string, params: URLSearchParams): MockAttendance[] {
  const start = watDayStartMs(from)
  const end = watDayStartMs(addDays(to, 1))
  return allAttendance().filter((r) => {
    const at = new Date(r.clockedInAt).getTime()
    const time = formatTime24(r.clockedInAt)
    const low = params.get('timeFrom') || '00:00:00'
    const high = params.get('timeTo') || '23:59:59'
    return at >= start && at < end && matchesQuery(r, q) && time >= (low.length === 5 ? `${low}:00` : low) && time <= (high.length === 5 ? `${high}:59` : high)
  })
}

/** Reads `page`/`pageSize` (defaults 1 and 25, pageSize capped at 100) and slices the items. */
function paginate<T>(items: T[], params: URLSearchParams): Paginated<T> {
  const page = Math.max(1, Number(params.get('page')) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(params.get('pageSize')) || 25))
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total: items.length,
  }
}

/** Escapes one CSV cell (quotes the value when it contains a comma, quote or newline). */
function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export const adminAttendanceHandlers = [
  http.get(url('/admin/attendance/summary'), async () => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked
    const date = toWatDate()
    const checkedIn = new Set(allAttendance().filter(r => toWatDate(r.clockedInAt) === date).map(r => r.employee.id))
    const active = getStaff().filter(s => s.accountStatus === 'active')
    const registered = active.filter(s => s.browserStatus === 'registered')
    return HttpResponse.json({ date, checkInsToday: checkedIn.size, activeEmployees: active.length,
      registeredActiveEmployees: registered.length, yetToCheckIn: registered.filter(s => !checkedIn.has(s.id)).length })
  }),
  // BACKEND: GET /admin/attendance?q&from&to&page&pageSize&sort → 200 Paginated<AttendanceRecord>
  //   | 400 INVALID_RANGE | 401 | 403 FORBIDDEN | 403 NOT_ON_OFFICE_NETWORK.
  http.get(url('/admin/attendance'), async ({ request }) => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked

    const params = new URL(request.url).searchParams
    const from = params.get('from') ?? ''
    const to = params.get('to') ?? ''
    if (!isValidYmd(from) || !isValidYmd(to) || from > to) {
      return apiError(400, 'INVALID_RANGE', 'from and to must be valid dates with from <= to')
    }

    const sort = (params.get('sort') as AttendanceSort | null) ?? 'clockedInAt:desc'
    const records = getMockSwitch() === 'empty' ? [] : filterAttendance(params.get('q') ?? '', from, to, params)
    const byTime = (a: MockAttendance, b: MockAttendance) => a.clockedInAt.localeCompare(b.clockedInAt)
    const byName = (a: MockAttendance, b: MockAttendance) => a.employee.name.localeCompare(b.employee.name)
    records.sort((a, b) => {
      if (sort === 'clockedInAt:asc') return byTime(a, b)
      if (sort === 'name:asc') return byName(a, b) || byTime(b, a)
      if (sort === 'name:desc') return byName(b, a) || byTime(b, a)
      return byTime(b, a) // clockedInAt:desc (default): newest first
    })

    // userAgent is only for the CSV; the list response sticks to the AttendanceRecord shape.
    const page = paginate(records, params)
    const items: AttendanceRecord[] = page.items.map(({ userAgent: _ua, ...record }) => record)
    return HttpResponse.json({ ...page, items })
  }),

  // BACKEND: GET /admin/attendance/export?q&from&to → 200 text/csv
  //   + Content-Disposition: attachment; filename="attendance_<from>_to_<to>.csv"
  //   | 400 RANGE_REQUIRED | 400 RANGE_TOO_LARGE | 401 | 403 FORBIDDEN | 403 NOT_ON_OFFICE_NETWORK.
  // Columns: ID, Name, Username, Date (WAT), Time (WAT), Timestamp (ISO UTC), IP, Machine name, User agent.
  http.get(url('/admin/attendance/export'), async ({ request }) => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked
    if (getMockSwitch() === 'exportfail') return apiError(500, 'SERVER_ERROR', 'Export failed')

    const params = new URL(request.url).searchParams
    const from = params.get('from') ?? ''
    const to = params.get('to') ?? ''
    if (!isValidYmd(from) || !isValidYmd(to) || from > to) {
      return apiError(400, 'RANGE_REQUIRED', 'A valid from and to date are required')
    }
    if (daysInclusive(from, to) > MAX_EXPORT_DAYS) {
      return apiError(400, 'RANGE_TOO_LARGE', 'Export is limited to 1 year at a time')
    }

    // Same filters as the list, but every page, newest first.
    const records = getMockSwitch() === 'empty' ? [] : filterAttendance(params.get('q') ?? '', from, to, params)
    records.sort((a, b) => {
      const sort = params.get('sort')
      if (sort === 'clockedInAt:asc') return a.clockedInAt.localeCompare(b.clockedInAt)
      if (sort === 'name:asc') return a.employee.name.localeCompare(b.employee.name) || b.clockedInAt.localeCompare(a.clockedInAt)
      if (sort === 'name:desc') return b.employee.name.localeCompare(a.employee.name) || b.clockedInAt.localeCompare(a.clockedInAt)
      return b.clockedInAt.localeCompare(a.clockedInAt)
    })

    const header = ['ID', 'Name', 'Username', 'Date (WAT)', 'Time (WAT)', 'Timestamp (ISO UTC)', 'IP', 'Machine name', 'User agent']
    const rows = records.map((r) =>
      [
        r.id,
        r.employee.name,
        r.employee.username,
        toWatDate(r.clockedInAt),
        formatTime24(r.clockedInAt),
        r.clockedInAt,
        r.device.ip,
        r.device.machineName ?? '',
        r.userAgent,
      ]
        .map(csvCell)
        .join(','),
    )

    return new HttpResponse([header.join(','), ...rows].join('\r\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="attendance_${from}_to_${to}.csv"`,
      },
    })
  }),
]

export const adminStaffHandlers = [
  // BACKEND: GET /admin/staff?q&page&pageSize → 200 Paginated<StaffMember>
  //   | 401 | 403 FORBIDDEN | 403 NOT_ON_OFFICE_NETWORK. `q` matches name or username.
  http.get(url('/admin/staff'), async ({ request }) => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked

    const params = new URL(request.url).searchParams
    const needle = (params.get('q') ?? '').trim().toLowerCase()
    const matches = getMockSwitch() === 'empty'
      ? []
      : getStaff()
          .filter((s) => !needle || s.name.toLowerCase().includes(needle) || s.username.includes(needle))
          .sort((a, b) => a.name.localeCompare(b.name))
    return HttpResponse.json(paginate(matches, params))
  }),

  // BACKEND: PUT /admin/staff/:id/roles/admin → 204 | 404 STAFF_NOT_FOUND (+ the common admin errors).
  http.put(url('/admin/staff/:id/roles/admin'), async ({ params }) => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked
    return setAdmin(String(params.id), true)
      ? new HttpResponse(null, { status: 204 })
      : apiError(404, 'STAFF_NOT_FOUND', 'No such staff member')
  }),

  // BACKEND: DELETE /admin/staff/:id/roles/admin → 204 | 404 STAFF_NOT_FOUND
  //   | 409 LAST_ADMIN (the last remaining admin can never be removed) (+ the common admin errors).
  http.delete(url('/admin/staff/:id/roles/admin'), async ({ params }) => {
    await latency()
    const blocked = adminGate()
    if (blocked) return blocked

    const target = getStaff().find((s) => s.id === String(params.id))
    if (!target) return apiError(404, 'STAFF_NOT_FOUND', 'No such staff member')
    if (getMockSwitch() === 'lastadmin' || (target.roles.includes('admin') && adminCount() <= 1)) {
      return apiError(409, 'LAST_ADMIN', "You can't remove the last admin")
    }
    setAdmin(target.id, false)
    return new HttpResponse(null, { status: 204 })
  }),
]

/** All handlers registered with the MSW worker. */
export const handlers = [
  ...authHandlers,
  ...attendanceHandlers,
  ...adminAttendanceHandlers,
  ...adminStaffHandlers,
]
