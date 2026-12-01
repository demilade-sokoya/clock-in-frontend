/**
 * components/admin/AttendanceTable.tsx — the read-only attendance table.
 *
 * Columns: ID (monospace + copy), Name, Date, Time (WAT), Device (IP over machine name).
 * Date/Time and Name headers sort (server-side; the parent owns the sort and refetches).
 * Shows skeleton rows while loading and an empty message when nothing matches.
 * There are no edit or delete actions: attendance is read-only.
 */
import { Box, Button, Flex, Skeleton, Table, Text } from '@chakra-ui/react'
import { useState } from 'react'
import type { AttendanceRecord, AttendanceSort } from '../../api/types'
import { formatShortDate, formatTime } from '../../lib/time'
import { Hint } from '../Hint'

export interface AttendanceTableProps {
  /** The rows to show, or null while loading (renders skeleton rows). */
  rows: AttendanceRecord[] | null
  sort: AttendanceSort
  onSortChange: (sort: AttendanceSort) => void
}

/** Small drawn chevron: up, down, or both (unsorted). */
function SortIcon({ direction }: { direction: 'asc' | 'desc' | null }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3 4.5L6 1.5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'desc' ? 0.25 : 1} />
      <path d="M3 7.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'asc' ? 0.25 : 1} />
    </svg>
  )
}

/** Header cell that toggles sorting on one field (Date/Time share `clockedInAt`). */
function SortHeader({
  label,
  field,
  sort,
  onSortChange,
}: {
  label: string
  field: 'clockedInAt' | 'name'
  sort: AttendanceSort
  onSortChange: (sort: AttendanceSort) => void
}) {
  const [activeField, activeDirection] = sort.split(':') as ['clockedInAt' | 'name', 'asc' | 'desc']
  const active = activeField === field
  // First click uses the natural order (newest first / A–Z); clicking again flips it.
  const next: AttendanceSort = active
    ? (`${field}:${activeDirection === 'asc' ? 'desc' : 'asc'}` as AttendanceSort)
    : field === 'clockedInAt'
      ? 'clockedInAt:desc'
      : 'name:asc'
  return (
    <Table.ColumnHeader aria-sort={active ? (activeDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <Button variant="plain" size="sm" px="0" fontWeight="semibold" minH="11" color="fg" onClick={() => onSortChange(next)}>
        {label}
        <SortIcon direction={active ? activeDirection : null} />
      </Button>
    </Table.ColumnHeader>
  )
}

/** Copies a record ID and briefly shows a tick. */
function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard blocked (insecure context / permissions): nothing useful to show.
    }
  }
  return (
    <Button variant="ghost" size="xs" minW="9" minH="9" px="0" aria-label={`Copy record ID ${value}`} onClick={copy}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        {copied ? (
          <path d="M2.5 7.5l3 3 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <rect x="4.5" y="4.5" width="7" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M9.5 2.5h-6a1 1 0 00-1 1v6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
      </svg>
    </Button>
  )
}

const SKELETON_ROWS = 8

/** @returns The attendance table inside a horizontally scrolling container. */
export function AttendanceTable({ rows, sort, onSortChange }: AttendanceTableProps) {
  return (
    <Table.ScrollArea borderWidth="1px" borderRadius="lg">
      {/* minW keeps columns from squashing on tablet; the container scrolls instead of the page. */}
      <Table.Root size="md" minW="760px" interactive>
        <Table.Header>
          <Table.Row bg="bg.subtle">
            <Table.ColumnHeader>ID</Table.ColumnHeader>
            <SortHeader label="Name" field="name" sort={sort} onSortChange={onSortChange} />
            <SortHeader label="Date" field="clockedInAt" sort={sort} onSortChange={onSortChange} />
            <SortHeader label="Time" field="clockedInAt" sort={sort} onSortChange={onSortChange} />
            <Table.ColumnHeader>Device</Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows === null &&
            Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <Table.Row key={i} aria-hidden="true">
                {[88, 150, 110, 70, 140].map((width, col) => (
                  <Table.Cell key={col}>
                    <Skeleton h="4" w={`${width}px`} />
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}

          {rows?.map((row) => (
            <Table.Row key={row.id}>
              <Table.Cell>
                <Flex align="center" gap="1">
                  <Text fontFamily="mono" fontSize="sm">
                    {row.id}
                  </Text>
                  <CopyButton value={row.id} />
                </Flex>
              </Table.Cell>
              <Table.Cell fontWeight="medium">{row.employee.name}</Table.Cell>
              <Table.Cell whiteSpace="nowrap">{formatShortDate(row.clockedInAt)}</Table.Cell>
              <Table.Cell whiteSpace="nowrap" css={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTime(row.clockedInAt)}
              </Table.Cell>
              <Table.Cell>
                <Box>
                  <Text fontSize="sm" fontFamily="mono">
                    {row.device.ip}
                  </Text>
                  {row.device.machineName ? (
                    <Text fontSize="xs" color="fg.muted">
                      {row.device.machineName}
                    </Text>
                  ) : (
                    <Hint label="Machine name not available">
                      <Text fontSize="xs" color="fg.muted" tabIndex={0}>
                        —
                      </Text>
                    </Hint>
                  )}
                </Box>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>

      {rows !== null && rows.length === 0 && (
        <Box py="12" textAlign="center">
          <Text color="fg.muted">No clock-ins match these filters.</Text>
        </Box>
      )}
    </Table.ScrollArea>
  )
}
