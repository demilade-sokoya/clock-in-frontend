/** Shared up/down chevrons for table sorting and the filter toggle. */
export function SortIcon({ direction, single = false }: { direction: 'asc' | 'desc' | null; single?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      {single ? (
        <path d={direction === 'asc' ? 'M3 8l3-4 3 4' : 'M3 4l3 4 3-4'} stroke="currentColor" strokeWidth="1" strokeLinecap="butt" strokeLinejoin="miter" />
      ) : (
        <>
          <path d="M3 4.5L6 1.5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'desc' ? 0.25 : 1} />
          <path d="M3 7.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={direction === 'asc' ? 0.25 : 1} />
        </>
      )}
    </svg>
  )
}
