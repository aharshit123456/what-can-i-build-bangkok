/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/; the deploy workflow sets BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  optimizeDeps: { exclude: ['manifold-3d'] },
  build: { chunkSizeWarningLimit: 3000 },
  test: { environment: 'node' },
})
