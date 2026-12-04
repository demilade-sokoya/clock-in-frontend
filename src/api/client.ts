/**
 * api/client.ts — the ONLY place that calls `fetch`.
 *
 * Responsibilities: prefix the base URL, always send the session cookie
 * (`credentials: "include"`), build query strings, parse error bodies into a typed
 * `ApiError`, download file responses as Blobs, and notify the app on any 401 so it can
 * return to Login.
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
  /** The full parsed JSON body, if any (the 409 carries `clockedInAt` here). */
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

/** Query-string values; `undefined`/empty values are left out of the URL. */
export type QueryParams = Record<string, string | number | undefined>

/** Options for {@link request}. */
export interface RequestOptions {
  /** JSON-serialisable request body. */
  body?: unknown
  /** Query-string parameters (admin list/export endpoints). */
  query?: QueryParams
  /**
   * Skip the global 401 handler. Needed for /auth/login (a 401 there means "wrong
   * password", not "session expired") and for the initial session probe (/me).
   */
  skipUnauthorizedHandler?: boolean
}

/** Known codes; anything else from the server is treated as SERVER_ERROR. */
const KNOWN_CODES: readonly string[] = [
  'ACCOUNT_DISABLED',
  'BROWSER_RECOVERY_REQUIRED',
  'BROWSER_ASSIGNED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'TOO_MANY_ATTEMPTS',
  'STAFF_NOT_FOUND',
  'NOT_ON_OFFICE_NETWORK',
  'ALREADY_CLOCKED_IN',
  'FORBIDDEN',
  'INVALID_RANGE',
  'RANGE_REQUIRED',
  'RANGE_TOO_LARGE',
  'LAST_ADMIN',
  'UNAUTHENTICATED',
  'ROLE_FORBIDDEN',
  'SELF_ROLE_CHANGE',
  'DEVICE_ALREADY_USED',
  'DEVICE_IDENTITY_REQUIRED',
]

/** Builds `?a=1&b=2`, skipping empty values. Returns "" when there is nothing to send. */
function toQueryString(query?: QueryParams): string {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

/**
 * Sends the request, mapping a failed fetch (offline, DNS, CORS) to NETWORK_ERROR.
 * @throws {ApiError} status 0, code NETWORK_ERROR.
 */
async function send(method: string, path: string, options: RequestOptions): Promise<Response> {
  try {
    return await fetch(`${env.apiBaseUrl}${path}${toQueryString(options.query)}`, {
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
}

/**
 * Turns a non-2xx response into an ApiError (and fires the 401 handler).
 * Tolerates empty/non-JSON bodies, e.g. a 502 HTML page from a proxy.
 */
async function toApiError(response: Response, options: RequestOptions): Promise<ApiError> {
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

  return new ApiError(response.status, code, body?.message ?? response.statusText, body)
}

/**
 * Sends one API request and returns the parsed JSON body (or undefined for 204).
 *
 * @param method HTTP method.
 * @param path Path starting with "/", e.g. "/me".
 * @param options Optional body, query and flags.
 * @returns The parsed response body typed as T.
 * @throws {ApiError} for network failures (status 0, NETWORK_ERROR) and any non-2xx response.
 */
export async function request<T = void>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await send(method, path, options)
  if (!response.ok) throw await toApiError(response, options)
  // 204 No Content (login/logout/role changes) has no body to parse.
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** A downloaded file: its bytes plus the raw Content-Disposition header (if exposed). */
export interface BlobResult {
  blob: Blob
  contentDisposition: string | null
}

/**
 * GETs a file response (the CSV export) as a Blob.
 *
 * Why not a plain `<a href>`: fetch lets the page show loading and error states, and keeps
 * errors (403, 400) as readable JSON instead of a broken download.
 * BACKEND: the API must expose `Content-Disposition` via `Access-Control-Expose-Headers`
 * (cross-origin only), otherwise the front end falls back to a generated file name.
 * @param path Path starting with "/".
 * @param options Query params and flags.
 * @returns The Blob and the Content-Disposition header.
 * @throws {ApiError} for network failures and any non-2xx response.
 */
export async function requestBlob(path: string, options: RequestOptions = {}): Promise<BlobResult> {
  const response = await send('GET', path, options)
  if (!response.ok) throw await toApiError(response, options)
  return { blob: await response.blob(), contentDisposition: response.headers.get('Content-Disposition') }
}
