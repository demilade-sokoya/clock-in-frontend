/**
 * auth/authService.ts — the ONLY place auth logic lives.
 *
 * Wraps src/api/auth.ts. Components never call auth endpoints directly; they go
 * through this service (usually via the session context in SessionProvider).
 * If the auth approach ever changes (e.g. Microsoft's own sign-in page), only
 * src/auth/, src/api/client.ts and the Login screen need to change.
 * TODO(open-item-1): confirm domain controllers are reachable over LDAPS from the backend;
 * if not, the login mechanism changes here.
 *
 * Security: the password is passed straight through to the API and never stored.
 * The session is an httpOnly cookie the front end cannot read, so there is no token to manage.
 */
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import type { Me } from '../api/types'

/**
 * Signs the user in and returns their profile.
 *
 * Steps: POST /auth/login (backend checks AD and sets the cookie), then GET /me for the name.
 * @param username `firstName.lastName`, already normalised (see lib/username.ts). No domain.
 * @param password The AD password. Not retained anywhere.
 * @returns The signed-in staff member.
 * @throws {ApiError} INVALID_CREDENTIALS, ACCOUNT_LOCKED, TOO_MANY_ATTEMPTS, STAFF_NOT_FOUND,
 *   NETWORK_ERROR or SERVER_ERROR.
 */
export async function login(username: string, password: string, recoveryId?: string): Promise<Me> {
  // TODO(open-item-2): device binding (lock an account to one registered device?) is undecided.
  // If adopted, a device identifier would be sent/registered here.
  // TODO(open-item-5): the AD bind format (UPN vs DOMAIN\user) is built by the backend, not here.
  // BACKEND: POST /auth/login { username, password } → 204 + session cookie.
  await authApi.login({ username, password, recoveryId })
  // BACKEND: GET /me → 200 { id, firstName, lastName, email, roles }; 403 STAFF_NOT_FOUND if the AD
  // account has no staff record (surfaced on the Login screen).
  return authApi.getMe()
}

/**
 * Ends the session on the server (clears the cookie).
 * Failures are swallowed on purpose: the user wants to leave, and the caller clears
 * local state regardless. An expired cookie is already "signed out".
 * BACKEND: POST /auth/logout → 204.
 */
export async function logout(): Promise<void> {
  try {
    await authApi.logout()
  } catch {
    // Ignore: local state is cleared by the caller either way.
  }
}

/**
 * Checks whether a valid session cookie exists and returns the profile if so.
 * Used at startup so a long-lived cookie keeps staff signed in.
 * @returns The staff member, or null when there is no session (401) or no staff record (403).
 * @throws {ApiError} NETWORK_ERROR or SERVER_ERROR (caller decides how to show it).
 */
export async function getSession(): Promise<Me | null> {
  try {
    // probe: a 401 here is the normal "not signed in" answer, not an expired session.
    return await authApi.getMe({ probe: true })
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'STAFF_NOT_FOUND')) {
      return null
    }
    throw error
  }
}
