/**
 * App.tsx — root component: session provider + the two routes.
 *
 *   /login     → LoginPage   (redirects to /clock-in if already signed in)
 *   /clock-in  → ClockInPage (guarded by RequireAuth)
 *   anything else → /clock-in (which bounces to /login when signed out)
 */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { SessionProvider } from './auth/SessionProvider'
import { MockBanner } from './mocks/MockBanner'
import ClockInPage from './pages/ClockInPage'
import LoginPage from './pages/LoginPage'

/** @returns The routed application. */
export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <MockBanner />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/clock-in"
            element={
              <RequireAuth>
                <ClockInPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/clock-in" replace />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  )
}
