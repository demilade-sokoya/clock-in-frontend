import { Button, Field, Flex, Input, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { isValidYmd, presetRange, type RangePreset } from '../../lib/time'

export interface AttendanceFilterValue {
  range: RangePreset
  from: string
  to: string
  timeFrom: string
  timeTo: string
}

export function MoreAttendanceFilters({ value, onApply, onReset }: {
  value: AttendanceFilterValue
  onApply: (value: AttendanceFilterValue) => void
  onReset: () => void
}) {
  const [draft, setDraft] = useState(value)
  const valid = isValidYmd(draft.from) && isValidYmd(draft.to) && draft.from <= draft.to &&
    (!draft.timeFrom || !draft.timeTo || draft.timeFrom <= draft.timeTo)
  return (
    <Stack as="form" gap="4" onSubmit={e => { e.preventDefault(); if (valid) onApply(draft) }}>
      <Flex gap="2" wrap="wrap" aria-label="Date presets">
        {(['week', 'month'] as const).map(range => (
          <Button key={range} variant={draft.range === range ? 'solid' : 'outline'} aria-pressed={draft.range === range}
            onClick={() => setDraft({ ...draft, range, ...presetRange(range) })}>
            {range === 'week' ? 'This week' : 'This month'}
          </Button>
        ))}
      </Flex>
      <Flex gap="4" wrap="wrap">
        <Field.Root flex="1 1 180px"><Field.Label>From date</Field.Label>
          <Input type="date" value={draft.from} onChange={e => setDraft({ ...draft, range: 'custom', from: e.target.value })} />
        </Field.Root>
        <Field.Root flex="1 1 180px"><Field.Label>To date</Field.Label>
          <Input type="date" value={draft.to} onChange={e => setDraft({ ...draft, range: 'custom', to: e.target.value })} />
        </Field.Root>
        <Field.Root flex="1 1 180px"><Field.Label>From time (WAT)</Field.Label>
          <Input type="time" step="1" value={draft.timeFrom} onChange={e => setDraft({ ...draft, timeFrom: e.target.value })} />
        </Field.Root>
        <Field.Root flex="1 1 180px"><Field.Label>To time (WAT)</Field.Label>
          <Input type="time" step="1" value={draft.timeTo} onChange={e => setDraft({ ...draft, timeTo: e.target.value })} />
        </Field.Root>
      </Flex>
      <Text fontSize="sm" color="fg.muted">For an exact time, enter the same value in both time fields. Filters apply to each selected day.</Text>
      {!valid && <Text color="red.600" role="alert">Choose valid dates and times, with the start on or before the end.</Text>}
      <Flex gap="2" wrap="wrap">
        <Button type="submit" disabled={!valid}>Apply filters</Button>
        <Button variant="ghost" onClick={() => { setDraft({ range: 'today', ...presetRange('today'), timeFrom: '', timeTo: '' }); onReset() }}>Reset to today</Button>
      </Flex>
    </Stack>
  )
}
