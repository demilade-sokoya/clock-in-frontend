/**
 * lib/time.ts — ALL date/time formatting and date-range logic (pure functions).
 *
 * Everything is shown in West Africa Time (`Africa/Lagos`, UTC+1, no daylight saving)
 * whatever time zone the viewer's device is set to. This is the ONLY file that knows the
 * time zone. The API sends/receives ISO 8601 UTC; date filters (`from`/`to`) are
 * `YYYY-MM-DD` calendar dates in WAT, both inclusive, and "today" means today in WAT.
 */

/** The display time zone for the whole app. */
export const TIME_ZONE = 'Africa/Lagos'

/** WAT is a fixed UTC+1 offset (Nigeria has no DST); used to compute day boundaries. */
const WAT_OFFSET_MS = 60 * 60 * 1000

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** The longest span (inclusive days) the CSV export accepts: 1 year (366 covers leap years). */
export const MAX_EXPORT_DAYS = 366

/**
 * @param iso ISO 8601 UTC timestamp, e.g. "2026-12-01T07:42:00Z".
 * @returns WAT time like "8:42 AM".
 */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
}

/**
 * @param date A Date or ISO string (defaults to now).
 * @returns WAT long date like "Tuesday, 1 December 2026".
 */
export function formatDate(date: Date | string = new Date()): string {
  return new Date(date).toLocaleDateString('en-GB', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * @param iso ISO 8601 UTC timestamp.
 * @returns Compact WAT date for tables, like "Tue 1 Dec 2026".
 */
export function formatShortDate(iso: string): string {
  // Built from parts so the output does not depend on the browser's punctuation rules.
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`
}

/**
 * @param date A Date (defaults to now).
 * @returns The WAT calendar date as `YYYY-MM-DD`.
 */
export function toWatDate(date: Date | string = new Date()): string {
  // The "en-CA" locale formats dates as YYYY-MM-DD.
  return new Date(date).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}

/** @returns Today's WAT calendar date as `YYYY-MM-DD`. */
export function todayWat(): string {
  return toWatDate()
}

/**
 * @param date A Date (defaults to now), used for its WAT hour.
 * @returns WAT greeting: morning 05–12, afternoon 12–17, evening 17–21, night 21–05.
 */
export function greeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(date),
  )
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Good night'
}

/** Parses `YYYY-MM-DD` to a UTC-midnight timestamp, or NaN if malformed. */
function ymdToUtcMs(ymd: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return NaN
  const [y, m, d] = ymd.split('-').map(Number)
  const ms = Date.UTC(y, m - 1, d)
  // Reject rolled-over dates such as 2026-02-31.
  return new Date(ms).toISOString().slice(0, 10) === ymd ? ms : NaN
}

/** @returns True if `ymd` is a real `YYYY-MM-DD` calendar date. */
export function isValidYmd(ymd: string): boolean {
  return !Number.isNaN(ymdToUtcMs(ymd))
}

/**
 * @param ymd A `YYYY-MM-DD` date.
 * @param days Days to add (may be negative).
 * @returns The shifted `YYYY-MM-DD` date.
 */
export function addDays(ymd: string, days: number): string {
  return new Date(ymdToUtcMs(ymd) + days * MS_PER_DAY).toISOString().slice(0, 10)
}

/**
 * Inclusive number of calendar days between two dates.
 * @returns e.g. 1 when from === to; NaN if either date is invalid.
 */
export function daysInclusive(from: string, to: string): number {
  return Math.round((ymdToUtcMs(to) - ymdToUtcMs(from)) / MS_PER_DAY) + 1
}

/**
 * UTC instant at which a WAT calendar day starts. Use this for filtering: store UTC,
 * filter by WAT day boundaries (`from` start inclusive, `to` end inclusive).
 * @param ymd A WAT `YYYY-MM-DD` date.
 * @returns Milliseconds since the epoch.
 */
export function watDayStartMs(ymd: string): number {
  return ymdToUtcMs(ymd) - WAT_OFFSET_MS
}

/** Quick date-range presets offered on the attendance tab. */
export type RangePreset = 'today' | 'week' | 'month' | 'custom'

/** An inclusive WAT date range. */
export interface DateRange {
  from: string
  to: string
}

/**
 * Resolves a preset to concrete dates. Weeks start on Monday; "This week" and "This month"
 * run from the start of the period through today.
 * @param preset today | week | month (custom has no preset dates).
 * @param now Reference instant (defaults to now).
 * @returns The inclusive WAT range.
 */
export function presetRange(preset: Exclude<RangePreset, 'custom'>, now: Date = new Date()): DateRange {
  const today = toWatDate(now)
  if (preset === 'today') return { from: today, to: today }
  if (preset === 'month') return { from: `${today.slice(0, 8)}01`, to: today }
  // Monday = 0 … Sunday = 6. getUTCDay() is Sunday = 0, so shift by one.
  const dow = (new Date(ymdToUtcMs(today)).getUTCDay() + 6) % 7
  return { from: addDays(today, -dow), to: today }
}

/**
 * @param iso ISO 8601 UTC timestamp.
 * @returns 24-hour WAT time like "08:42", used in the CSV export (sorts and parses cleanly in Excel).
 */
export function formatTime24(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
}
