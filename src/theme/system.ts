/**
 * theme/system.ts — Chakra UI v3 design system (tokens + global styles).
 *
 * Extends Chakra's default config with a "brand" colour palette and a
 * branded page background. No network calls; purely visual configuration.
 */
import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react'

const config = defineConfig({
  theme: {
    tokens: {
      colors: {
        // Dark green (600) taken from the logo; the light green accent is 'accent' below.
        // TODO: replace with the official brand palette once available (only the logo colours are known).
        accent: { value: '#84b940' },
        brand: {
          50: { value: '#e8f5ee' },
          100: { value: '#c5e6d3' },
          200: { value: '#9fd5b6' },
          300: { value: '#72c195' },
          400: { value: '#45ab74' },
          500: { value: '#1f8a55' },
          600: { value: '#0a5f35' },
          700: { value: '#094b30' },
          800: { value: '#073a25' },
          900: { value: '#04271a' },
        },
      },
    },
    semanticTokens: {
      colors: {
        brand: {
          solid: { value: '{colors.brand.600}' },
          contrast: { value: 'white' },
          fg: { value: '{colors.brand.700}' },
          muted: { value: '{colors.brand.100}' },
          subtle: { value: '{colors.brand.50}' },
          emphasized: { value: '{colors.brand.200}' },
          focusRing: { value: '{colors.brand.500}' },
        },
      },
    },
  },
  globalCss: {
    body: {
      // Light backdrop: the logo is dark green on white.
      bg: 'white',
      colorPalette: 'brand',
    },
    // Browser surfaces themed from the palette instead of left at defaults.
    '::selection': { bg: 'brand.200', color: 'brand.900' },
    'h1, h2, h3': { textWrap: 'balance', letterSpacing: '-0.01em' },
    'input': { caretColor: '{colors.brand.600}' },
  },
})

/** The Chakra system object passed to <ChakraProvider value={system}>. */
export const system = createSystem(defaultConfig, config)
