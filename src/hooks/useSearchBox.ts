/**
 * hooks/useSearchBox.ts — a search input that is responsive to typing but only updates the
 * committed value (and so the URL and the server query) once the user pauses.
 * No network access of its own; the caller reacts to `commit`.
 */
import { useEffect, useRef, useState } from 'react'
import { useDebouncedValue } from './useDebouncedValue'

/**
 * @param committed The search text currently applied (e.g. the `q` URL param).
 * @param commit Called with the trimmed text once typing has paused for `delayMs`.
 * @param delayMs Debounce delay (default 300).
 * @returns `[text, setText]` to bind to the input.
 */
export function useSearchBox(committed: string, commit: (q: string) => void, delayMs = 300) {
  const [text, setText] = useState(committed)
  const debounced = useDebouncedValue(text, delayMs).trim()

  // Read the latest values inside the effect without re-running it on every render.
  const commitRef = useRef(commit)
  commitRef.current = commit
  const committedRef = useRef(committed)
  committedRef.current = committed

  useEffect(() => {
    if (debounced !== committedRef.current) commitRef.current(debounced)
  }, [debounced])

  return [text, setText] as const
}
