/**
 * mocks/state.ts — tiny persistent fake "database" for the mock server.
 *
 * Stored in localStorage so a mocked session and clock-in survive page reloads,
 * like the real long-lived cookie and server-side attendance record would.
 * Not used when mocks are off.
 */
import type { ClockInRecord, Office } from '../api/types'

const SESSION_KEY = 'mock.session'
const CLOCKIN_KEY = 'mock.clockin'

/** The single fake office every mocked clock-in is attributed to. */
export const MOCK_OFFICE: Office = { id: 'office-lagos-hq', name: 'Lagos Head Office' }

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore: mocks just won't persist
  }
}

/** @returns The signed-in username (`firstName.lastName`), or null when signed out. */
export function getSessionUsername(): string | null {
  return read<{ username: string }>(SESSION_KEY)?.username ?? null
}

/** Starts a mock session for `username` (stands in for the Set-Cookie header). */
export function startSession(username: string): void {
  write(SESSION_KEY, { username })
}

/** Ends the mock session (stands in for clearing the cookie). */
export function endSession(): void {
  write(SESSION_KEY, null)
}

/** Local calendar day as YYYY-MM-DD; used to enforce one clock-in per day. */
function today(): string {
  return new Date().toLocaleDateString('en-CA')
}

/** @returns Today's mocked clock-in for the signed-in user, if any. */
export function getTodayClockIn(): ClockInRecord | null {
  const stored = read<ClockInRecord & { day: string; username: string }>(CLOCKIN_KEY)
  if (!stored || stored.day !== today() || stored.username !== getSessionUsername()) return null
  return { clockedInAt: stored.clockedInAt, office: stored.office }
}

/** Saves a clock-in for today and returns it. */
export function saveClockIn(record: ClockInRecord): ClockInRecord {
  write(CLOCKIN_KEY, { ...record, day: today(), username: getSessionUsername() })
  return record
}
