import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Deliberately separate from vite.config.ts: tests run in Node/jsdom, not workerd.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'virtual:knowledge': fileURLToPath(
        new URL('./tests/support/knowledge-bundle.ts', import.meta.url),
      ),
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
