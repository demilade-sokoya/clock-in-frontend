/**
 * components/admin/DateRangeFilter.tsx — date range presets plus a custom from/to picker.
 *
 * Presets: Today (default), This week (Mon–today), This month, Custom. All dates are
 * `YYYY-MM-DD` calendar dates in WAT (see lib/time.ts). Purely presentational: the parent
 * stores the choice in the URL and refetches.
 */
import { Button, Field, Flex, Input } from '@chakra-ui/react'
import { presetRange, type RangePreset } from '../../lib/time'

export interface DateRangeValue {
  range: RangePreset
  from: string
  to: string
}

export interface DateRangeFilterProps extends DateRangeValue {
  onChange: (next: DateRangeValue) => void
}

const PRESETS: Array<{ value: RangePreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom' },
]

/**
 * @param props.range The active preset.
 * @param props.from Resolved start date (WAT, inclusive).
 * @param props.to Resolved end date (WAT, inclusive).
 * @param props.onChange Called with the new range, including resolved dates for presets.
 * @returns The preset buttons, and the two date inputs when "Custom" is active.
 */
export function DateRangeFilter({ range, from, to, onChange }: DateRangeFilterProps) {
  function choose(preset: RangePreset) {
    // Custom starts from whatever range is currently shown, so the dates don't jump.
    if (preset === 'custom') onChange({ range: 'custom', from, to })
    else onChange({ range: preset, ...presetRange(preset) })
  }

  return (
    <Flex gap="3" align="flex-end" wrap="wrap">
      <Flex role="group" aria-label="Date range" gap="1" wrap="wrap">
        {PRESETS.map((preset) => (
          <Button
            key={preset.value}
            size="sm"
            minH="11"
            variant={range === preset.value ? 'solid' : 'outline'}
            aria-pressed={range === preset.value}
            onClick={() => choose(preset.value)}
          >
            {preset.label}
          </Button>
        ))}
      </Flex>

      {range === 'custom' && (
        <Flex gap="2" align="flex-end" wrap="wrap">
          <Field.Root width="auto">
            <Field.Label>From</Field.Label>
            <Input
              type="date"
              size="sm"
              minH="11"
              value={from}
              max={to || undefined}
              onChange={(e) => onChange({ range: 'custom', from: e.target.value, to })}
            />
          </Field.Root>
          <Field.Root width="auto">
            <Field.Label>To</Field.Label>
            <Input
              type="date"
              size="sm"
              minH="11"
              value={to}
              min={from || undefined}
              onChange={(e) => onChange({ range: 'custom', from, to: e.target.value })}
            />
          </Field.Root>
        </Flex>
      )}
    </Flex>
  )
}
