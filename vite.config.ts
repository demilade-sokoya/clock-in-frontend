import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // BACKEND: with VITE_USE_MOCKS=false, proxy API calls to the backend on :5080.
    proxy: Object.fromEntries(['/auth', '/me', '/attendance', '/admin/attendance', '/admin/staff'].map(path => [path, {
      target: 'http://localhost:5080',
      bypass(req: { headers: { accept?: string }; url?: string }) {
        // Page routes belong to React; the print endpoint returns server-rendered HTML.
        if (req.headers.accept?.includes('text/html') && !String(req.url).includes('/print')) return '/index.html'
      },
    }])),
  },
})
