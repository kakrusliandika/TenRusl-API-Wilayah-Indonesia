import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'archive'],
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/tenrusl-types.ts'],
    },
    reporter: ['verbose'],
    sequence: {
      concurrent: false,
    },
  },
  resolve: {
    extensions: ['.ts', '.js', '.mjs'],
  },
});
