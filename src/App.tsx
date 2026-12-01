/**
 * App.tsx — root component: session provider + routes.
 *
 *   /login                → LoginPage   (redirects to /clock-in if already signed in)
 *   /clock-in             → ClockInPage (RequireAuth)
 *   /admin/attendance     → admin dashboard, Attendance tab (RequireAuth + RequireAdmin)
 *   /admin/staff          → admin dashboard, Staff tab      (RequireAuth + RequireAdmin)
 *   anything else         → /clock-in (which bounces to /login when signed out)
 *
 * Route guards only decide what the user SEES. The backend enforces the admin role.
 */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAdmin } from './auth/RequireAdmin'
import { RequireAuth } from './auth/RequireAuth'
import { SessionProvider } from './auth/SessionProvider'
import { MockBanner } from './mocks/MockBanner'
import ClockInPage from './pages/ClockInPage'
import LoginPage from './pages/LoginPage'
import AdminLayout from './pages/admin/AdminLayout'
import AttendanceTab from './pages/admin/AttendanceTab'
import StaffTab from './pages/admin/StaffTab'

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
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="attendance" replace />} />
            <Route path="attendance" element={<AttendanceTab />} />
            <Route path="staff" element={<StaffTab />} />
          </Route>
          <Route path="*" element={<Navigate to="/clock-in" replace />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  )
}
