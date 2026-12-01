/**
 * lib/username.ts — pure functions to normalise and validate the AD username.
 *
 * No React, no network. The front end sends ONLY `firstName.lastName`; the backend adds
 * the domain (UPN or DOMAIN\user), so that format lives in one place.
 * TODO(open-item-6): IT to confirm username exceptions (duplicates like `firstName.lastName2`,
 * hyphenated surnames). Validation is deliberately light so such names are accepted.
 */
import { env } from '../config/env'

/**
 * Cleans what the user typed or pasted into a bare username.
 *
 * Why: staff often paste their full email. Rather than reject it we strip the company
 * domain. Trimming and lowercasing avoid "Jane.Doe " failing against a case-insensitive AD.
 * @param raw The raw field value.
 * @returns Trimmed, lowercased username with a trailing `@<company domain>` removed.
 */
export function normaliseUsername(raw: string): string {
  const cleaned = raw.trim().toLowerCase()
  const suffix = `@${env.emailDomain.toLowerCase()}`
  return cleaned.endsWith(suffix) ? cleaned.slice(0, -suffix.length) : cleaned
}

/** Result of {@link validateUsername}: `null` when valid, otherwise a user-facing message. */
export type UsernameError = string | null

/**
 * Light client-side validation of an ALREADY NORMALISED username. Whether the account
 * exists is for the backend/AD to decide (and its errors never reveal that).
 * @param username Output of {@link normaliseUsername}.
 * @returns An error message, or null if the value may be submitted.
 */
export function validateUsername(username: string): UsernameError {
  if (username.length === 0) return 'Enter your username.'
  if (/\s/.test(username)) return 'Your username should not contain spaces.'
  // Any "@" left after stripping the company domain means a different domain was entered.
  if (username.includes('@')) return `Enter just your username, without @ or a domain.`
  return null
}
