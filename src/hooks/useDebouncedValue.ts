/**
 * hooks/useDebouncedValue.ts — delays a fast-changing value (e.g. a search box) so we
 * don't send a request on every keystroke. No network access of its own.
 */
import { useEffect, useState } from 'react'

/**
 * @param value The live value (e.g. what the user has typed).
 * @param delayMs How long the value must stay unchanged before it is returned (default 300).
 * @returns The value as it was `delayMs` ago, once it has settled.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
