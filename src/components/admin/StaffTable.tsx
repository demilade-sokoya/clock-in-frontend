/**
 * components/admin/StaffTable.tsx — staff list with a role badge and a role-change action.
 *
 * Columns: Name, Username, Role, Action. Employees get "Make admin"; admins get
 * "Remove admin" — EXCEPT on your own row, where it is hidden so an admin can't remove their
 * own access by accident (the backend still guards the last admin with 409 LAST_ADMIN).
 */
import { Badge, Box, Button, Skeleton, Table, Text } from '@chakra-ui/react'
import type { StaffMember } from '../../api/types'

export interface StaffTableProps {
  /** The rows to show, or null while loading (renders skeleton rows). */
  rows: StaffMember[] | null
  /** ID of the signed-in admin, used to hide "Remove admin" on their own row. */
  currentUserId: string | undefined
  /** Called when the admin clicks Make admin / Remove admin. */
  onChangeRole: (member: StaffMember, action: 'grant' | 'revoke') => void
}

const SKELETON_ROWS = 8

/** @returns The staff table inside a horizontally scrolling container. */
export function StaffTable({ rows, currentUserId, onChangeRole }: StaffTableProps) {
  return (
    <Table.ScrollArea borderWidth="1px" borderRadius="lg">
      <Table.Root size="md" minW="640px">
        <Table.Header>
          <Table.Row bg="bg.subtle">
            <Table.ColumnHeader>Name</Table.ColumnHeader>
            <Table.ColumnHeader>Username</Table.ColumnHeader>
            <Table.ColumnHeader>Role</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="end">Action</Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows === null &&
            Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <Table.Row key={i} aria-hidden="true">
                {[150, 150, 70, 110].map((width, col) => (
                  <Table.Cell key={col}>
                    <Skeleton h="4" w={`${width}px`} />
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}

          {rows?.map((member) => {
            const isAdmin = member.roles.includes('admin')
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
                  <Badge variant={isAdmin ? 'solid' : 'subtle'} colorPalette={isAdmin ? 'brand' : 'gray'}>
                    {isAdmin ? 'Admin' : 'Employee'}
                  </Badge>
                </Table.Cell>
                <Table.Cell textAlign="end">
                  {!isAdmin && (
                    <Button size="sm" minH="11" variant="outline" onClick={() => onChangeRole(member, 'grant')}>
                      Make admin
                    </Button>
                  )}
                  {/* Hidden on your own row: admins must not be able to lock themselves out by accident. */}
                  {isAdmin && !isSelf && (
                    <Button size="sm" minH="11" variant="outline" colorPalette="red" onClick={() => onChangeRole(member, 'revoke')}>
                      Remove admin
                    </Button>
                  )}
                </Table.Cell>
              </Table.Row>
            )
          })}
        </Table.Body>
      </Table.Root>

      {rows !== null && rows.length === 0 && (
        <Box py="12" textAlign="center">
          <Text color="fg.muted">No staff match your search.</Text>
        </Box>
      )}
    </Table.ScrollArea>
  )
}
