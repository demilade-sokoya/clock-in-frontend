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
import { formatDate, formatTime, greeting } from '../lib/time'
import { toaster } from '../theme/toaster'

/** Failure shown under the Clock in button: wrong network, or anything else (retryable). */
type ActionError = 'offsite' | 'generic' | null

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
    <Stack gap="1" align="center" textAlign="center" py="2">
      {/* Drawn check mark (not an emoji) confirming the recorded state. */}
      <Box color="brand.solid" mb="3" aria-hidden="true">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2.5" />
          <path d="M14 25l7 7 13-15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Box>
      <Heading size="2xl" fontWeight="semibold" color="brand.fg" css={{ fontVariantNumeric: 'tabular-nums' }}>
        Clocked in at {formatTime(record.clockedInAt)}
      </Heading>
      <Text color="fg.muted">{formatDate(record.clockedInAt)}</Text>
    </Stack>
  )
}

/** @returns The Clock-In page. */
export default function ClockInPage() {
  const { user, signOut, isAdmin } = useSession()
  const [today, setToday] = useState<TodayState>({ kind: 'loading' })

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
  }, [loadToday])

  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<ActionError>(null)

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
    <AuthLayout>
      <Stack gap="6">
        {/* Header: admins get a shortcut to the dashboard; everyone gets Sign out. */}
        <Flex justify={isAdmin ? 'space-between' : 'flex-end'} align="center" gap="3" wrap="wrap">
          {isAdmin && (
            // Cosmetic only: the backend enforces the admin role on every /admin/* call.
            <Button asChild variant="outline" size="sm" minH="11">
              <RouterLink to="/admin">Admin dashboard</RouterLink>
            </Button>
          )}
          <Button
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
          </Button>
        </Flex>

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
            <Stack gap="1">
              <Heading size="2xl" fontWeight="semibold">
                {greeting()}, {user?.firstName}
              </Heading>
              <Text color="fg.muted">{formatDate()}</Text>
            </Stack>
            {actionError && (
              <Alert.Root status="error" role="alert">
                <Alert.Indicator />
                <Alert.Title>
                  {actionError === 'offsite'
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
              loading={submitting}
              disabled={submitting}
              onClick={handleClockIn}
            >
              {actionError === 'generic' ? 'Try again' : 'Clock in'}
            </Button>
          </Stack>
        )}

      </Stack>
    </AuthLayout>
  )
}
