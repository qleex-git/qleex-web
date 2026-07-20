import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.tsx'],
    css: false,
    // `node_modules/**` only matches at the ROOT — a nested node_modules is not
    // covered, which is how a Stryker sandbox (a full copy of the repo, its own
    // node_modules included) got swept into every local run: 464 real test files
    // became 1906, and the mutant copies failed by design, so `vitest run` came
    // back red with ~700 phantom failures that had nothing to do with the code.
    // `**/node_modules/**` covers any depth; the tmp dirs are excluded by name
    // so a mutation run can never again masquerade as a regression.
    exclude: ['e2e/**', '**/node_modules/**', '.stryker-tmp*/**', '.next/**'],
    // `npx vitest run --coverage`. No CI gate yet — see the coverage notes in
    // docs/TEST_AUDIT.md (backend repo) for the priority backlog.
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      exclude: [
        'e2e/**',
        'node_modules/**',
        'src/test/**',
        'src/**/__tests__/**',
        'src/types/api-generated.ts',
        '**/*.d.ts',
        '**/*.config.*',
        '.next/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
