/**
 * auth/SessionProvider.tsx — holds the signed-in user for the whole app.
 *
 * On mount it asks the backend whether a session cookie is still valid (via authService).
 * It also registers the global 401 handler: any 401 from any API call clears the local
 * session, which makes the route guard send the user back to /login.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Me } from '../api/types'
import { setUnauthorizedHandler } from '../api/client'
import * as authService from './authService'
import { SessionContext, type SessionStatus, type SessionValue } from './session-context'

/**
 * @param props.children The app tree that needs session access.
 * @returns The tree wrapped in a SessionContext provider.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [user, setUser] = useState<Me | null>(null)

  const clear = useCallback(() => {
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

  const signIn = useCallback(async (username: string, password: string) => {
    const me = await authService.login(username, password)
    setUser(me)
    setStatus('authenticated')
  }, [])

  const signOut = useCallback(async () => {
    await authService.logout()
    clear()
  }, [clear])

  const value = useMemo<SessionValue>(
    () => ({ status, user, signIn, signOut }),
    [status, user, signIn, signOut],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
