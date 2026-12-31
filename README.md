# Pixcale — Image Upscaler & Compressor

[![Deploy to GitHub Pages](https://github.com/manueee123456-ctrl/image-upscaler/actions/workflows/deploy.yml/badge.svg)](https://github.com/manueee123456-ctrl/image-upscaler/actions/workflows/deploy.yml)
[![Windows build](https://github.com/manueee123456-ctrl/image-upscaler/actions/workflows/release.yml/badge.svg)](https://github.com/manueee123456-ctrl/image-upscaler/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](LICENSE)

Upscale, compress and convert images — and work with PDFs — **entirely on your
device**. No uploads, no accounts, no tracking. The same codebase ships as a
static web app and as a Windows desktop app.

**[Open the web app](https://manueee123456-ctrl.github.io/image-upscaler/)** ·
**[Download the Windows app](https://github.com/manueee123456-ctrl/image-upscaler/releases)**

![Pixcale interface](docs/preview.svg)

## Features

### Upscaling
- 1× / 2× / 3× / 4× or custom width × height with aspect-ratio lock
- **Lanczos-3** resampling (sharp), **bicubic** (fast), or **AI
  super-resolution** running locally via [UpscalerJS](https://upscalerjs.com)
  (TensorFlow.js; the model downloads once, images never leave the device)
- **Auto-enhance ("Rendi perfetta")**: edge-aware smoothing removes JPEG
  blocks, grain and stray pixels and unifies flat areas, then auto levels,
  white balance, vibrance and clarity restore light, colour and detail
- Optional denoise and sharpening after upscaling
- Simple Italian UI: three one-tap actions (perfect / AI 4x / lightweight),
  with every option and setting visible in the sidebar
- **Six AI engines, all with settings**: local ESRGAN (bundled weights,
  offline), free Hugging Face ZeroGPU Space, Gemini with your own API key,
  any OpenAI-compatible provider (endpoint + key + model), any HTTP MCP
  server exposing an image tool, and your own remote GPU (free Colab T4
  notebook in `docs/`, plus ready-to-publish Hugging Face Spaces in
  `hf-spaces/`). Model picker: General / Plus / SeedVR2 / Diffuser,
  with optional face enhancement on the remote GPU
- Quick resize presets: Web, Social, 1080p, 4K

### Compression & conversion
- Convert between **WebP, AVIF, JPEG and PNG** (AVIF needs a browser with an
  AVIF encoder, e.g. recent Chrome/Edge)
- Quality slider with live size estimate and before/after stats
- **Target file size** (e.g. "under 500 KB") via quality binary search,
  or dimension step-down for PNG
- EXIF metadata is stripped on re-encode, for privacy

### PDF tools
- Images → PDF: single or multi-page, A4 or fit-to-image,
  portrait/landscape/auto, adjustable margins, drag to reorder pages
- PDF compressor: Light (keeps text, strips metadata), Balanced and
  Extreme (re-render pages for much smaller files), with saved-% readout

### Workflow
- Before/after split slider, zoom, pan, fit-to-screen and 100% view
- Batch processing with progress, ZIP or PDF export
  (desktop app: save straight to a folder)
- Copy result to clipboard, paste images with `Ctrl+V`,
  `+` / `-` zoom, hold `Space` to peek at the original
- Built-in presets (Web Optimized, Lossless Archive, High-Res Print,
  Compact PDF) plus your own saved presets
- Refined dark UI with a clean light mode

## Run locally

```bash
git clone https://github.com/manueee123456-ctrl/image-upscaler.git
cd image-upscaler
npm install
npm run dev        # web app at http://localhost:5173
```

Desktop app (Windows):

```bash
npm run desktop:dev   # build + launch Electron
npm run desktop       # build the .exe installer + portable into release/
```

## How it is built

One small, modular TypeScript codebase — every file has a single
responsibility and stays under ~200 lines:

```text
src/
  main.ts            wiring: tabs, paste, shortcuts, live preview
  ui/                controls (sidebar), viewer, batch, pdfTools
  image/             load, lanczos, filters, encode, ai, process
  pdf/               imagesToPdf, compressPdf
  styles/            base, layout, viewer, lists
electron/            main + preload (window, folder export only)
.github/workflows/   deploy.yml (Pages), release.yml (Windows .exe)
```

- **Web:** Vite build → static files → GitHub Pages on every push to `main`.
- **Desktop:** the same `dist/` inside Electron, packaged with
  electron-builder. Pushing a `v*` tag builds the `.exe` on GitHub Actions
  and publishes it to Releases.
- Dependencies are pinned to exact versions in `package.json`.

Key libraries: [pdf-lib](https://pdf-lib.js.org),
[pdf.js](https://mozilla.github.io/pdf.js/), [JSZip](https://stuk.github.io/jszip/),
[UpscalerJS](https://upscalerjs.com).

## Privacy

All processing happens in your browser or in the desktop app. The only
network request the app can make is downloading the AI model the first time
you use AI mode. Your images and PDFs are never uploaded anywhere.

## License

[MIT](LICENSE)
