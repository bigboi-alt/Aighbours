import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4190',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:4190',
        ws: true,
      },
    },
  },
});
