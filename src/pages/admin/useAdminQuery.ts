/**
 * pages/admin/useAdminQuery.ts — loads one admin list and tracks loading / ready / error.
 *
 * Re-fetches whenever `key` changes (a string describing the current filters/page) or
 * `reload()` is called ("Try again"). Ignores stale responses. Dashboard-wide errors
 * (off-network, lost admin role) are passed to AdminLayout via useAdmin().reportError and
 * do NOT become a local error state.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdmin } from './admin-context'

export type QueryState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

/**
 * @param fetcher Calls one src/api/admin.ts function with the current filters.
 * @param key Changes whenever the filters change; triggers a new fetch.
 * @returns `state` plus `reload()` to retry after an error.
 */
export function useAdminQuery<T>(fetcher: () => Promise<T>, key: string) {
  const { reportError } = useAdmin()
  const [state, setState] = useState<QueryState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // Always call the latest fetcher without making it an effect dependency.
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fetcherRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        // Globally handled errors leave the layout to take over; anything else shows "Try again".
        if (!reportError(error)) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [key, attempt, reportError])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, reload }
}
