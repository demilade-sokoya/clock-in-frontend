/**
 * components/admin/Pagination.tsx — previous/next + page-number controls for server-side paging.
 * Purely presentational: the parent owns the page number (kept in the URL) and does the fetching.
 */
import { Button, Flex, Text } from '@chakra-ui/react'

export interface PaginationProps {
  /** Current page, 1-based. */
  page: number
  pageSize: number
  /** Total number of matching rows across all pages. */
  total: number
  onPageChange: (page: number) => void
}

/**
 * Builds the visible page numbers: first, last, and the current page ±1, with "gap" markers
 * where numbers are skipped.
 */
function pageItems(page: number, totalPages: number): Array<number | 'gap-start' | 'gap-end'> {
  const wanted = new Set([1, totalPages, page - 1, page, page + 1])
  const numbers = [...wanted].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b)
  const items: Array<number | 'gap-start' | 'gap-end'> = []
  numbers.forEach((n, i) => {
    if (i > 0 && n - numbers[i - 1] > 1) items.push(i === 1 ? 'gap-start' : 'gap-end')
    items.push(n)
  })
  return items
}

/**
 * @returns A "Showing 1–25 of 142" summary and the page buttons; nothing when there are no rows.
 */
export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  if (total === 0) return null
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  return (
    <Flex justify="space-between" align="center" gap="3" wrap="wrap" mt="4">
      <Text color="fg.muted" fontSize="sm" css={{ fontVariantNumeric: 'tabular-nums' }}>
        Showing {first}–{last} of {total}
      </Text>
      <Flex as="nav" aria-label="Pagination" gap="1" align="center" wrap="wrap">
        <Button variant="outline" size="sm" minH="11" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        {pageItems(page, totalPages).map((item) =>
          typeof item === 'number' ? (
            <Button
              key={item}
              size="sm"
              minW="11"
              minH="11"
              variant={item === page ? 'solid' : 'ghost'}
              aria-current={item === page ? 'page' : undefined}
              aria-label={`Page ${item}`}
              onClick={() => onPageChange(item)}
            >
              {item}
            </Button>
          ) : (
            <Text key={item} color="fg.muted" px="1" aria-hidden="true">
              …
            </Text>
          ),
        )}
        <Button
          variant="outline"
          size="sm"
          minH="11"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </Flex>
    </Flex>
  )
}
