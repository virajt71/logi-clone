import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist' },
  test: { include: ['shared/**/*.test.ts', 'src/**/*.test.ts', 'electron/**/*.test.ts'] }
});
