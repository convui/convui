import { defineConfig } from 'vitest/config'

/**
 * Consumer contract tests resolve @convui/* via package exports → dist.
 * Do not alias to package src here.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
