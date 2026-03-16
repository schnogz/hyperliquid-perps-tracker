import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    coverage: {
      include: ['app/**/*'],
    },
    environment: 'node',
    reporters: [
      'default',
      process.env.CI ? 'github-actions' : {},
    ],
  },
});
