/**
 * components/AuthLayout.tsx — shared page shell for Login and Clock-In.
 *
 * A light branded background with the company logo above a centred card. The logo is dark
 * green on a transparent/white background, so the page background must stay light.
 * One layout for all breakpoints: Chakra responsive props adapt it (desktop-first,
 * card max ~440px; on tablet it fills the width with side padding).
 * TODO(open-item-7): decide whether a phone layout (<768px) is needed; today `base` styles
 * simply keep the same single-column card working on small screens.
 */
import { Box, Center, Image, Stack } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import logo from '../assets/logo.webp'

/**
 * @param props.children Card content.
 * @returns The page shell with logo and card.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Center
      minH="100dvh"
      px={{ base: '6', md: '10', lg: '6' }}
      py="10"
      bgGradient="to-br"
      gradientFrom="brand.50"
      gradientTo="white"
    >
      <Stack gap={{ base: '6', lg: '8' }} align="center" w="full" maxW={{ base: 'full', lg: '440px' }}>
        <Image src={logo} alt="Greenwich Bank" h={{ base: '12', lg: '16' }} w="auto" />
        <Box
          w="full"
          bg="bg"
          borderRadius="xl"
          borderWidth="1px"
          borderColor="brand.100"
          borderTopWidth="4px"
          borderTopColor="accent"
          boxShadow="lg"
          p={{ base: '6', md: '8' }}
        >
          {children}
        </Box>
      </Stack>
    </Center>
  )
}
