/**
 * main.tsx — application entry point.
 *
 * Optionally starts the MSW mock API (VITE_USE_MOCKS=true), then mounts <App />
 * inside the Chakra provider. To use the real API set VITE_USE_MOCKS=false.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { env } from './config/env'
import { AppProvider } from './theme/AppProvider'

/** Starts mocks first (if enabled) so the very first request is already intercepted. */
async function bootstrap() {
  if (env.useMocks) {
    const { startMocks } = await import('./mocks/browser')
    await startMocks()
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProvider>
        <App />
      </AppProvider>
    </StrictMode>,
  )
}

void bootstrap()
