/**
 * api/auth.ts — thin wrappers around the auth endpoints.
 *
 * Only src/auth/authService.ts should import this file; components never call it.
 * Talks to: POST /auth/login, POST /auth/logout, GET /me.
 */
import { request } from './client'
import type { LoginRequest, Me } from './types'

/**
 * Signs in with AD credentials. The backend sets the httpOnly session cookie.
 * BACKEND: POST /auth/login { username: "firstName.lastName", password } → 204 + Set-Cookie.
 * @param body Username (no domain) and password.
 * @throws {ApiError} 401 INVALID_CREDENTIALS, 423 ACCOUNT_LOCKED, 429 TOO_MANY_ATTEMPTS, 403 STAFF_NOT_FOUND, or NETWORK/SERVER errors.
 */
export function login(body: LoginRequest): Promise<void> {
  // skipUnauthorizedHandler: a 401 here means "wrong password", not "session expired".
  return request<void>('POST', '/auth/login', { body, skipUnauthorizedHandler: true })
}

/**
 * Ends the session; the backend clears the cookie.
 * BACKEND: POST /auth/logout → 204.
 */
export function logout(): Promise<void> {
  return request<void>('POST', '/auth/logout', { skipUnauthorizedHandler: true })
}

/**
 * Fetches the signed-in staff member.
 * BACKEND: GET /me → 200 { id, firstName, lastName, email, roles }.
 * @param options.probe When true, a 401 is not treated as "session expired" (used by the startup check).
 * @throws {ApiError} 401, 403 STAFF_NOT_FOUND, or NETWORK/SERVER errors.
 */
export function getMe(options: { probe?: boolean } = {}): Promise<Me> {
  return request<Me>('GET', '/me', { skipUnauthorizedHandler: options.probe })
}
