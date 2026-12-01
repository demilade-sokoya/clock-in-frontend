/**
 * api/client.ts — the ONLY place that calls `fetch`.
 *
 * Responsibilities: prefix the base URL, always send the session cookie
 * (`credentials: "include"`), parse error bodies into a typed `ApiError`, and
 * notify the app on any 401 so it can return to Login.
 * Talks to: whatever VITE_API_BASE_URL points at (real API, or MSW when mocking).
 * If the auth approach ever changes (e.g. bearer tokens), only this file and src/auth/ change.
 */
import { env } from '../config/env'
import type { ApiErrorBody, ApiErrorCode } from './types'

/** Typed error thrown for every failed request. Switch on `code`, never on `message`. */
export class ApiError extends Error {
  /** HTTP status, or 0 when the request never reached the server. */
  readonly status: number
  readonly code: ApiErrorCode
  /** The full parsed JSON body, if any (the 409 carries `clockedInAt` + `office` here). */
  readonly body?: ApiErrorBody

  constructor(status: number, code: ApiErrorCode, message: string, body?: ApiErrorBody) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.body = body
  }
}

type UnauthorizedHandler = () => void
let onUnauthorized: UnauthorizedHandler | undefined

/**
 * Registers the callback run when any call (except those opting out) returns 401.
 * The SessionProvider uses it to clear local session state, which redirects to /login.
 * @param handler Function to call on 401, or undefined to unregister.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | undefined): void {
  onUnauthorized = handler
}

/** Options for {@link request}. */
export interface RequestOptions {
  /** JSON-serialisable request body. */
  body?: unknown
  /**
   * Skip the global 401 handler. Needed for /auth/login (a 401 there means "wrong
   * password", not "session expired") and for the initial session probe (/me).
   */
  skipUnauthorizedHandler?: boolean
}

/** Known codes; anything else from the server is treated as SERVER_ERROR. */
const KNOWN_CODES: readonly string[] = [
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'TOO_MANY_ATTEMPTS',
  'STAFF_NOT_FOUND',
  'NOT_ON_OFFICE_NETWORK',
  'ALREADY_CLOCKED_IN',
  'UNAUTHENTICATED',
]

/**
 * Sends one API request and returns the parsed JSON body (or undefined for 204).
 *
 * @param method HTTP method.
 * @param path Path starting with "/", e.g. "/me".
 * @param options Optional body and flags.
 * @returns The parsed response body typed as T.
 * @throws {ApiError} for network failures (status 0, NETWORK_ERROR) and any non-2xx response.
 */
export async function request<T = void>(
  method: 'GET' | 'POST',
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      // Why: the session lives in an httpOnly cookie the front end cannot read;
      // "include" makes the browser attach it (also cross-origin, which needs CORS credentials).
      credentials: 'include',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Network request failed')
  }

  if (response.ok) {
    // 204 No Content (login/logout) has no body to parse.
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  // Error path: try to read `{ code, message }`; tolerate empty/non-JSON bodies (e.g. a 502 HTML page).
  let body: ApiErrorBody | undefined
  try {
    body = (await response.json()) as ApiErrorBody
  } catch {
    body = undefined
  }

  let code: ApiErrorCode
  if (body && KNOWN_CODES.includes(body.code)) code = body.code as ApiErrorCode
  else if (response.status === 401) code = 'UNAUTHENTICATED'
  else code = 'SERVER_ERROR'

  // BACKEND: any 401 sends the user back to Login (unless the call opted out).
  if (response.status === 401 && !options.skipUnauthorizedHandler) onUnauthorized?.()

  throw new ApiError(response.status, code, body?.message ?? response.statusText, body)
}
