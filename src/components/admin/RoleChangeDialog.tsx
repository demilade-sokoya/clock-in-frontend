/**
 * components/admin/RoleChangeDialog.tsx — confirmation modal for granting/removing admin.
 *
 * Why a modal: giving or removing admin access is consequential, so it needs an explicit
 * confirm. The confirm button shows a loading state; on error the modal stays open and
 * shows the message inline (409 LAST_ADMIN: "You can't remove the last admin.").
 * Talks to: src/api/admin.ts → grantAdmin / revokeAdmin.
 */
import { Button, Dialog, Portal, Text } from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { grantAdmin, revokeAdmin } from '../../api/admin'
import { ApiError } from '../../api/client'
import type { StaffMember } from '../../api/types'
import { useAdmin } from '../../pages/admin/admin-context'

/** What the admin asked to do, and to whom. */
export interface RoleChange {
  role?: 'admin' | 'superadmin'
  member: StaffMember
  action: 'grant' | 'revoke'
}

export interface RoleChangeDialogProps {
  /** The pending change, or null when the dialog is closed. */
  change: RoleChange | null
  onClose: () => void
  /** Called after the backend accepted the change (the parent toasts and refreshes the row). */
  onChanged: (change: RoleChange) => void
}

/** Inline message for a failed role change. */
function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'ROLE_FORBIDDEN') return 'Only a super admin can change this access.'
    if (error.code === 'SELF_ROLE_CHANGE') return 'Another administrator must change your access.'
    if (error.code === 'LAST_ADMIN') return "You can't remove the last admin."
    if (error.code === 'STAFF_NOT_FOUND') return 'This person could not be found. Refresh the list and try again.'
  }
  return 'Something went wrong. Please try again.'
}

/**
 * @returns The confirmation dialog for `change`; closed when `change` is null.
 */
export function RoleChangeDialog({ change, onClose, onChanged }: RoleChangeDialogProps) {
  const { reportError } = useAdmin()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Keep the last change around so the text doesn't vanish while the close animation runs.
  const shown = useRef<RoleChange | null>(change)
  if (change) shown.current = change
  const current = shown.current

  // A freshly opened dialog never shows the previous attempt's error.
  useEffect(() => {
    if (change) setError(null)
  }, [change])

  async function confirm() {
    if (!change || busy) return
    setBusy(true)
    setError(null)
    try {
      // BACKEND: PUT / DELETE /admin/staff/:id/roles/admin → 204 (409 LAST_ADMIN when removing the last admin).
      if (change.action === 'grant') await grantAdmin(change.member.id, change.role)
      else await revokeAdmin(change.member.id, change.role)
      onChanged(change)
    } catch (caught) {
      // Off-network / lost admin role take over the whole dashboard; everything else stays inline.
      if (!reportError(caught)) setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const granting = current?.action === 'grant'
  const roleLabel = current?.role === 'superadmin' ? 'super admin' : 'admin'

  return (
    <Dialog.Root
      open={change !== null}
      onOpenChange={(event) => {
        // Don't let Escape or a backdrop click abandon a request that is already in flight.
        if (!event.open && !busy) onClose()
      }}
      placement="center"
      role="alertdialog"
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner px="4">
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>
                {granting
                  ? `Give ${current?.member.name} ${roleLabel} access?`
                  : `Remove ${roleLabel} access from ${current?.member.name}?`}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Text color="fg.muted">
                {granting
                  ? `They'll be able to view and export attendance and manage ${roleLabel === 'super admin' ? 'admin and super-admin' : 'admin'} access.`
                  : roleLabel === 'super admin' ? "They'll keep their admin and employee access." : "They'll keep their employee access."}
              </Text>
              {error && (
                <Text color="fg.error" mt="3" role="alert">
                  {error}
                </Text>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <Button variant="outline" minH="11" disabled={busy} onClick={onClose}>
                Cancel
              </Button>
              <Button
                minH="11"
                colorPalette={granting ? 'brand' : 'red'}
                loading={busy}
                onClick={confirm}
              >
                {granting ? `Make ${roleLabel}` : `Remove ${roleLabel}`}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
