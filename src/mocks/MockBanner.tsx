/**
 * mocks/MockBanner.tsx — dev-only banner shown while a `?mock=` scenario is active.
 *
 * Why: the scenario is remembered for the tab (see switches.ts), so a forgotten
 * `?mock=badlogin` makes every login fail with no visible reason. This banner makes the
 * active scenario obvious and gives a one-click way to clear it.
 * Renders nothing when mocks are off or no scenario is set.
 */
import { Box, Button, Text } from '@chakra-ui/react'
import { env } from '../config/env'
import { getMockSwitch } from './switches'

/** @returns A fixed top banner naming the active mock scenario, or null. */
export function MockBanner() {
  const scenario = env.useMocks ? getMockSwitch() : undefined
  if (!scenario) return null

  function clear() {
    // Navigating with ?mock=none clears the stored scenario at startup (captureMockSwitch).
    window.location.assign(`${window.location.pathname}?mock=none`)
  }

  return (
    <Box
      position="fixed"
      top="0"
      insetInline="0"
      zIndex="banner"
      bg="orange.subtle"
      color="orange.fg"
      px="4"
      py="1"
      display="flex"
      justifyContent="center"
      alignItems="center"
      gap="3"
    >
      <Text fontSize="sm">
        Mock scenario active: <strong>{scenario}</strong>
      </Text>
      <Button size="xs" variant="outline" colorPalette="orange" onClick={clear}>
        Clear
      </Button>
    </Box>
  )
}
