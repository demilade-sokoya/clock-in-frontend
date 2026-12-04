/**
 * pages/ClockInPage.tsx — the Clock-In screen (/clock-in, requires auth).
 *
 * Shows either a big "Clock in" button (not clocked in today) or a status view
 * ("Clocked in at 8:42 AM"). There is no clock-out.
 * Talks to: GET /attendance/today and POST /attendance/clock-in (src/api/attendance.ts).
 * The staff name comes from the session (GET /me, fetched by SessionProvider), so /me and
 * /attendance/today are both requested when this screen first loads.
 */
import { Alert, Box, Button, Flex, Heading, Skeleton, Stack, Text } from '@chakra-ui/react'
import { useCallback, useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { clockIn, getToday } from '../api/attendance'
import { ApiError } from '../api/client'
import type { ClockInRecord } from '../api/types'
import { useSession } from '../auth/session-context'
import { AuthLayout } from '../components/AuthLayout'
import { AttendanceIcon } from '../components/AttendanceIcon'
import { formatDate, formatTime, formatTime24, greeting, toWatDate } from '../lib/time'
import { toaster } from '../theme/toaster'

/** Failure shown under the Clock in button: wrong network, or anything else (retryable). */
type ActionError = 'offsite' | 'generic' | 'device-used' | 'device-required' | null

/** What the page knows about today: still loading, failed to load, or a result. */
type TodayState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; record: ClockInRecord | null }

/** Placeholder shown while GET /attendance/today is in flight. */
function LoadingSkeleton() {
  return (
    <Stack gap="4" aria-busy="true" aria-label="Loading">
      <Skeleton h="8" w="70%" />
      <Skeleton h="5" w="50%" />
      <Skeleton h="16" w="full" />
    </Stack>
  )
}

/**
 * The status view: shown after clocking in, and on any later visit that day.
 * @param props.record The server's clock-in record (authoritative time).
 */
function StatusView({ record }: { record: ClockInRecord }) {
  return (
    <Stack gap="3" align="center" textAlign="center" py="7" px="4" bg="brand.subtle" borderWidth="1px" borderColor="brand.100" borderRadius="2xl" role="status">
      {/* Drawn check mark (not an emoji) confirming the recorded state. */}
      <Box color="brand.solid" mb="3" aria-hidden="true">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2.5" />
          <path d="M14 25l7 7 13-15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Box>
      <Heading size="lg" fontWeight="semibold" color="brand.fg">
        You're checked in
      </Heading>
      <Text fontSize="xs" fontWeight="medium" color="brand.fg" textTransform="uppercase" letterSpacing="0.08em">Recorded arrival time</Text>
      <Text fontSize={{ base: '2xl', md: '3xl' }} fontWeight="semibold" color="brand.800" css={{ fontVariantNumeric: 'tabular-nums' }}>{formatTime(record.clockedInAt)} <Text as="span" fontSize="sm">WAT</Text></Text>
      <Text fontSize="sm" color="brand.fg">{formatDate(record.clockedInAt)}</Text>
      <Text fontSize="sm" color="fg.muted">Your attendance for today has been saved.</Text>
    </Stack>
  )
}

