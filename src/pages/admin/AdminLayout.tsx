/**
 * pages/admin/AdminLayout.tsx — shell for the admin dashboard (/admin/*).
 *
 * Renders the header (title, Back to clock-in, Sign out), the two tabs (Attendance, Staff,
 * reflected in the URL so a refresh keeps the tab) and the active tab via <Outlet />.
 * Also owns the dashboard-wide error states (see admin-context.ts):
 *  - off the office network → a full-page message replaces the whole dashboard;
 *  - lost admin role → toast and redirect to /clock-in.
 * Talks to: nothing directly; the tabs call src/api/admin.ts.
 */
import { Box, Button, Center, Flex, Heading, Image, Stack, Tabs } from '@chakra-ui/react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useSession } from '../../auth/session-context'
import logo from '../../assets/logo.webp'
import { toaster } from '../../theme/toaster'
import { AdminContext, type AdminContextValue } from './admin-context'

/** A quiet underlined text link-button, shared by the header actions. */
const quietLink = {
  variant: 'plain' as const,
  size: 'sm' as const,
  minH: '11',
  color: 'fg.muted',
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
  _hover: { color: 'brand.fg' },
}

/** @returns The admin dashboard shell. */
export default function AdminLayout() {
  const { user, signOut, refresh } = useSession()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [offNetwork, setOffNetwork] = useState(false)
  // Several requests can fail at once (e.g. list + count); only react to FORBIDDEN once.
  const handledForbidden = useRef(false)

  const reportError = useCallback(
    (error: unknown): boolean => {
      if (!(error instanceof ApiError)) return false

      if (error.code === 'NOT_ON_OFFICE_NETWORK') {
        // BACKEND: 403 NOT_ON_OFFICE_NETWORK on any /admin/* endpoint (office network check).
        setOffNetwork(true)
        return true
      }

      if (error.code === 'FORBIDDEN') {
        // BACKEND: 403 FORBIDDEN on any /admin/* endpoint = the caller is not (or no longer) an admin.
        if (!handledForbidden.current) {
          handledForbidden.current = true
          toaster.create({ type: 'error', title: 'You no longer have admin access' })
          // Refresh /me so the Admin dashboard button disappears; then leave the dashboard.
          void refresh()
          navigate('/clock-in', { replace: true })
        }
        return true
      }

      return false
    },
    [navigate, refresh],
  )

  const context = useMemo<AdminContextValue>(() => ({ reportError }), [reportError])
  const activeTab = pathname.endsWith('/staff') ? 'staff' : 'attendance'

  if (offNetwork) {
    return (
      <Center minH="100dvh" px="6">
        <Stack gap="5" align="center" textAlign="center" maxW="md">
          <Image src={logo} alt="Greenwich Bank" h="12" w="auto" />
          <Heading size="xl" fontWeight="semibold">
            The admin dashboard is only available on the office network.
          </Heading>
          <Button asChild colorPalette="brand" minH="11">
            <RouterLink to="/clock-in">Back to clock-in</RouterLink>
          </Button>
        </Stack>
      </Center>
    )
  }

  return (
    <AdminContext.Provider value={context}>
      <Box bg="gray.50" minH="100dvh">
      <Box maxW="1440px" mx="auto" px={{ base: '4', md: '8' }} py={{ base: '4', md: '8' }}>
        <Flex as="header" justify="space-between" align="center" gap="4" wrap="wrap">
          <Flex align="center" gap="4">
            <Image src={logo} alt="Greenwich Bank" h="9" w="auto" />
            <Heading as="h1" size="xl" fontWeight="semibold">
              Admin dashboard
            </Heading>
          </Flex>
          <Flex align="center" gap="2">
            <Button asChild {...quietLink}>
              <RouterLink to="/clock-in">Back to clock-in</RouterLink>
            </Button>
            {!user?.persistentBrowser && <Button {...quietLink} onClick={() => void signOut()}>
              Sign out
            </Button>}
          </Flex>
        </Flex>

        <Tabs.Root value={activeTab} mt="6" variant="line">
          <Tabs.List>
            <Tabs.Trigger value="attendance" asChild minH="11">
              <RouterLink to="/admin/attendance">Attendance</RouterLink>
            </Tabs.Trigger>
            <Tabs.Trigger value="staff" asChild minH="11">
              <RouterLink to="/admin/staff">Staff</RouterLink>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>

        <Box pt="6">
          <Outlet />
        </Box>
      </Box>
      </Box>
    </AdminContext.Provider>
  )
}
