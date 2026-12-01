/**
 * pages/admin/AttendanceTab.tsx — the Attendance tab (read-only).
 *
 * Lists clock-in records from GET /admin/attendance, sorted and paginated server-side.
 * The sort, page (and, in later commits, search and date range) live in the URL query
 * string so a refresh or a shared link shows the same view.
 * Talks to: src/api/admin.ts → listAttendance.
 */
import { Alert, Button, Flex, Stack, Text } from '@chakra-ui/react'
import { listAttendance } from '../../api/admin'
import type { AttendanceSort } from '../../api/types'
import { AttendanceTable } from '../../components/admin/AttendanceTable'
import { Pagination } from '../../components/admin/Pagination'
import { useQueryState } from '../../hooks/useQueryState'
import { presetRange } from '../../lib/time'
import { useAdminQuery } from './useAdminQuery'

const PAGE_SIZE = 25
const SORTS: AttendanceSort[] = ['clockedInAt:desc', 'clockedInAt:asc', 'name:asc', 'name:desc']

/** @returns The Attendance tab. */
export default function AttendanceTab() {
  const [params, update] = useQueryState()

  const sortParam = params.get('sort') as AttendanceSort | null
  const sort: AttendanceSort = sortParam && SORTS.includes(sortParam) ? sortParam : 'clockedInAt:desc'
  const page = Math.max(1, Number(params.get('page')) || 1)
  // Today in WAT is the default range (date filter controls arrive in a later commit).
  const { from, to } = presetRange('today')

  const query = { from, to, page, pageSize: PAGE_SIZE, sort }
  const { state, reload } = useAdminQuery(() => listAttendance(query), JSON.stringify(query))

  return (
    <Stack gap="4">
      <Flex justify="space-between" align="center" gap="3" wrap="wrap">
        <Text color="fg.muted" aria-live="polite">
          {state.status === 'ready' ? `${state.data.total} ${state.data.total === 1 ? 'record' : 'records'}` : ' '}
        </Text>
      </Flex>

      {state.status === 'error' ? (
        <Stack gap="3" align="flex-start">
          <Alert.Root status="error" role="alert">
            <Alert.Indicator />
            <Alert.Title>Something went wrong loading attendance.</Alert.Title>
          </Alert.Root>
          <Button variant="outline" minH="11" onClick={reload}>
            Try again
          </Button>
        </Stack>
      ) : (
        <>
          <AttendanceTable
            rows={state.status === 'ready' ? state.data.items : null}
            sort={sort}
            // A new sort order changes what page 1 means, so go back to the first page.
            onSortChange={(next) => update({ sort: next === 'clockedInAt:desc' ? undefined : next, page: undefined })}
          />
          {state.status === 'ready' && (
            <Pagination
              page={state.data.page}
              pageSize={state.data.pageSize}
              total={state.data.total}
              onPageChange={(next) => update({ page: next === 1 ? undefined : String(next) })}
            />
          )}
        </>
      )}
    </Stack>
  )
}
