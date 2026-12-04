import { Box, Heading, Stack, Text } from '@chakra-ui/react'
import { AttendanceIcon } from './AttendanceIcon'

export function EmptyState({ title, description, people = false }: { title: string; description: string; people?: boolean }) {
  return <Stack align="center" textAlign="center" gap="3" px="6" py="14" role="status">
    <Box bg="brand.subtle" color="brand.fg" p="4" borderRadius="2xl"><AttendanceIcon kind={people ? 'people' : 'calendar'} size={30} /></Box>
    <Heading size="md">{title}</Heading>
    <Text color="fg.muted" fontSize="sm" maxW="sm">{description}</Text>
  </Stack>
}
