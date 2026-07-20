// Vitest config used ONLY by mutation testing (`npm run test:mutation`).
// Not part of the build, not part of `npm test` — see docs/mutation-testing.md.
//
// Why a separate config at all: Stryker runs the test suite once per surviving
// mutant. Against the full ~4.5k-test suite that is hours of wall clock, so this
// narrows vitest to just the tests that actually cover the mutated files in
// stryker.audit.json. The two `include`/`mutate` lists are a pair — widen the
// mutate targets and you must add the tests covering them here, or Stryker will
// report every new mutant as "survived" simply because nothing exercised it.
//
// `.stryker-tmp*/**` in `exclude` is load-bearing: Stryker's sandbox is a full
// copy of the repo, and without it vitest discovers the copies too (the suite
// went 464 -> 1906 files and produced ~700 phantom failures).
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.tsx'],
    css: false,
    include: [
      'src/__tests__/middleware.test.ts',
      'src/__tests__/middleware.offline.test.ts',
      'src/lib/__tests__/device-id.test.ts',
      'src/lib/__tests__/routes.test.ts',
      'src/lib/__tests__/admin-api.test.ts',
      'src/lib/server/__tests__/**/*.test.ts',
      'src/stores/__tests__/**/*.test.ts',
      'src/app/api/auth/**/__tests__/**/*.test.ts',
    ],
    exclude: ['e2e/**', 'node_modules/**', '.stryker-tmp*/**', '.next/**'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
