/**
 * components/admin/ExportButton.tsx — "Export CSV" for the attendance tab.
 *
 * Exports EVERY record matching the current search + date range (all pages), not just the
 * visible one. The backend generates the CSV; this button fetches it as a Blob and saves it.
 * Why fetch + Blob instead of a plain `<a href>`: the button can show "Exporting…", and
 * server errors (403, 400, 500) become readable toasts instead of a broken download.
 * Talks to: src/api/admin.ts → exportAttendance.
 */
import { Button } from '@chakra-ui/react'
import { useState } from 'react'
import { exportAttendance } from '../../api/admin'
import { ApiError } from '../../api/client'
import { useAdmin } from '../../pages/admin/admin-context'
import { daysInclusive, isValidYmd, MAX_EXPORT_DAYS } from '../../lib/time'
import { parseContentDispositionFilename, saveBlob } from '../../lib/download'
import { toaster } from '../../theme/toaster'
import { Hint } from '../Hint'

export interface ExportButtonProps {
  timeFrom?: string
  timeTo?: string
  sort?: import('../../api/types').AttendanceSort
  /** Current search text (same filter as the list). */
  q?: string
  /** Inclusive WAT start date. A date range is REQUIRED for an export. */
  from: string
  /** Inclusive WAT end date. */
  to: string
}

/** Why the button is disabled right now, or undefined when an export is allowed. */
function blockedReason(from: string, to: string): string | undefined {
  if (!isValidYmd(from) || !isValidYmd(to) || from > to) return 'Choose a valid date range to export.'
  // The backend enforces the same limit (400 RANGE_TOO_LARGE); we just avoid the round trip.
  if (daysInclusive(from, to) > MAX_EXPORT_DAYS) return 'Export is limited to 1 year at a time.'
  return undefined
}

/** Maps an export failure to the toast text. */
function failureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RANGE_TOO_LARGE') return 'Export is limited to 1 year at a time.'
    if (error.code === 'RANGE_REQUIRED') return 'Choose a valid date range to export.'
  }
  return 'Export failed. Please try again.'
}

/**
 * @returns The Export CSV button; disabled with a tooltip for an unusable range, and
 *   disabled with "Exporting…" while a request is running.
 */
export function ExportButton({ q, from, to, timeFrom, timeTo, sort }: ExportButtonProps) {
  const { reportError } = useAdmin()
  const [busy, setBusy] = useState(false)
  const blocked = blockedReason(from, to) || (timeFrom && timeTo && timeFrom > timeTo ? 'Choose a valid time range.' : undefined)

  async function handleExport() {
    if (busy || blocked) return
    setBusy(true)
    try {
      // BACKEND: GET /admin/attendance/export?q&from&to → text/csv + Content-Disposition.
      const { blob, contentDisposition } = await exportAttendance({ q, from, to, timeFrom, timeTo, sort })
      // Prefer the server's file name; fall back to the documented pattern when the header is
      // missing (e.g. a cross-origin API that doesn't expose Content-Disposition).
      const filename = parseContentDispositionFilename(contentDisposition) ?? `attendance_${from}_to_${to}.csv`
      saveBlob(blob, filename)
      toaster.create({ type: 'success', title: 'Export downloaded' })
    } catch (error) {
      // Off-network / lost admin role are handled for the whole dashboard.
      if (!reportError(error)) toaster.create({ type: 'error', title: failureMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Hint label={blocked}>
      <Button variant="outline" minH="11" loading={busy} loadingText="Exporting…" disabled={busy || !!blocked} onClick={handleExport}>
        Export CSV
      </Button>
    </Hint>
  )
}
