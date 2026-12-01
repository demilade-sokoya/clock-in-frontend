/**
 * hooks/useQueryState.ts — keeps search/filter/sort/page state in the URL query string.
 *
 * Why: a refresh or a shared link then shows exactly the same view. Uses React Router's
 * search params; no network access.
 */
import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Changes to apply: a string sets the param, `undefined` (or "") removes it. */
export type QueryChanges = Record<string, string | undefined>

/**
 * @returns `[params, update]` where `params` is the current URLSearchParams and
 *   `update(changes)` merges changes into the URL (replacing the history entry so the
 *   Back button isn't flooded with one entry per keystroke or click).
 */
export function useQueryState() {
  const [params, setParams] = useSearchParams()

  const update = useCallback(
    (changes: QueryChanges) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === '') next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return [params, update] as const
}
