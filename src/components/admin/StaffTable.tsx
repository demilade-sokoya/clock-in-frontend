/**
 * components/admin/StaffTable.tsx — staff list with a role badge and a role-change action.
 *
 * Columns: Name, Username, Role, Admin, Action. Employees get "Make admin"; admins get
 * "Remove admin" — EXCEPT on your own row, where it is hidden so an admin can't remove their
 * own access by accident (the backend still guards the last admin with 409 LAST_ADMIN).
 */
import { Badge, Button, Menu, Portal, Skeleton, Table, Text } from '@chakra-ui/react'
import type { StaffMember } from '../../api/types'
import { EmptyState } from '../EmptyState'

export interface StaffTableProps {
  /** The rows to show, or null while loading (renders skeleton rows). */
  rows: StaffMember[] | null
  /** ID of the signed-in admin, used to hide "Remove admin" on their own row. */
  currentUserId: string | undefined
  isSuperAdmin?: boolean
  onRecoverBrowser?: (member: StaffMember) => void
  onHistory: (member: StaffMember) => void
  onChangeStatus: (member: StaffMember) => void
  /** Called when the admin clicks Make admin / Remove admin. */
  onChangeRole: (member: StaffMember, action: 'grant' | 'revoke', role?: 'admin' | 'superadmin') => void
}

const SKELETON_ROWS = 8

/** @returns The staff table inside a horizontally scrolling container. */
export function StaffTable({ rows, currentUserId, isSuperAdmin, onChangeRole, onRecoverBrowser, onHistory, onChangeStatus }: StaffTableProps) {
  return (
    <Table.ScrollArea borderWidth="1px" borderColor="gray.200" borderRadius="xl" maxH="65vh" bg="white">
      <Table.Root size="md" minW="1050px" stickyHeader interactive css={{ '& th': { px: '5', py: '3', bg: 'gray.50', color: 'gray.600', fontSize: 'xs', whiteSpace: 'nowrap' }, '& td': { px: '5', py: '4' }, '& tbody tr:hover': { bg: 'brand.subtle' } }}>
        <Table.Header>
          <Table.Row bg="bg.subtle">
            <Table.ColumnHeader>Name</Table.ColumnHeader>
            <Table.ColumnHeader>Username</Table.ColumnHeader>
            <Table.ColumnHeader>Role</Table.ColumnHeader>
            <Table.ColumnHeader>Admin</Table.ColumnHeader>
            <Table.ColumnHeader>Account status</Table.ColumnHeader>
            <Table.ColumnHeader>Browser status</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="end">Action</Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows === null &&
            Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <Table.Row key={i} aria-hidden="true">
                {[150, 150, 70, 90, 80, 110, 160].map((width, col) => (
                  <Table.Cell key={col}>
                    <Skeleton h="4" w={`${width}px`} />
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}

          {rows?.map((member) => {
            const isAdmin = member.roles.includes('admin') || member.roles.includes('superadmin')
            const isSelf = member.id === currentUserId
            return (
              <Table.Row key={member.id}>
                <Table.Cell fontWeight="medium">
                  {member.name}
                  {isSelf && (
                    <Text as="span" color="fg.muted" fontWeight="normal" ms="2" fontSize="sm">
                      (you)
                    </Text>
                  )}
                </Table.Cell>
                <Table.Cell color="fg.muted">{member.username}</Table.Cell>
                <Table.Cell>
                  <Badge variant="subtle" colorPalette="gray">Employee</Badge>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant={isAdmin ? 'solid' : 'subtle'} colorPalette={isAdmin ? 'brand' : 'gray'}>
                    {member.roles.includes('superadmin') ? 'Super admin' : isAdmin ? 'Admin' : 'No'}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <Badge colorPalette={member.accountStatus === 'disabled' ? 'red' : 'brand'}>{member.accountStatus === 'disabled' ? 'Disabled' : 'Active'}</Badge>
                </Table.Cell>
                <Table.Cell>
                  <Badge colorPalette={member.browserStatus === 'registered' ? 'brand' : member.browserStatus === 'recovery_pending' ? 'orange' : 'gray'}>
                    {member.browserStatus === 'registered' ? 'Registered' : member.browserStatus === 'recovery_pending' ? 'Recovery pending' : 'Not registered'}
                  </Badge>
                </Table.Cell>
                <Table.Cell textAlign="end">
                  <Menu.Root positioning={{ placement: 'bottom-end' }}>
                    <Menu.Trigger asChild><Button variant="outline" size="sm" minH="10" aria-label={`Actions for ${member.name}`}>
                      Actions <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </Button></Menu.Trigger>
                    <Portal><Menu.Positioner><Menu.Content minW="240px" borderRadius="xl" p="2" boxShadow="lg">
                      <Menu.Item value="history" onClick={() => onHistory(member)}>Recovery history</Menu.Item>
                      {onRecoverBrowser && member.accountStatus === 'active' && !isSelf && (isSuperAdmin || !isAdmin) &&
                        <Menu.Item value="recover" onClick={() => onRecoverBrowser(member)}>Recover browser</Menu.Item>}
                      {!isAdmin && <Menu.Item value="grant-admin" onClick={() => onChangeRole(member, 'grant')}>Make admin</Menu.Item>}
                      {isAdmin && !isSelf && !member.roles.includes('superadmin') &&
                        <Menu.Item value="revoke-admin" onClick={() => onChangeRole(member, 'revoke')}>Remove admin</Menu.Item>}
                      {isSuperAdmin && !isSelf && <Menu.Item value="superadmin" onClick={() => onChangeRole(member, member.roles.includes('superadmin') ? 'revoke' : 'grant', 'superadmin')}>
                        {member.roles.includes('superadmin') ? 'Remove super admin' : 'Make super admin'}
                      </Menu.Item>}
                      {!isSelf && (isSuperAdmin || !isAdmin) && <>
                        <Menu.Separator />
                        <Menu.Item value="status" color={member.accountStatus === 'active' ? 'red.700' : 'brand.fg'} onClick={() => onChangeStatus(member)}>
                          {member.accountStatus === 'disabled' ? 'Enable account' : 'Disable account'}
                        </Menu.Item>
                      </>}
                    </Menu.Content></Menu.Positioner></Portal>
                  </Menu.Root>
                </Table.Cell>
              </Table.Row>
            )
          })}
        </Table.Body>
      </Table.Root>

      {rows !== null && rows.length === 0 && (
        <EmptyState people title="No employees found" description="Try a different name or username. Employees appear here after their first AD sign-in." />
      )}
    </Table.ScrollArea>
  )
}

