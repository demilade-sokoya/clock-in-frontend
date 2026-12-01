/**
 * auth/session-context.ts — React context + hook for the current session.
 * Kept separate from SessionProvider.tsx so that file only exports a component.
 */
import { createContext, useContext } from 'react'
import type { Me } from '../api/types'

/** 'loading' = startup session check in flight; shown as a skeleton/spinner by the route guard. */
export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface SessionValue {
  status: SessionStatus
  /** The signed-in staff member (only when status is 'authenticated'). */
  user: Me | null
  /**
   * Signs in. Resolves on success.
   * @throws {ApiError} see authService.login.
   */
  signIn: (username: string, password: string) => Promise<void>
  /** Signs out on the server and clears local state. Never throws. */
  signOut: () => Promise<void>
}

export const SessionContext = createContext<SessionValue | null>(null)

/**
 * Reads the session. Must be used under <SessionProvider>.
 * @returns The current session value.
 * @throws Error if used outside the provider.
 */
export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside <SessionProvider>')
  return value
}
