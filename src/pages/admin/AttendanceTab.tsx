/**
 * pages/admin/AttendanceTab.tsx — the Attendance tab (read-only).
 *
 * Lists clock-in records from GET /admin/attendance, searched, filtered, sorted and
 * paginated server-side. Search text, date range, sort and page all live in the URL query
 * string so a refresh or a shared link shows the same view.
 * Talks to: src/api/admin.ts → listAttendance.
 */
import { Alert, Box, Button, Flex, Heading, Input, Stack, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { listAttendance } from '../../api/admin'
import type { AttendanceSort, Paginated, AttendanceRecord } from '../../api/types'
import { AttendanceTable } from '../../components/admin/AttendanceTable'
import { SortIcon } from '../../components/admin/SortIcon'
import { AttendanceSummaryCards } from '../../components/admin/AttendanceSummaryCards'
import { MoreAttendanceFilters, type AttendanceFilterValue } from '../../components/admin/MoreAttendanceFilters'
import { ExportButton } from '../../components/admin/ExportButton'
import { Pagination } from '../../components/admin/Pagination'
import { useQueryState } from '../../hooks/useQueryState'
import { useSearchBox } from '../../hooks/useSearchBox'
import { isValidYmd, presetRange, toWatDate, type RangePreset } from '../../lib/time'
import { useAdminQuery } from './useAdminQuery'
import { env } from '../../config/env'

const PAGE_SIZE = 20
const SORTS: AttendanceSort[] = ['clockedInAt:desc', 'clockedInAt:asc', 'name:asc', 'name:desc']
const RANGES: RangePreset[] = ['today', 'week', 'month', 'custom']

/** @returns The Attendance tab. */
export default function AttendanceTab() {
  const [params, update] = useQueryState()
  const [now, setNow] = useState(() => new Date())
  const [filtersOpen, setFiltersOpen] = useState(false)
  const day = toWatDate(now)

  // --- Read the view state from the URL (with safe defaults) ---
  const sortParam = params.get('sort') as AttendanceSort | null
  const sort: AttendanceSort = sortParam && SORTS.includes(sortParam) ? sortParam : 'clockedInAt:desc'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const timeFrom = params.get('timeFrom') ?? ''
  const timeTo = params.get('timeTo') ?? ''
  const rangeParam = params.get('range') as RangePreset | null
  const range: RangePreset = rangeParam && RANGES.includes(rangeParam) ? rangeParam : 'today'
  const { from, to } =
    range === 'custom'
      ? { from: params.get('from') ?? '', to: params.get('to') ?? '' }
      : presetRange(range, now)
  // An open dashboard follows the new WAT day without retaining yesterday's page.
  useEffect(() => {
    const refreshDay = () => {
      const current = new Date()
      if (toWatDate(current) !== day) {
        setNow(current)
        if (range !== 'custom') update({ page: undefined })
      }
    }
    const timer = window.setInterval(refreshDay, 30_000)
    window.addEventListener('focus', refreshDay)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshDay) }
  }, [day, range, update])
  // A custom range can be half-filled or backwards while the user is still picking dates.
  const rangeValid = isValidYmd(from) && isValidYmd(to) && from <= to && (!timeFrom || !timeTo || timeFrom <= timeTo)

  // --- Search box: type freely, query the server ~300ms after the user stops typing ---
  // Changing the search changes the result set, so return to page 1.
  const [search, setSearch] = useSearchBox(q, (next) => update({ q: next, page: undefined }))

  const query = { q: q || undefined, from, to, timeFrom: timeFrom || undefined, timeTo: timeTo || undefined, page, pageSize: PAGE_SIZE, sort }
  const printQuery = new URLSearchParams({ q, from, to, timeFrom, timeTo, sort })
  const emptyPage: Paginated<AttendanceRecord> = { items: [], page: 1, pageSize: PAGE_SIZE, total: 0 }
  const { state, reload } = useAdminQuery(
    // An unusable custom range sends no request; the tab explains what is wrong instead.
    () => (rangeValid ? listAttendance(query) : Promise.resolve(emptyPage)),
    JSON.stringify(query),
  )
  useEffect(() => {
    const refresh = () => { if (!document.hidden) reload() }
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [reload])

  const activeFilterCount = Number(range !== 'today') + Number(Boolean(timeFrom || timeTo))
  const filterValue = { range, from, to, timeFrom, timeTo }
  function resetFilters() {
    setNow(new Date())
    update({ range: undefined, from: undefined, to: undefined, timeFrom: undefined, timeTo: undefined, page: undefined })
  }
  function handleRangeChange(next: AttendanceFilterValue) {
    // Presets are recomputed from today on every load, so only a custom range stores dates.
    update({
      range: next.range === 'today' ? undefined : next.range,
      from: next.range === 'custom' ? next.from : undefined,
      to: next.range === 'custom' ? next.to : undefined,
      timeFrom: next.timeFrom || undefined,
      timeTo: next.timeTo || undefined,
      page: undefined,
    })
  }

  return (
    <Stack gap="5">
      <AttendanceSummaryCards day={day} />
      <Stack gap="1">
        <Heading size="lg">{range === 'today' ? "Today's attendance" : 'Attendance records'}</Heading>
        <Text color="fg.muted">{range === 'today' ? `${from} (WAT)` : `${from} to ${to} (WAT)`} · 20 records per page</Text>
      </Stack>
      <Flex gap="4" align="flex-end" wrap="wrap" justify="space-between">
        <Flex gap="4" align="flex-end" wrap="wrap" flex="1">
          <Input
            type="search"
            size="md"
            minH="11"
            flex="1"
            minW={{ base: '0', sm: '260px' }}
            maxW="440px"
            aria-label="Search attendance"
            placeholder="Search name, username, ID, IP or machine name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button minH="11" variant={range === 'today' ? 'solid' : 'outline'} aria-pressed={range === 'today'} onClick={resetFilters}>Today</Button>
          <Button minH="11" variant="outline" aria-expanded={filtersOpen} aria-controls="more-attendance-filters" onClick={() => setFiltersOpen(open => !open)}>
            More filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
            <Box as="span" color="brand.solid" display="inline-flex"><SortIcon single direction={filtersOpen ? 'asc' : 'desc'} /></Box>
          </Button>
        </Flex>
        <ExportButton q={q || undefined} from={from} to={to} timeFrom={timeFrom} timeTo={timeTo} sort={sort} />
        <Button variant="outline" disabled={!rangeValid || env.useMocks} onClick={() => window.open(`${env.apiBaseUrl}/admin/attendance/print?${printQuery}`, '_blank', 'noopener,noreferrer')}>Print report</Button>
      </Flex>
      <Box id="more-attendance-filters" hidden={!filtersOpen}>
        {filtersOpen && <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" p={{ base: '4', md: '5' }}>
          <MoreAttendanceFilters key={JSON.stringify(filterValue)} value={filterValue} onApply={handleRangeChange} onReset={resetFilters} />
        </Box>}
      </Box>
      {(timeFrom || timeTo) && <Text fontSize="sm" color="fg.muted">Time filter: {timeFrom || '00:00:00'} to {timeTo || '23:59:59'} WAT, each selected day</Text>}

      <Text color="fg.muted" aria-live="polite" minH="6">
        {!rangeValid
          ? 'Choose a valid date and time range (start must be on or before end).'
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
          {state.status === 'ready' && (
            <Pagination page={state.data.page} pageSize={state.data.pageSize} total={state.data.total}
              onPageChange={(next) => update({ page: next === 1 ? undefined : String(next) })} />
          )}
          <AttendanceTable
            rows={state.status === 'ready' ? state.data.items : null}
            sort={sort}
            emptyTitle={range === 'today' && !q && !timeFrom && !timeTo ? 'No check-ins recorded today' : undefined}
            emptyDescription={range === 'today' && !q && !timeFrom && !timeTo ? 'Today’s attendance will appear here as employees clock in. This view refreshes automatically.' : undefined}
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
