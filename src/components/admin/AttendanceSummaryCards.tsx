import { Box, Button, Flex, SimpleGrid, Skeleton, Stack, Text } from '@chakra-ui/react'
import { useEffect } from 'react'
import { getAttendanceSummary } from '../../api/admin'
import { useAdminQuery } from '../../pages/admin/useAdminQuery'
import { AttendanceIcon } from '../AttendanceIcon'

export function AttendanceSummaryCards({ day }: { day: string }) {
  const { state, reload } = useAdminQuery(getAttendanceSummary, day)
  useEffect(() => {
    const refresh = () => { if (!document.hidden) reload() }
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [reload])
  const data = state.status === 'ready' ? state.data : null
  const cards = [
    { label: "Today's check-ins", value: data?.checkInsToday, detail: 'Attendance recorded today', icon: 'check' as const, tone: 'brand' },
    { label: 'Active employees', value: data?.activeEmployees, detail: 'Active accounts in this portal', icon: 'people' as const, tone: 'brand' },
    { label: 'Yet to check in', value: data?.yetToCheckIn, detail: data ? `Of ${data.registeredActiveEmployees} active employees with registered browsers` : 'Active employees with registered browsers', icon: 'clock' as const, tone: 'orange' },
  ]
  return <Stack gap="3" as="section" aria-label="Today's attendance summary">
    <Flex justify="space-between" align="center" gap="3" wrap="wrap">
      <Text fontSize="sm" fontWeight="semibold" color="brand.fg">Today at a glance <Text as="span" color="fg.muted" fontWeight="normal">· {data?.date ?? day} (WAT)</Text></Text>
      {state.status === 'error' && <Button size="sm" variant="outline" onClick={reload}>Retry summary</Button>}
    </Flex>
    {state.status === 'error' && <Text color="fg.error" fontSize="sm" role="alert">Summary unavailable. Attendance records are still shown below.</Text>}
    <SimpleGrid columns={{ base: 1, md: 3 }} gap="4">
      {cards.map(card => <Box key={card.label} bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="2xl" p={{ base: '5', md: '6' }} boxShadow="0 2px 8px rgba(10,95,53,0.04)">
        <Flex justify="space-between" align="center" mb="4"><Text fontSize="sm" fontWeight="medium" color="fg.muted">{card.label}</Text><Box p="2.5" borderRadius="xl" color={card.tone === 'brand' ? 'brand.fg' : 'orange.700'} bg={card.tone === 'brand' ? 'brand.subtle' : 'orange.50'}><AttendanceIcon kind={card.icon} size={22} /></Box></Flex>
        {state.status === 'loading' ? <Skeleton height="11" width="20" mb="2" /> : <Text fontSize="4xl" fontWeight="semibold" lineHeight="1.15" color="gray.900" css={{ fontVariantNumeric: 'tabular-nums' }}>{card.value ?? '—'}</Text>}
        <Text mt="2" fontSize="xs" color="fg.muted">{card.detail}</Text>
      </Box>)}
    </SimpleGrid>
  </Stack>
}
