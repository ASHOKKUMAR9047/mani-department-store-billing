import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react({
      babel: {
        configFile: false,
        babelrc: false,
      },
    }),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    host: true,
    fs: {
      strict: true,
      allow: ['.'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
