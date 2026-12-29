import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// Bundle the AI model weights into dist/models/ at build time, so the
// app works offline and never depends on a CDN at runtime. The weights
// come from node_modules (installed by CI), not from the git repo.
function copyAiModels(): Plugin {
  return {
    name: 'copy-ai-models',
    closeBundle() {
      for (const scale of [2, 4]) {
        const from = `node_modules/@upscalerjs/esrgan-medium/models/x${scale}`;
        const to = `dist/models/x${scale}`;
        mkdirSync(to, { recursive: true });
        copyFileSync(`${from}/model.json`, `${to}/model.json`);
        copyFileSync(`${from}/group1-shard1of1.bin`, `${to}/group1-shard1of1.bin`);
      }
    },
  };
}

// Relative base: the same dist/ works on GitHub Pages (sub-path)
// and inside Electron (file://) without changes.
export default defineConfig({
  base: './',
  plugins: [copyAiModels()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600, // pdf.js / tf.js lazy chunks
  },
  worker: { format: 'es' },
});
