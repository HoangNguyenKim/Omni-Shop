import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 9999,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:9998',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:9998',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 9999,
    strictPort: true,
    allowedHosts: true,
  },
});
