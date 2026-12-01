/**
 * auth/RequireAuth.tsx — route guard for authenticated pages.
 *
 * Wrap protected routes with it. While the startup session check runs it shows a
 * spinner; with no session it redirects to /login. Any 401 elsewhere clears the
 * session (see SessionProvider), which re-renders this guard and redirects too.
 */
import { Center, Spinner } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useSession } from './session-context'

/**
 * @param props.children The protected page.
 * @returns The page when signed in, a spinner while checking, else a redirect to /login.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession()
  if (status === 'loading') {
    return (
      <Center minH="100dvh">
        <Spinner size="xl" color="brand.solid" />
      </Center>
    )
  }
  if (status === 'unauthenticated') return <Navigate to="/login" replace />
  return <>{children}</>
}
