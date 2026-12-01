/**
 * api/attendance.ts — thin wrappers around the attendance endpoints.
 * Talks to: GET /attendance/today, POST /attendance/clock-in.
 */
import { request } from './client'
import type { ClockInRecord, TodayAttendance } from './types'

/**
 * Today's attendance state for the signed-in user.
 * BACKEND: GET /attendance/today → 200 { clockedIn, clockedInAt? }.
 * @throws {ApiError} 401 or NETWORK/SERVER errors.
 */
export function getToday(): Promise<TodayAttendance> {
  return request<TodayAttendance>('GET', '/attendance/today')
}

/**
 * Records a clock-in (no body; the backend captures IP/machine name itself). The office-network check happens server-side.
 * BACKEND: POST /attendance/clock-in → 201 { clockedInAt }.
 * @throws {ApiError} 403 NOT_ON_OFFICE_NETWORK, 409 ALREADY_CLOCKED_IN (body has clockedInAt), 401, or NETWORK/SERVER errors.
 */
export function clockIn(): Promise<ClockInRecord> {
  return request<ClockInRecord>('POST', '/attendance/clock-in')
}
