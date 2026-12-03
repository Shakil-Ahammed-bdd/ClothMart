import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // ── Dev server ──────────────────────────────────────────────
  server: {
    port: 5173,
    // Proxy all /api/* requests to the Express backend during development.
    // This avoids CORS issues in dev and mirrors the production setup.
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },

  // ── Path aliases (use @/ instead of ../../) ─────────────────
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
