/**
 * theme/AppProvider.tsx — wraps the app in Chakra's provider and mounts the toaster.
 */
import { ChakraProvider } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { system } from './system'
import { AppToaster } from './toaster'

/**
 * @param props.children The application tree.
 * @returns The tree wrapped with Chakra theming and the toast host.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  return (
    <ChakraProvider value={system}>
      {children}
      <AppToaster />
    </ChakraProvider>
  )
}
