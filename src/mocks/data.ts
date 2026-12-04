/**
 * mocks/data.ts — seeded fake staff and attendance for the mock admin dashboard.
 *
 * Deterministic (seeded pseudo-random numbers) so every reload shows the same data:
 * 42 staff (3 admins) and ~60 days of weekday clock-ins, enough for several pages of
 * results and for every date preset to have something to show. About one record in ten
 * has `machineName: null`, like a phone that reverse DNS can't resolve.
 * Used only by src/mocks/handlers.ts; never bundled when mocks are off.
 */
import type { AttendanceRecord, Role, StaffMember } from '../api/types'
import { addDays, todayWat, watDayStartMs } from '../lib/time'

/** An attendance record plus fields only the CSV export includes. */
export interface MockAttendance extends AttendanceRecord {
  userAgent: string
}

const FIRST_NAMES = [
  'Adaeze', 'Tunde', 'Ngozi', 'Emeka', 'Funmi', 'Chidi', 'Amina',
  'Seun', 'Ifeoma', 'Bola', 'Kelechi', 'Yetunde', 'Musa', 'Zainab',
]
const LAST_NAMES = [
  'Okafor', 'Balogun', 'Adeyemi', 'Nwosu', 'Ibrahim', 'Eze', 'Lawal',
  'Obi', 'Bello', 'Afolabi', 'Danjuma', 'Okonkwo', 'Salami', 'Uche',
]
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
]

/** Admins in the seed (indexes into the staff list). */
const ADMIN_INDEXES = new Set([0, 7, 19])
const STAFF_COUNT = 42
const DAYS = 60

/** Small deterministic PRNG (mulberry32): same seed, same sequence. */
function makeRandom(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** @returns A fresh copy of the seeded staff list (so role changes can mutate it freely). */
export function seedStaff(): StaffMember[] {
  return Array.from({ length: STAFF_COUNT }, (_, i) => {
    const first = FIRST_NAMES[i % 14]
    // Shifting the last-name index per block of 14 keeps every first+last pair unique.
    const last = LAST_NAMES[(i + Math.floor(i / 14)) % 14]
    const roles: Role[] = ADMIN_INDEXES.has(i) ? ['employee', 'admin'] : ['employee']
    return {
      id: `staff-${String(i + 1).padStart(3, '0')}`,
      name: `${first} ${last}`,
      username: `${first}.${last}`.toLowerCase(),
      roles,
      accountStatus: 'active',
      browserStatus: 'not_registered',
    }
  })
}

let cached: MockAttendance[] | null = null

/**
 * Builds (once) the seeded attendance records, oldest first.
 * @returns About 60 days of weekday clock-ins for the seeded staff, none in the future.
 */
export function seedAttendance(): MockAttendance[] {
  if (cached) return cached
  const random = makeRandom(20261201)
  const staff = seedStaff()
  const today = todayWat()
  const now = Date.now()
  const records: MockAttendance[] = []
  let counter = 1

  for (let offset = DAYS - 1; offset >= 0; offset--) {
    const day = addDays(today, -offset)
    // getUTCDay on a UTC-midnight date is the weekday of that calendar date.
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
    if (weekday === 0 || weekday === 6) continue

    staff.forEach((person, index) => {
      if (random() > 0.88) return // absent that day
      // Mostly between 07:45 and 09:00 WAT, with a tail of late arrivals.
      const minutes = 7 * 60 + 40 + Math.round((random() + random() + random()) * 40)
      const clockedInAt = watDayStartMs(day) + minutes * 60_000 + Math.floor(random() * 60) * 1000
      if (clockedInAt > now) return

      const onPhone = random() < 0.1
      const ip = onPhone ? `10.20.40.${20 + ((index * 3) % 200)}` : `10.20.${10 + Math.floor(index / 10)}.${2 + ((index * 7) % 240)}`
      records.push({
        id: `ATT-${String(counter++).padStart(6, '0')}`,
        employee: { id: person.id, name: person.name, username: person.username },
        clockedInAt: new Date(clockedInAt).toISOString(),
        device: {
          ip,
          machineName: onPhone ? null : `GBG-LT-${String(1000 + index * 13).padStart(4, '0')}.greenwichbank.local`,
        },
        userAgent: USER_AGENTS[onPhone ? 2 : index % 2],
      })
    })
  }

  cached = records
  return records
}
