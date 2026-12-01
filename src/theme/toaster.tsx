/**
 * theme/toaster.tsx — Chakra v3 toast setup.
 *
 * Exports `toaster` (call `toaster.create({...})` from anywhere) and the
 * <AppToaster /> host component, which must be rendered once near the root.
 */
import {
  Toaster as ChakraToaster,
  Portal,
  Spinner,
  Stack,
  Toast,
  createToaster,
} from '@chakra-ui/react'

/** Global toast controller. Usage: `toaster.create({ title, type: 'success' })`. */
export const toaster = createToaster({
  placement: 'top',
  pauseOnPageIdle: true,
})

/** Renders active toasts. Mount once (see theme/AppProvider.tsx). */
export function AppToaster() {
  return (
    <Portal>
      <ChakraToaster toaster={toaster} insetInline={{ mdDown: '4' }}>
        {(toast) => (
          <Toast.Root width={{ md: 'sm' }}>
            {toast.type === 'loading' ? <Spinner size="sm" color="brand.solid" /> : <Toast.Indicator />}
            <Stack gap="1" flex="1" maxWidth="100%">
              {toast.title && <Toast.Title>{toast.title}</Toast.Title>}
              {toast.description && <Toast.Description>{toast.description}</Toast.Description>}
            </Stack>
            {toast.closable && <Toast.CloseTrigger />}
          </Toast.Root>
        )}
      </ChakraToaster>
    </Portal>
  )
}