/** @returns The Clock-In page. */
export default function ClockInPage() {
  const { user, signOut, isAdmin } = useSession()
  const [today, setToday] = useState<TodayState>({ kind: 'loading' })
  const [now, setNow] = useState(() => new Date())
  const day = toWatDate(now)
  useEffect(() => {
    const refreshTime = () => setNow(new Date())
    const timer = window.setInterval(refreshTime, 1_000)
    window.addEventListener('focus', refreshTime)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshTime)
    }
  }, [])

  const loadToday = useCallback(async () => {
    setToday({ kind: 'loading' })
    try {
      // BACKEND: GET /attendance/today → { clockedIn, clockedInAt? }.
      const result = await getToday()
      const record = result.clockedIn && result.clockedInAt
        ? { clockedInAt: result.clockedInAt }
        : null
      setToday({ kind: 'ready', record })
    } catch {
      // A 401 is handled globally (back to Login); anything else is shown with a retry.
      setToday({ kind: 'error' })
    }
  }, [])

  useEffect(() => {
    void loadToday()
  }, [loadToday, day])

  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<ActionError>(null)
  const [deviceErrorMessage, setDeviceErrorMessage] = useState('')

  /** Sends the clock-in and switches to the status view on success (or on a 409). */
  async function handleClockIn() {
    if (submitting) return // prevents double clock-ins alongside the disabled button
    setSubmitting(true)
    setActionError(null)
    try {
      // BACKEND: POST /attendance/clock-in → 201 { clockedInAt }.
      const record = await clockIn()
      setToday({ kind: 'ready', record })
      toaster.create({
        type: 'success',
        // The SERVER's timestamp is authoritative, shown in WAT.
        title: `You clocked in at ${formatTime(record.clockedInAt)}`,
      })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ALREADY_CLOCKED_IN' && error.body) {
        // Why this is NOT an error: the user's goal (be clocked in) is already met, e.g. they
        // clocked in on another device. Show the existing record instead of scaring them.
        // BACKEND: the 409 body must include `clockedInAt` at the top level.
        const { clockedInAt } = error.body as unknown as ClockInRecord
        setToday({ kind: 'ready', record: { clockedInAt } })
      } else if (error instanceof ApiError && error.code === 'DEVICE_ALREADY_USED') {
        setDeviceErrorMessage(error.message)
        setActionError('device-used')
      } else if (error instanceof ApiError && error.code === 'DEVICE_IDENTITY_REQUIRED') {
        setDeviceErrorMessage(error.message)
        setActionError('device-required')
      } else if (error instanceof ApiError && error.code === 'NOT_ON_OFFICE_NETWORK') {
        // TODO(open-item-3): confirm whether the existing API already enforces the office network
        // and which error it returns; adjust the code handled here if it differs.
        // BACKEND: 403 NOT_ON_OFFICE_NETWORK — the server checks the office network.
        setActionError('offsite')
      } else {
        // 401 is handled globally (back to Login); everything else offers a retry.
        setActionError('generic')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout cardWidth="520px">
      <Stack gap="6">
        {/* Header: admins get a shortcut to the dashboard; everyone gets Sign out. */}
        <Flex justify={isAdmin ? 'space-between' : 'flex-end'} align="center" gap="3" wrap="wrap">
          {isAdmin && (
            // Cosmetic only: the backend enforces the admin role on every /admin/* call.
            <Button asChild variant="outline" size="sm" minH="11">
              <RouterLink to="/admin">Admin dashboard</RouterLink>
            </Button>
          )}
          {!user?.persistentBrowser && <Button
            variant="plain"
            size="sm"
            minH="11"
            color="fg.muted"
            textDecoration="underline"
            textUnderlineOffset="3px"
            _hover={{ color: 'brand.fg' }}
            onClick={() => void signOut()}
          >
            Sign out
          </Button>}
        </Flex>

        <Stack gap="2" textAlign="center">
          <Text fontSize="xs" fontWeight="semibold" letterSpacing="0.12em" textTransform="uppercase" color="brand.fg">Staff attendance</Text>
          <Heading size="2xl" fontWeight="semibold">{greeting(now)}, {user?.firstName}</Heading>
          <Text color="fg.muted" fontSize="sm">{formatDate(now)}</Text>
        </Stack>
        <Stack gap="2" align="center" py="6" borderWidth="1px" borderColor="gray.200" borderRadius="2xl" bg="gray.50">
          <Flex align="center" gap="2"><Box w="2" h="2" borderRadius="full" bg="brand.500" /><Text fontSize="xs" fontWeight="medium" color="fg.muted">LIVE WAT CLOCK</Text></Flex>
          <Text asChild fontSize={{ base: '4xl', md: '5xl' }} fontWeight="semibold" lineHeight="1.2" color="brand.800" letterSpacing="-0.03em" css={{ fontVariantNumeric: 'tabular-nums' }}><time dateTime={now.toISOString()}>{formatTime24(now.toISOString())}</time></Text>
          <Text fontSize="xs" color="fg.muted">West Africa Time · UTC+1</Text>
        </Stack>

        {today.kind === 'loading' && <LoadingSkeleton />}

        {today.kind === 'error' && (
          <Stack gap="4">
            <Alert.Root status="error" role="alert">
              <Alert.Indicator />
              <Alert.Title>Something went wrong. Please try again.</Alert.Title>
            </Alert.Root>
            <Button size="xl" minH="12" onClick={loadToday}>
              Try again
            </Button>
          </Stack>
        )}

        {today.kind === 'ready' && today.record && <StatusView record={today.record} />}

        {today.kind === 'ready' && !today.record && (
          <Stack gap="6">
            <Text textAlign="center" color="fg.muted" fontSize="sm">Ready to start your day? Record your arrival below.</Text>
            {actionError && (
              <Alert.Root status="error" role="alert">
                <Alert.Indicator />
                <Alert.Title>
                  {actionError === 'device-used'
                    ? deviceErrorMessage
                    : actionError === 'device-required'
                    ? deviceErrorMessage
                    : actionError === 'offsite'
                    ? 'You need to be connected to the office Wi-Fi to clock in.'
                    : 'Something went wrong. Please try again.'}
                </Alert.Title>
              </Alert.Root>
            )}
            <Button
              size="2xl"
              minH={{ base: '16', md: '20' }}
              fontSize="xl"
              colorPalette="brand"
              borderRadius="xl"
              boxShadow="0 8px 18px -8px rgba(10,95,53,0.5)"
              loading={submitting}
              disabled={submitting}
              onClick={handleClockIn}
            >
              <AttendanceIcon kind="clock" />
              {actionError === 'generic' ? 'Try again' : 'Clock In'}
            </Button>
          </Stack>
        )}

      </Stack>
    </AuthLayout>
  )
}

