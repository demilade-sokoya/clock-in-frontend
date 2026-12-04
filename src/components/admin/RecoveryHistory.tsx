import { Button, Heading, Stack, Table, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { getRecoveryHistory } from '../../api/admin'
import type { StaffMember } from '../../api/types'
import { formatShortDate, formatTime } from '../../lib/time'
import { useAdminQuery } from '../../pages/admin/useAdminQuery'
import { Pagination } from './Pagination'

const labels: Record<string, string> = {
  'browser-recovery-issued': 'Recovery ID issued — previous browser disconnected',
  'browser-recovery-used': 'Recovery ID used — new browser registered',
  'browser-registered': 'Browser registered',
  'account-disabled': 'Account disabled — browser access removed',
  'account-enabled': 'Account enabled',
}

export function RecoveryHistory({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const [page, setPage] = useState(1)
  const { state, reload } = useAdminQuery(() => getRecoveryHistory(member.id, page), `${member.id}:${page}`)
  return (
    <Stack borderWidth="1px" borderRadius="md" p="4" gap="3" role="region" aria-label="Recovery history">
      <Heading size="md">Recovery history: {member.name} ({member.username})</Heading>
      <Text color="fg.muted">See who issued recovery IDs and when the browser was registered. Recovery IDs are never displayed in this history. All times are WAT.</Text>
      {state.status === 'loading' && <Text role="status">Loading history…</Text>}
      {state.status === 'error' && <><Text role="alert">Could not load recovery history.</Text><Button onClick={reload}>Try again</Button></>}
      {state.status === 'ready' && <>
        {state.data.items.length === 0 ? <Text>No recovery or registration events recorded.</Text> : <Table.ScrollArea>
          <Table.Root size="sm">
            <Table.Header><Table.Row><Table.ColumnHeader>Date and time (WAT)</Table.ColumnHeader><Table.ColumnHeader>Event</Table.ColumnHeader><Table.ColumnHeader>Performed by</Table.ColumnHeader></Table.Row></Table.Header>
            <Table.Body>{state.data.items.map(event => <Table.Row key={event.id}>
              <Table.Cell>{formatShortDate(event.at)}<br />{formatTime(event.at)}</Table.Cell>
              <Table.Cell>{labels[event.action] ?? event.action}</Table.Cell>
              <Table.Cell>{event.actor.name}{event.actor.username && <Text color="fg.muted">{event.actor.username}</Text>}</Table.Cell>
            </Table.Row>)}</Table.Body>
          </Table.Root>
        </Table.ScrollArea>}
        <Pagination page={state.data.page} pageSize={state.data.pageSize} total={state.data.total} onPageChange={setPage} />
      </>}
      <Button variant="outline" onClick={onClose}>Close history</Button>
    </Stack>
  )
}
