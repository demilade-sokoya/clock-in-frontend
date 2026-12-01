/**
 * pages/admin/AttendanceTab.tsx — the Attendance tab (read-only).
 *
 * Lists clock-in records from GET /admin/attendance, searched, filtered, sorted and
 * paginated server-side. Search text, date range, sort and page all live in the URL query
 * string so a refresh or a shared link shows the same view.
 * Talks to: src/api/admin.ts → listAttendance.
 */
import { Alert, Button, Flex, Input, Stack, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { listAttendance } from '../../api/admin'
import type { AttendanceSort, Paginated, AttendanceRecord } from '../../api/types'
import { AttendanceTable } from '../../components/admin/AttendanceTable'
import { DateRangeFilter, type DateRangeValue } from '../../components/admin/DateRangeFilter'
import { ExportButton } from '../../components/admin/ExportButton'
import { Pagination } from '../../components/admin/Pagination'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useQueryState } from '../../hooks/useQueryState'
import { isValidYmd, presetRange, type RangePreset } from '../../lib/time'
import { useAdminQuery } from './useAdminQuery'

const PAGE_SIZE = 25
const SORTS: AttendanceSort[] = ['clockedInAt:desc', 'clockedInAt:asc', 'name:asc', 'name:desc']
const RANGES: RangePreset[] = ['today', 'week', 'month', 'custom']

/** @returns The Attendance tab. */
export default function AttendanceTab() {
  const [params, update] = useQueryState()

  // --- Read the view state from the URL (with safe defaults) ---
  const sortParam = params.get('sort') as AttendanceSort | null
  const sort: AttendanceSort = sortParam && SORTS.includes(sortParam) ? sortParam : 'clockedInAt:desc'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const rangeParam = params.get('range') as RangePreset | null
  const range: RangePreset = rangeParam && RANGES.includes(rangeParam) ? rangeParam : 'today'
  const { from, to } =
    range === 'custom'
      ? { from: params.get('from') ?? '', to: params.get('to') ?? '' }
      : presetRange(range)
  // A custom range can be half-filled or backwards while the user is still picking dates.
  const rangeValid = isValidYmd(from) && isValidYmd(to) && from <= to

  // --- Search box: type freely, query the server ~300ms after the user stops typing ---
  const [search, setSearch] = useState(q)
  const debouncedSearch = useDebouncedValue(search, 300).trim()
  useEffect(() => {
    // Changing the search changes the result set, so return to page 1.
    if (debouncedSearch !== q) update({ q: debouncedSearch, page: undefined })
    // `q` is intentionally not a dependency: we only react to the user's typing settling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const query = { q: q || undefined, from, to, page, pageSize: PAGE_SIZE, sort }
  const emptyPage: Paginated<AttendanceRecord> = { items: [], page: 1, pageSize: PAGE_SIZE, total: 0 }
  const { state, reload } = useAdminQuery(
    // An unusable custom range sends no request; the tab explains what is wrong instead.
    () => (rangeValid ? listAttendance(query) : Promise.resolve(emptyPage)),
    JSON.stringify(query),
  )

  function handleRangeChange(next: DateRangeValue) {
    // Presets are recomputed from today on every load, so only a custom range stores dates.
    update({
      range: next.range === 'today' ? undefined : next.range,
      from: next.range === 'custom' ? next.from : undefined,
      to: next.range === 'custom' ? next.to : undefined,
      page: undefined,
    })
  }

  return (
    <Stack gap="4">
      <Flex gap="4" align="flex-end" wrap="wrap" justify="space-between">
        <Flex gap="4" align="flex-end" wrap="wrap" flex="1">
          <Input
            type="search"
            size="md"
            minH="11"
            flex="1"
            minW="260px"
            maxW="440px"
            aria-label="Search attendance"
            placeholder="Search name, username, ID, IP or machine name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <DateRangeFilter range={range} from={from} to={to} onChange={handleRangeChange} />
        </Flex>
        <ExportButton q={q || undefined} from={from} to={to} />
      </Flex>

      <Text color="fg.muted" aria-live="polite" minH="6">
        {!rangeValid
          ? 'Choose a valid date range (the start date must be on or before the end date).'
          : state.status === 'ready'
            ? `${state.data.total} ${state.data.total === 1 ? 'record' : 'records'}`
            : ''}
      </Text>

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
