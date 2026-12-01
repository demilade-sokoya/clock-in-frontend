/**
 * pages/admin/StaffTab.tsx — the Staff tab (role management).
 *
 * Lists staff from GET /admin/staff (search by name or username, 25 per page, server-side).
 * Search and page live in the URL query string. Role changes are made in a confirmation
 * dialog.
 * Talks to: src/api/admin.ts → listStaff.
 */
import { Alert, Button, Flex, Input, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { listStaff } from '../../api/admin'
import { Pagination } from '../../components/admin/Pagination'
import { RoleChangeDialog, type RoleChange } from '../../components/admin/RoleChangeDialog'
import { StaffTable } from '../../components/admin/StaffTable'
import { useQueryState } from '../../hooks/useQueryState'
import { useSearchBox } from '../../hooks/useSearchBox'
import { useSession } from '../../auth/session-context'
import { toaster } from '../../theme/toaster'
import { useAdminQuery } from './useAdminQuery'

const PAGE_SIZE = 25

/** @returns The Staff tab. */
export default function StaffTab() {
  const { user, refresh } = useSession()
  const [params, update] = useQueryState()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''

  const [search, setSearch] = useSearchBox(q, (next) => update({ q: next, page: undefined }))

  const query = { q: q || undefined, page, pageSize: PAGE_SIZE }
  const { state, reload } = useAdminQuery(() => listStaff(query), JSON.stringify(query))
  const [pending, setPending] = useState<RoleChange | null>(null)

  /** The backend accepted the change: close the dialog, confirm with a toast, refresh the list. */
  function handleChanged({ member, action }: RoleChange) {
    setPending(null)
    toaster.create({
      type: 'success',
      title: action === 'grant' ? `${member.name} is now an admin` : `${member.name} is no longer an admin`,
    })
    reload()
    // Keep the session's roles current in case the change touched the signed-in user.
    if (member.id === user?.id) void refresh()
  }

  return (
    <Stack gap="4">
      <Flex gap="4" align="center" wrap="wrap">
        <Input
          type="search"
          minH="11"
          flex="1"
          minW="260px"
          maxW="440px"
          aria-label="Search staff"
          placeholder="Search name or username"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Text color="fg.muted" aria-live="polite">
          {state.status === 'ready' ? `${state.data.total} ${state.data.total === 1 ? 'person' : 'people'}` : ''}
        </Text>
      </Flex>

      {state.status === 'error' ? (
        <Stack gap="3" align="flex-start">
          <Alert.Root status="error" role="alert">
            <Alert.Indicator />
            <Alert.Title>Something went wrong loading staff.</Alert.Title>
          </Alert.Root>
          <Button variant="outline" minH="11" onClick={reload}>
            Try again
          </Button>
        </Stack>
      ) : (
        <>
          <StaffTable
            rows={state.status === 'ready' ? state.data.items : null}
            currentUserId={user?.id}
            onChangeRole={(member, action) => setPending({ member, action })}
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

      <RoleChangeDialog change={pending} onClose={() => setPending(null)} onChanged={handleChanged} />
    </Stack>
  )
}
