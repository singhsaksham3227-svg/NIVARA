import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { claimLensAiPlugin } from './vite-plugin-ai';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), claimLensAiPlugin()],
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api/returns': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
});
