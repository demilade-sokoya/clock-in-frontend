/**
 * mocks/browser.ts — starts the MSW service worker in the browser.
 *
 * Imported dynamically from main.tsx ONLY when VITE_USE_MOCKS is true, so the mock
 * code is not needed at runtime against the real API.
 */
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { captureMockSwitch } from './switches'

/**
 * Captures the `?mock=` switch and starts intercepting requests.
 * @returns A promise that resolves once the worker is ready (render the app after it).
 */
export async function startMocks(): Promise<void> {
  captureMockSwitch()
  const worker = setupWorker(...handlers)
  await worker.start({
    onUnhandledRequest: 'bypass', // let Vite's own asset requests through
    quiet: true,
  })
}
