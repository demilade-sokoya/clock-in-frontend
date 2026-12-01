/**
 * lib/time.ts — timestamp and greeting formatting (pure functions).
 *
 * The API returns ISO 8601 UTC strings; the server-returned value is the authoritative
 * clock-in time. We only format it in the user's LOCAL time zone and locale here.
 */

/**
 * @param iso ISO 8601 UTC timestamp, e.g. "2026-12-01T07:42:00Z".
 * @returns Local time like "8:42 AM" (format follows the browser locale).
 */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/**
 * @param date A Date (defaults to now).
 * @returns Local long date like "Monday, 1 December 2026".
 */
export function formatDate(date: Date | string = new Date()): string {
  return new Date(date).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * @param date A Date (defaults to now), used for its local hour.
 * @returns "Good morning" (before 12:00), "Good afternoon" (before 17:00), else "Good evening".
 */
export function greeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
