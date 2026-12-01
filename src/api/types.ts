/**
 * api/types.ts — request/response types for the company API.
 *
 * SINGLE SOURCE OF TRUTH: mirrors the contract table in docs/BACKEND_HANDOFF.md
 * one-to-one. If the backend changes a shape or path, update it here (and in
 * src/api/auth.ts / attendance.ts) and nothing else.
 * TODO(open-item-4): confirm the real endpoint paths and shapes with the backend engineer.
 *
 * Conventions: all timestamps are ISO 8601 UTC strings; errors are `{ code, message }`
 * and the front end switches on `code`, never on `message`.
 */

/** An office that a clock-in can come from (each office has its own IP range server-side). */
export interface Office {
  id: string
  name: string
}

/** POST /auth/login body. `username` is `firstName.lastName` with NO domain. */
export interface LoginRequest {
  username: string
  password: string
}

/** GET /me → 200. */
export interface Me {
  id: string
  firstName: string
  lastName: string
  email: string
}

/** GET /attendance/today → 200. `clockedInAt` and `office` are present only when `clockedIn` is true. */
export interface TodayAttendance {
  clockedIn: boolean
  clockedInAt?: string
  office?: Office
}

/** POST /attendance/clock-in → 201, and the body of the 409 ALREADY_CLOCKED_IN error. */
export interface ClockInRecord {
  clockedInAt: string
  office: Office
}

/** Every error `code` the front end knows how to handle. */
export type ApiErrorCode =
  | 'INVALID_CREDENTIALS' // 401 on /auth/login
  | 'ACCOUNT_LOCKED' // 423 on /auth/login
  | 'TOO_MANY_ATTEMPTS' // 429 on /auth/login
  | 'STAFF_NOT_FOUND' // 403 on /auth/login or /me
  | 'NOT_ON_OFFICE_NETWORK' // 403 on /attendance/clock-in
  | 'ALREADY_CLOCKED_IN' // 409 on /attendance/clock-in (carries a ClockInRecord)
  | 'UNAUTHENTICATED' // 401 on any authenticated call (no/expired session)
  | 'NETWORK_ERROR' // client-side only: fetch failed / offline (status 0)
  | 'SERVER_ERROR' // 5xx or any unrecognised error

/** Error body returned by the API for every non-2xx response. */
export interface ApiErrorBody {
  code: string
  message: string
  /** Extra fields; the 409 includes `clockedInAt` and `office` at the top level. */
  [extra: string]: unknown
}
