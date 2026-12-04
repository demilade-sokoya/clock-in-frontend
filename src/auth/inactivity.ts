export const ACTIVITY_KEY = 'clockin.lastActivity'
export const IDLE_TIMEOUT_MS = 10 * 60 * 1000

export function markSessionActive(): void {
  try { window.localStorage.setItem(ACTIVITY_KEY, String(Date.now())) } catch { /* Storage can be disabled. */ }
}

export function clearSessionActivity(): void {
  try { window.localStorage.removeItem(ACTIVITY_KEY) } catch { /* Storage can be disabled. */ }
}

/** Tracks real interaction, including activity/sign-out in other tabs. Timers never extend the session. */
export function watchInactivity(onExpire: () => void, onActivity: () => void): () => void {
  const read = () => {
    try {
      const value = Number(window.localStorage.getItem(ACTIVITY_KEY))
      return Number.isFinite(value) && value > 0 ? Math.min(value, Date.now()) : undefined
    } catch { return undefined }
  }
  let lastActivity = read() ?? Date.now()
  let lastSaved = lastActivity
  let lastHeartbeat = Date.now()
  let stopped = false
  const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']

  const expire = () => {
    if (stopped) return
    stop()
    onExpire()
  }
  const check = () => {
    lastActivity = Math.max(lastActivity, read() ?? lastActivity)
    if (Date.now() - lastActivity >= IDLE_TIMEOUT_MS) expire()
  }
  const interact = () => {
    check() // Interaction after expiry must not revive a stale session.
    if (stopped) return
    lastActivity = Date.now()
    if (lastActivity - lastSaved >= 1000) { markSessionActive(); lastSaved = lastActivity }
    if (lastActivity - lastHeartbeat >= 60_000) { lastHeartbeat = lastActivity; onActivity() }
  }
  const storage = (event: StorageEvent) => {
    if (event.key !== ACTIVITY_KEY && event.key !== null) return
    if (event.newValue === null) { expire(); return }
    check()
  }
  const timer = window.setInterval(check, 15_000)
  function stop() {
    stopped = true
    window.clearInterval(timer)
    for (const event of events) window.removeEventListener(event, interact)
    window.removeEventListener('focus', check)
    window.removeEventListener('storage', storage)
  }
  for (const event of events) window.addEventListener(event, interact, { passive: true })
  window.addEventListener('focus', check)
  window.addEventListener('storage', storage)
  check()
  return stop
}
