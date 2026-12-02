/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;
          // Split large dependency groups so the initial route ships less code
          // and long-lived vendor chunks cache independently of app code.
          if (
            normalized.includes('/react-dom/') ||
            normalized.includes('/react/') ||
            normalized.includes('/scheduler/')
          ) {
            return 'react';
          }
          if (normalized.includes('/react-router') || normalized.includes('/@remix-run/')) return 'router';
          if (normalized.includes('/@tanstack/')) return 'query';
          if (
            normalized.includes('/react-hook-form/') ||
            normalized.includes('/@hookform/') ||
            normalized.includes('/zod/')
          ) {
            return 'forms';
          }
          if (normalized.includes('/recharts/') || normalized.includes('/d3-')) return 'charts';
          if (normalized.includes('/@radix-ui/')) return 'radix';
          if (normalized.includes('/lucide-react/')) return 'icons';
          if (
            normalized.includes('/socket.io-client/') ||
            normalized.includes('/engine.io-client/')
          ) {
            return 'socket';
          }
          return 'vendor';
        },
      },
    },
  },
});
