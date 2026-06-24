import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.tsx'],
    css: false,
    exclude: ['e2e/**', 'node_modules/**'],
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
