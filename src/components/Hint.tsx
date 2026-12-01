/**
 * components/Hint.tsx — small wrapper around Chakra's Tooltip.
 *
 * Wraps the child in a <span> trigger so the tooltip still shows on a DISABLED button
 * (disabled buttons don't emit pointer events themselves). No network access.
 */
import { Portal, Tooltip } from '@chakra-ui/react'
import type { ReactNode } from 'react'

/**
 * @param props.label Tooltip text. When empty/undefined no tooltip is shown.
 * @param props.children The element the tooltip describes.
 * @returns The children, with a tooltip when `label` is set.
 */
export function Hint({ label, children }: { label?: string; children: ReactNode }) {
  if (!label) return <>{children}</>
  return (
    <Tooltip.Root openDelay={150}>
      <Tooltip.Trigger asChild>
        <span style={{ display: 'inline-flex' }}>{children}</span>
      </Tooltip.Trigger>
      <Portal>
        <Tooltip.Positioner>
          <Tooltip.Content>{label}</Tooltip.Content>
        </Tooltip.Positioner>
      </Portal>
    </Tooltip.Root>
  )
}
