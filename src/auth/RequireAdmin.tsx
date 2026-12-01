/**
 * auth/RequireAdmin.tsx — route guard for admin-only pages.
 *
 * Use INSIDE <RequireAuth> (which handles "not signed in" → /login). A signed-in user
 * without the admin role is sent to /clock-in rather than shown a 404.
 * This is cosmetic: the backend enforces the admin role on every /admin/* endpoint.
 */
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useSession } from './session-context'

/**
 * @param props.children The admin page.
 * @returns The page for admins, otherwise a redirect to /clock-in.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useSession()
  if (!isAdmin) return <Navigate to="/clock-in" replace />
  return <>{children}</>
}
