/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { pwaPlugin } from './build/pwa-plugin.ts';

/**
 * Content-Security-Policy faqat production build'ga qo'shiladi
 * (dev rejimida Vite HMR inline skriptlardan foydalanadi).
 * Server sozlanganda xuddi shu siyosatni HTTP sarlavha sifatida ham bering (frame-ancestors faqat sarlavhada ishlaydi).
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

export default defineConfig({
  // nisbiy yo'llar: ilova istalgan papkadan / statik hostingdan ochiladi
  base: './',
  plugins: [react(), cspPlugin(), pwaPlugin()],
  preview: { headers: { 'Content-Security-Policy': CSP + "; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Kutubxonalar alohida chunk'larda (brauzer keshida uzoq saqlanadi).
        // React yuqori ustuvorlikda — menyu 3D kutubxonasini (three.js) yuklamasdan ochiladi.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/, priority: 20 },
            { name: 'vendor-3d', test: /node_modules[\\/](three|@react-three|its-fine|suspend-react|react-reconciler|react-use-measure)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
