// ────────────────────────────────────────────────────────────────
// MODULE: Vitest Configuration
// ────────────────────────────────────────────────────────────────

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globals: true,
    // The guided run starts npx to look for a browser, which allows itself 120 seconds.
    // The five second default ends the test first on a busy machine.
    testTimeout: 120_000,
  },
});
