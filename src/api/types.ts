/**
 * api/types.ts — request/response types for the company API.
 *
 * SINGLE SOURCE OF TRUTH: mirrors the contract in docs/BACKEND_HANDOFF.md one-to-one.
 * If the backend changes a shape or path, update it here (and in src/api/*.ts) and
 * nothing else.
 * TODO(open-item-4): confirm the real endpoint paths and shapes with the backend engineer.
 *
 * Conventions: all timestamps are ISO 8601 UTC strings; date filters are `YYYY-MM-DD`
 * calendar dates in West Africa Time (WAT), both inclusive. Errors are `{ code, message }`
 * and the front end switches on `code`, never on `message`.
 * TODO(open-item-8): offices were removed for now. If they return, add `office` to the
 * clock-in response, AttendanceRecord, a filter and the CSV. Types here are plain objects so
 * they are easy to extend.
 */

/** A user's role. Every user is an `employee`; some are also `admin`. */
export type Role = 'employee' | 'admin' | 'superadmin'

/** POST /auth/login body. `username` is `firstName.lastName` with NO domain. */
export interface LoginRequest {
  username: string
  password: string
  recoveryId?: string
}

/** GET /me → 200. `roles` is used ONLY to show/hide UI and guard routes (the backend enforces it). */
export interface Me {
  persistentBrowser?: boolean
  id: string
  firstName: string
  lastName: string
  email: string
  roles: Role[]
}

/** GET /attendance/today → 200. `clockedInAt` is present only when `clockedIn` is true. */
export interface TodayAttendance {
  clockedIn: boolean
  clockedInAt?: string
}

/** POST /attendance/clock-in → 201, and the body of the 409 ALREADY_CLOCKED_IN error. */
export interface ClockInRecord {
  clockedInAt: string
}

/** One clock-in as seen by an admin (GET /admin/attendance). */
export interface AttendanceRecord {
  /** DB-generated record ID. */
  id: string
  employee: { id: string; name: string; username: string }
  /** ISO 8601 UTC. */
  clockedInAt: string
  device: {
    ip: string
    /** Reverse-DNS result; null when it can't be resolved (e.g. personal phones). */
    machineName: string | null
  }
}

/** One staff member as seen by an admin (GET /admin/staff). */
export interface StaffMember {
  id: string
  name: string
  username: string
  roles: Role[]
  accountStatus: 'active' | 'disabled'
  browserStatus: 'registered' | 'not_registered' | 'recovery_pending'
}

export interface RecoveryHistoryEvent {
  id: number
  at: string
  action: string
  actor: { name: string; username: string }
}

export interface AttendanceSummary {
  date: string
  checkInsToday: number
  activeEmployees: number
  registeredActiveEmployees: number
  yetToCheckIn: number
}

/** Server-side pagination envelope. `page` is 1-based. */
export interface Paginated<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
}

/** Allowed values of the `sort` query param on GET /admin/attendance. */
export type AttendanceSort = 'clockedInAt:desc' | 'clockedInAt:asc' | 'name:asc' | 'name:desc'

/** Query params for GET /admin/attendance. `from`/`to` are inclusive WAT calendar dates. */
export interface AttendanceQuery {
  timeFrom?: string
  timeTo?: string
  q?: string
  from: string
  to: string
  page: number
  pageSize: number
  sort: AttendanceSort
}

/** Query params for GET /admin/attendance/export (same filters as the list, no paging). */
export interface ExportQuery {
  timeFrom?: string
  timeTo?: string
  sort?: AttendanceSort
  q?: string
  from: string
  to: string
}

/** Query params for GET /admin/staff. */
export interface StaffQuery {
  q?: string
  page: number
  pageSize: number
}

/** Every error `code` the front end knows how to handle. */
export type ApiErrorCode =
  | 'ACCOUNT_DISABLED'
  | 'BROWSER_RECOVERY_REQUIRED'
  | 'BROWSER_ASSIGNED'
  | 'DEVICE_ALREADY_USED'
  | 'DEVICE_IDENTITY_REQUIRED'
  | 'ROLE_FORBIDDEN'
  | 'SELF_ROLE_CHANGE'
  | 'INVALID_CREDENTIALS' // 401 on /auth/login
  | 'ACCOUNT_LOCKED' // 423 on /auth/login
  | 'TOO_MANY_ATTEMPTS' // 429 on /auth/login
  | 'STAFF_NOT_FOUND' // 403 on /auth/login or /me; 404 on role changes
  | 'NOT_ON_OFFICE_NETWORK' // 403 on clock-in and every /admin/* endpoint
  | 'ALREADY_CLOCKED_IN' // 409 on /attendance/clock-in (carries a ClockInRecord)
  | 'FORBIDDEN' // 403 on /admin/*: caller is not an admin
  | 'INVALID_RANGE' // 400 on /admin/attendance
  | 'RANGE_REQUIRED' // 400 on the export
  | 'RANGE_TOO_LARGE' // 400 on the export (more than 1 year)
  | 'LAST_ADMIN' // 409 on removing the last admin
  | 'UNAUTHENTICATED' // 401 on any authenticated call (no/expired session)
  | 'NETWORK_ERROR' // client-side only: fetch failed / offline (status 0)
  | 'SERVER_ERROR' // 5xx or any unrecognised error

/** Error body returned by the API for every non-2xx response. */
export interface ApiErrorBody {
  code: string
  message: string
  /** Extra fields; the 409 includes `clockedInAt` at the top level. */
  [extra: string]: unknown
}
