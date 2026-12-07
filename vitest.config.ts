import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // Next.js resolves the `server-only` marker to a no-op outside a client
      // bundle. Vitest has no such alias, so the same empty module is used here
      // rather than dragging a browser-only guard into the Node test run.
      'server-only': path.resolve(
        __dirname,
        'node_modules/next/dist/compiled/server-only/empty.js',
      ),
    },
  },
});
