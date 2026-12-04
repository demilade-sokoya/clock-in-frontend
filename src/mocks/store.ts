/**
 * mocks/store.ts — in-memory fake staff directory for the mock server.
 *
 * Role changes made in the admin dashboard persist here for the session (they reset on a
 * full page reload, as the brief specifies "in memory"). Not used when mocks are off.
 */
import type { Role, StaffMember } from '../api/types'
import { seedStaff } from './data'

let staff: StaffMember[] = seedStaff()

/** @returns The live staff list (mutated by role changes). */
export function getStaff(): StaffMember[] {
  return staff
}

/** @returns The staff member with this username, or undefined. */
export function findStaffByUsername(username: string): StaffMember | undefined {
  return staff.find((s) => s.username === username.toLowerCase())
}

/**
 * Makes sure a signed-in username has a staff record. Mock logins accept any username, so a
 * username that isn't in the seed is added as an admin: that way you can open the dashboard
 * straight after signing in. (The real backend maps the AD account to an existing staff record.)
 * @param username `firstName.lastName`.
 * @returns The existing or newly created staff member.
 */
export function ensureStaff(username: string): StaffMember {
  const existing = findStaffByUsername(username)
  if (existing) return existing
  const name = username
    .split('.')
    .map((part) => part.replace(/\d+$/, ''))
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
  const created: StaffMember = {
    id: `staff-${String(staff.length + 1).padStart(3, '0')}`,
    name: name || username,
    username: username.toLowerCase(),
    roles: ['employee', 'admin'],
    accountStatus: 'active',
    browserStatus: 'registered',
  }
  staff = [...staff, created]
  return created
}

/** @returns How many staff currently hold the admin role. */
export function adminCount(): number {
  return staff.filter((s) => s.roles.includes('admin')).length
}

/**
 * Adds or removes the admin role (everyone keeps `employee`).
 * @param id Staff ID.
 * @param admin True to grant, false to remove.
 * @returns The updated member, or undefined when the ID is unknown.
 */
export function setAdmin(id: string, admin: boolean): StaffMember | undefined {
  const member = staff.find((s) => s.id === id)
  if (!member) return undefined
  const roles: Role[] = admin ? ['employee', 'admin'] : ['employee']
  member.roles = roles
  return member
}
