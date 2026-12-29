import { defineConfig } from 'vite';

// Relative base: the same dist/ works on GitHub Pages (sub-path)
// and inside Electron (file://) without changes.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600, // pdf.js / tf.js lazy chunks
  },
  worker: { format: 'es' },
});
