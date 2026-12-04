import { Button, Dialog, Portal, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { setAccountStatus } from '../../api/admin'
import type { StaffMember } from '../../api/types'

export function AccountStatusDialog({ member, onClose, onChanged }: { member: StaffMember; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const enable = member.accountStatus === 'disabled'
  async function confirm() {
    setBusy(true); setError('')
    try { await setAccountStatus(member.id, enable ? 'active' : 'disabled'); onChanged() }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update account status.') }
    finally { setBusy(false) }
  }
  return <Dialog.Root open placement="center" role="alertdialog" onOpenChange={event => { if (!event.open && !busy) onClose() }}>
    <Portal><Dialog.Backdrop /><Dialog.Positioner px="4"><Dialog.Content>
      <Dialog.Header><Dialog.Title>{enable ? 'Enable' : 'Disable'} {member.name}?</Dialog.Title></Dialog.Header>
      <Dialog.Body>
        <Text>{enable ? 'This allows the employee to sign in again. They will need a new recovery ID to register their browser; the old browser will not regain access automatically.' : 'This immediately blocks sign-in and check-in, disconnects their registered browser, and cancels any pending recovery ID. Their attendance and roles are preserved.'}</Text>
        {error && <Text role="alert" color="fg.error" mt="3">{error}</Text>}
      </Dialog.Body>
      <Dialog.Footer><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button loading={busy} colorPalette={enable ? 'brand' : 'red'} onClick={() => void confirm()}>{enable ? 'Enable account' : 'Disable account'}</Button></Dialog.Footer>
    </Dialog.Content></Dialog.Positioner></Portal>
  </Dialog.Root>
}
