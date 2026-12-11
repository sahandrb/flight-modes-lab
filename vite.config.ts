import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // './' works from any sub-path; the Pages workflow sets BASE=/flight-modes-lab/
  base: process.env.BASE ?? './',
  plugins: [react()],
  server: { fs: { allow: ['.'] } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 60000 },
} as any);
