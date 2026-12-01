/**
 * pages/LoginPage.tsx — the Login screen (/login).
 *
 * Collects the AD username (`firstName.lastName`) and password and signs in through
 * useSession().signIn → authService.login → POST /auth/login.
 * Talks to: nothing directly; all network access goes through src/auth and src/api.
 * If a valid session already exists the user is redirected straight to /clock-in.
 */
import { Alert, Button, Field, Heading, IconButton, Input, InputGroup, Stack, Text } from '@chakra-ui/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useSession } from '../auth/session-context'
import { AuthLayout } from '../components/AuthLayout'
import { env } from '../config/env'
import { normaliseUsername, validateUsername } from '../lib/username'

const LAST_USERNAME_KEY = 'clockin.lastUsername'

/** @returns The username remembered on this device, or '' (storage may be blocked). */
function loadLastUsername(): string {
  try {
    return localStorage.getItem(LAST_USERNAME_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Remembers the username (never the password) for next time on this device. */
function saveLastUsername(username: string): void {
  try {
    localStorage.setItem(LAST_USERNAME_KEY, username)
  } catch {
    // Storage unavailable: the user just retypes it next time.
  }
}

/**
 * Maps an API error code to the user-facing message.
 * Why: the front end switches on `code`, never on the server's `message`.
 * Messages never reveal whether a username exists: an unknown user and a wrong password
 * both arrive as INVALID_CREDENTIALS.
 * @param error Whatever signIn threw.
 */
function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'Username or password is incorrect.'
      case 'ACCOUNT_LOCKED':
        return 'Your account is locked. Please contact IT.'
      case 'TOO_MANY_ATTEMPTS':
        return 'Too many attempts. Please wait a few minutes and try again.'
      case 'STAFF_NOT_FOUND':
        return "Your account isn't set up for clock-in. Please contact HR/IT."
    }
  }
  return 'Something went wrong. Please try again.'
}

/** @returns The Login page. */
export default function LoginPage() {
  const { status, signIn } = useSession()
  // Read once: whether we prefilled decides which field gets focus.
  const [initialUsername] = useState(loadLastUsername)
  const [username, setUsername] = useState(initialUsername)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Returning user: the username is filled in, so put the cursor in the password field.
  useEffect(() => {
    if (initialUsername) passwordRef.current?.focus()
  }, [initialUsername])

  // A valid session already exists → skip Login.
  if (status === 'authenticated') return <Navigate to="/clock-in" replace />

  /** Tidies the field when the user leaves it (e.g. turns a pasted email into a username). */
  function handleUsernameBlur() {
    setUsername((current) => normaliseUsername(current))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return // belt and braces with the disabled button: no double submission

    const normalised = normaliseUsername(username)
    setUsername(normalised)
    const validation = validateUsername(normalised)
    setUsernameError(validation)
    if (validation) return

    setFormError(null)
    setSubmitting(true)
    try {
      await signIn(normalised, password)
      saveLastUsername(normalised)
      // On success the session status flips to 'authenticated' and the redirect above runs.
    } catch (error) {
      setFormError(messageFor(error))
    } finally {
      // Why: the password should not linger in memory/React state after being sent,
      // whether the attempt worked or not. The user retypes it after an error.
      setPassword('')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="5">
          <Heading size="xl" fontWeight="semibold">
            Sign in
          </Heading>

          {formError && (
            <Alert.Root status="error" role="alert">
              <Alert.Indicator />
              <Alert.Title>{formError}</Alert.Title>
            </Alert.Root>
          )}

          <Field.Root invalid={usernameError !== null}>
            <Field.Label>Username</Field.Label>
            <InputGroup
              endElement={
                <Text color="fg.muted" fontSize="sm" pe="1" whiteSpace="nowrap">
                  @{env.emailDomain}
                </Text>
              }
            >
              <Input
                minH="11"
                size="lg"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  setUsernameError(null)
                }}
                onBlur={handleUsernameBlur}
                // Reserve room for the fixed domain suffix so typed text never runs underneath it.
                pe="13rem"
                placeholder="firstName.lastName"
                autoComplete="username"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus={!initialUsername}
              />
            </InputGroup>
            <Field.HelperText>Use the same username and password as your work computer.</Field.HelperText>
            <Field.ErrorText>{usernameError}</Field.ErrorText>
          </Field.Root>

          <Field.Root>
            <Field.Label>Password</Field.Label>
            <InputGroup
              endElement={
                <IconButton
                  variant="ghost"
                  size="sm"
                  minW="11"
                  minH="11"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <Text fontSize="xs">{showPassword ? 'Hide' : 'Show'}</Text>
                </IconButton>
              }
            >
              <Input
                minH="11"
                ref={passwordRef}
                size="lg"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </InputGroup>
          </Field.Root>

          <Button type="submit" size="xl" minH="12" colorPalette="brand" loading={submitting} disabled={submitting}>
            Sign in
          </Button>
        </Stack>
      </form>
    </AuthLayout>
  )
}
