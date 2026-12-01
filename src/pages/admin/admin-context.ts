/**
 * pages/admin/admin-context.ts — lets admin tabs hand shared error cases to AdminLayout.
 *
 * Two admin errors are handled for the whole dashboard, not per tab:
 *  - 403 NOT_ON_OFFICE_NETWORK → the layout replaces the dashboard with a full-page message.
 *  - 403 FORBIDDEN → the admin role was removed mid-session: toast, then back to /clock-in.
 */
import { createContext, useContext } from 'react'

export interface AdminContextValue {
  /**
   * Call from a catch block with whatever an admin request threw.
   * @returns true if the error was handled globally (the caller should stop), false if the
   *   caller should show its own error state.
   */
  reportError: (error: unknown) => boolean
}

export const AdminContext = createContext<AdminContextValue | null>(null)

/**
 * @returns The admin context. Must be used under <AdminLayout>.
 * @throws Error if used outside it.
 */
export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext)
  if (!value) throw new Error('useAdmin must be used inside <AdminLayout>')
  return value
}
