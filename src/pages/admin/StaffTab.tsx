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
import { issueBrowserRecovery, listStaff } from '../../api/admin'
import type { StaffMember } from '../../api/types'
import { Pagination } from '../../components/admin/Pagination'
import { RoleChangeDialog, type RoleChange } from '../../components/admin/RoleChangeDialog'
import { StaffTable } from '../../components/admin/StaffTable'
import { RecoveryHistory } from '../../components/admin/RecoveryHistory'
import { AccountStatusDialog } from '../../components/admin/AccountStatusDialog'
import { formatShortDate, formatTime } from '../../lib/time'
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
  const [recoveryTarget, setRecoveryTarget] = useState<StaffMember | null>(null)
  const [recovery, setRecovery] = useState<{ recoveryId: string; expiresAt: string } | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [historyTarget, setHistoryTarget] = useState<StaffMember | null>(null)
  const [statusTarget, setStatusTarget] = useState<StaffMember | null>(null)

  async function recoverBrowser() {
    if (!recoveryTarget) return
    setIssuing(true)
    try { setRecovery(await issueBrowserRecovery(recoveryTarget.id)); reload() }
    catch (error) { toaster.create({ type: 'error', title: error instanceof Error ? error.message : 'Recovery failed.' }) }
    finally { setIssuing(false) }
  }

  /** The backend accepted the change: close the dialog, confirm with a toast, refresh the list. */
  function handleChanged({ member, action, role = 'admin' }: RoleChange) {
    setPending(null)
    toaster.create({
      type: 'success',
      title: `${member.name}: ${role} access ${action === 'grant' ? 'granted' : 'removed'}`,
    })
    reload()
    // Keep the session's roles current in case the change touched the signed-in user.
    if (member.id === user?.id) void refresh()
  }

  return (
    <Stack gap="4">
      {historyTarget && <RecoveryHistory key={historyTarget.id} member={historyTarget} onClose={() => setHistoryTarget(null)} />}
      {recoveryTarget && (
        <Stack borderWidth="1px" borderRadius="md" p="4" gap="3" role="region" aria-label="Browser recovery">
          <Text fontWeight="bold">Browser recovery: {recoveryTarget.name} ({recoveryTarget.username})</Text>
          {recovery ? <>
            <Text>Give this ID to the employee after verifying their identity. It is shown only here and can be used once with their AD password.</Text>
            <Input aria-label="Recovery ID" readOnly value={recovery.recoveryId} fontFamily="mono" />
            <Text>Expires: {formatShortDate(recovery.expiresAt)}, {formatTime(recovery.expiresAt)} WAT. Their previous browser access has been revoked.</Text>
          </> : <>
            <Text>This revokes their existing browser access immediately. Confirm the employee requested recovery before issuing an ID.</Text>
            <Button onClick={() => void recoverBrowser()} loading={issuing}>Revoke browser and issue recovery ID</Button>
          </>}
          <Button variant="outline" disabled={issuing} onClick={() => { setRecoveryTarget(null); setRecovery(null) }}>Close</Button>
        </Stack>
      )}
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
            isSuperAdmin={user?.roles.includes('superadmin')}
            onChangeRole={(member, action, role) => setPending({ member, action, role })}
            onRecoverBrowser={user?.persistentBrowser ? (member) => { setHistoryTarget(null); setRecoveryTarget(member); setRecovery(null) } : undefined}
            onHistory={member => { setRecoveryTarget(null); setRecovery(null); setHistoryTarget(member) }}
            onChangeStatus={setStatusTarget}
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
      {statusTarget && <AccountStatusDialog key={statusTarget.id} member={statusTarget} onClose={() => setStatusTarget(null)}
        onChanged={() => { setStatusTarget(null); setRecoveryTarget(null); setRecovery(null); setHistoryTarget(null); reload() }} />}
    </Stack>
  )
}

