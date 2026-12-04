/**
 * auth/SessionProvider.tsx — holds the signed-in user (and their roles) for the whole app.
 *
 * On mount it asks the backend whether a session cookie is still valid (via authService).
 * It also registers the global 401 handler: any 401 from any API call clears the local
 * session, which makes the route guard send the user back to /login.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Me, Role } from '../api/types'
import { request, setUnauthorizedHandler } from '../api/client'
import { clearSessionActivity, markSessionActive, watchInactivity } from './inactivity'
import * as authService from './authService'
import { SessionContext, type SessionStatus, type SessionValue } from './session-context'

const NO_ROLES: Role[] = []

/**
 * @param props.children The app tree that needs session access.
 * @returns The tree wrapped in a SessionContext provider.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [user, setUser] = useState<Me | null>(null)

  const clear = useCallback(() => {
    clearSessionActivity()
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  // Startup check: is there already a valid long-lived session cookie?
  useEffect(() => {
    let cancelled = false
    authService
      .getSession()
      .then((me) => {
        if (cancelled) return
        if (me) {
          setUser(me)
          setStatus('authenticated')
        } else clear()
      })
      // Network/server failure at startup: treat as signed out so Login can show its own errors.
      .catch(() => !cancelled && clear())
    return () => {
      cancelled = true
    }
  }, [clear])

  // Any 401 from any API call → back to Login.
  useEffect(() => {
    setUnauthorizedHandler(clear)
    return () => setUnauthorizedHandler(undefined)
  }, [clear])

  const signIn = useCallback(async (username: string, password: string, recoveryId?: string) => {
    const me = await authService.login(username, password, recoveryId)
    markSessionActive()
    setUser(me)
    setStatus('authenticated')
  }, [])

  const signOut = useCallback(async () => {
    clear()
    await authService.logout()
  }, [clear])

  useEffect(() => {
    if (status !== 'authenticated' || user?.persistentBrowser) return
    return watchInactivity(
      () => { void signOut() },
      () => { void request('POST', '/auth/activity').catch(() => { /* 401 already clears the session. */ }) },
    )
  }, [status, signOut, user?.persistentBrowser])

  const refresh = useCallback(async () => {
    try {
      const me = await authService.getSession()
      if (me) setUser(me)
      else clear()
    } catch {
      // Keep the current state on a network blip; the next call will surface the real problem.
    }
  }, [clear])

  const roles = user?.roles ?? NO_ROLES

  const value = useMemo<SessionValue>(
    () => ({ status, user, roles, isAdmin: roles.includes('admin') || roles.includes('superadmin'), signIn, signOut, refresh }),
    [status, user, roles, signIn, signOut, refresh],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
