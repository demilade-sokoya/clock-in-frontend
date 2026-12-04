/**
 * api/admin.ts — thin wrappers around the admin endpoints.
 *
 * Every endpoint here requires the `admin` role AND the office network. The backend
 * enforces both (hiding UI is not security) and may answer 403 FORBIDDEN or
 * 403 NOT_ON_OFFICE_NETWORK on any of them; the admin layout handles those two codes.
 * Talks to: /admin/attendance, /admin/attendance/export, /admin/staff, /admin/staff/:id/roles/admin.
 */
import { request, requestBlob, type BlobResult } from './client'
import type {
  AttendanceQuery,
  AttendanceRecord,
  ExportQuery,
  Paginated,
  StaffMember,
  StaffQuery,
  RecoveryHistoryEvent,
  AttendanceSummary,
} from './types'

/**
 * Lists clock-in records (read-only), filtered, sorted and paginated server-side.
 * BACKEND: GET /admin/attendance?q&from&to&page&pageSize&sort → 200 Paginated<AttendanceRecord>.
 * `from`/`to` are inclusive WAT calendar dates; `q` matches name, username, exact record ID,
 * IP address and machine name.
 * @throws {ApiError} 400 INVALID_RANGE, 403 FORBIDDEN, 403 NOT_ON_OFFICE_NETWORK, 401, or NETWORK/SERVER errors.
 */
export function listAttendance(query: AttendanceQuery): Promise<Paginated<AttendanceRecord>> {
  return request<Paginated<AttendanceRecord>>('GET', '/admin/attendance', {
    query: { ...query },
  })
}

export function getAttendanceSummary(): Promise<AttendanceSummary> {
  return request('GET', '/admin/attendance/summary')
}

/**
 * Downloads every record matching the filters as a CSV (backend-generated).
 * BACKEND: GET /admin/attendance/export?q&from&to → 200 text/csv with
 * `Content-Disposition: attachment; filename="attendance_<from>_to_<to>.csv"`.
 * @throws {ApiError} 400 RANGE_REQUIRED, 400 RANGE_TOO_LARGE, 403 FORBIDDEN, 403 NOT_ON_OFFICE_NETWORK, 401, or NETWORK/SERVER errors.
 */
export function exportAttendance(query: ExportQuery): Promise<BlobResult> {
  return requestBlob('/admin/attendance/export', { query: { ...query } })
}

/**
 * Lists staff for role management.
 * BACKEND: GET /admin/staff?q&page&pageSize → 200 Paginated<StaffMember>. `q` matches name or username.
 * @throws {ApiError} 403 FORBIDDEN, 403 NOT_ON_OFFICE_NETWORK, 401, or NETWORK/SERVER errors.
 */
export function listStaff(query: StaffQuery): Promise<Paginated<StaffMember>> {
  return request<Paginated<StaffMember>>('GET', '/admin/staff', { query: { ...query } })
}

export function issueBrowserRecovery(staffId: string): Promise<{ recoveryId: string; expiresAt: string }> {
  return request('POST', `/admin/staff/${encodeURIComponent(staffId)}/browser-recovery`)
}

export function setAccountStatus(staffId: string, status: StaffMember['accountStatus']): Promise<void> {
  return request('PUT', `/admin/staff/${encodeURIComponent(staffId)}/status`, { body: { status } })
}

export function getRecoveryHistory(staffId: string, page: number): Promise<Paginated<RecoveryHistoryEvent>> {
  return request('GET', `/admin/staff/${encodeURIComponent(staffId)}/recovery-history`, { query: { page } })
}

/**
 * Grants the admin role.
 * BACKEND: PUT /admin/staff/:id/roles/admin → 204.
 * @throws {ApiError} 404 STAFF_NOT_FOUND, 403 FORBIDDEN, 403 NOT_ON_OFFICE_NETWORK, 401, or NETWORK/SERVER errors.
 */
export function grantAdmin(staffId: string, role: 'admin' | 'superadmin' = 'admin'): Promise<void> {
  return request<void>('PUT', `/admin/staff/${encodeURIComponent(staffId)}/roles/${role}`)
}

/**
 * Removes the admin role (the person keeps their employee role).
 * BACKEND: DELETE /admin/staff/:id/roles/admin → 204.
 * @throws {ApiError} 404 STAFF_NOT_FOUND, 409 LAST_ADMIN, 403 FORBIDDEN, 403 NOT_ON_OFFICE_NETWORK, 401, or NETWORK/SERVER errors.
 */
export function revokeAdmin(staffId: string, role: 'admin' | 'superadmin' = 'admin'): Promise<void> {
  return request<void>('DELETE', `/admin/staff/${encodeURIComponent(staffId)}/roles/${role}`)
}

