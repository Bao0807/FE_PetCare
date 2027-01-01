import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { resolveSiteOrigin } from './scripts/site-origin.mjs';

const config = {
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@common': path.resolve(__dirname, './src/common'),
      '@features': path.resolve(__dirname, './src/features'),
      '@stores': path.resolve(__dirname, './src/stores'),
      '@services': path.resolve(__dirname, './src/services'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@mocks': path.resolve(__dirname, './src/mocks'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query', 'zustand'],
          maps: ['@vis.gl/react-google-maps'],
        },
      },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_');
  const siteOrigin = resolveSiteOrigin(env.VITE_SITE_URL, env.VITE_API_BASE_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL);

  return {
    ...config,
    define: { 'import.meta.env.VITE_SITE_URL': JSON.stringify(siteOrigin) },
  };
});
