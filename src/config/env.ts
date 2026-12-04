/**
 * config/env.ts — typed access to Vite environment variables.
 *
 * This is the only file that reads `import.meta.env`. Every variable is documented
 * in `.env.example` and docs/BACKEND_HANDOFF.md.
 */

/**
 * Parsed, typed environment configuration.
 * - apiBaseUrl: prefix for every API request ("" = same origin).
 * - useMocks: opt-in MSW demo; the real monolith API is the default in all environments.
 * - emailDomain: display-only company email domain.
 */
export const env = {
  // BACKEND: point this at the real API origin (VITE_API_BASE_URL).
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, ''),
  useMocks:
    import.meta.env.VITE_USE_MOCKS === undefined
      ? false
      : import.meta.env.VITE_USE_MOCKS === 'true',
  emailDomain: import.meta.env.VITE_EMAIL_DOMAIN ?? 'greenwichbankgroup.com',
} as const
