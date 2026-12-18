import { defineConfig } from 'vitest/config';

// Dedicated Node-only runner for Firebase Emulator security-rule tests.
// The regular vitest.config.ts intentionally excludes tests/rules from UI/unit suites.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
