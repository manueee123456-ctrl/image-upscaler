import type { ProcessedImage, Settings, SourceImage } from '../types';
import { bitmapToCanvas, makeCanvas } from './load';
import { resizeLanczos } from './lanczos';
import { denoise, sharpen } from './filters';
import { encode } from './encode';
import { upscaleAi } from './ai';
import { upscaleGemini, upscaleRemoteGpu } from './remoteAi';
import { upscaleHuggingFace, upscaleMcp, upscaleProvider } from './engines';
import { enhanceImage } from './enhance';

const MAX_PIXELS = 80_000_000; // guard against accidental 16k x 16k canvases
const PRESET_CAPS: Record<string, [number, number]> = {
  web: [1920, 1920], social: [1080, 1080],
  '1080p': [1920, 1080], '4k': [3840, 2160],
};

export function targetSize(srcW: number, srcH: number, s: Settings): { width: number; height: number } {
  let width = s.scale === 'custom' ? (s.customWidth || srcW) : srcW * s.scale;
  let height = s.scale === 'custom' ? (s.customHeight || srcH) : srcH * s.scale;
  const cap = PRESET_CAPS[s.resizePreset];
  if (cap) {
    const ratio = Math.min(1, cap[0] / width, cap[1] / height);
    width *= ratio;
    height *= ratio;
  }
  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));
  if (width * height > MAX_PIXELS) {
    throw new Error(`Risultato ${width}×${height}px: oltre il limite di sicurezza di ${MAX_PIXELS / 1e6} MP. Riduci ingrandimento o misura.`);
  }
  return { width, height };
}

/** Full pipeline: resize/upscale -> denoise -> sharpen -> encode. */
export async function processImage(
  source: SourceImage,
  s: Settings,
  onProgress?: (message: string) => void,
): Promise<ProcessedImage> {
  const { width, height } = targetSize(source.bitmap.width, source.bitmap.height, s);
  const untouched =
    width === source.bitmap.width && height === source.bitmap.height &&
    s.enhance === 0 && s.denoise === 0 && s.sharpen === 0 && s.targetKb === 0 &&
    s.format === source.file.type;
  if (untouched && !s.stripExif) {
    return { blob: source.file, width, height, url: URL.createObjectURL(source.file) };
  }

  let canvas = bitmapToCanvas(source.bitmap);
  // Clean the source first: artifacts removed at native resolution
  // upscale far better than artifacts enlarged then smoothed.
  if (s.enhance > 0) canvas = await enhanceImage(canvas, s.enhance, onProgress);
  if (width !== canvas.width || height !== canvas.height) {
    if (s.algorithm === 'ai' && width > canvas.width) {
      const factor = width / canvas.width;
      canvas = s.aiEngine === 'huggingface'
        ? await upscaleHuggingFace(canvas, factor, onProgress)
        : s.aiEngine === 'gemini'
          ? await upscaleGemini(canvas, factor, onProgress)
          : s.aiEngine === 'provider'
            ? await upscaleProvider(canvas, factor, onProgress)
            : s.aiEngine === 'mcp'
              ? await upscaleMcp(canvas, factor, onProgress)
              : s.aiEngine === 'remote'
                ? await upscaleRemoteGpu(canvas, factor, s.aiModel, s.faceEnhance, onProgress)
                : await upscaleAi(canvas, factor, onProgress);
      if (canvas.width !== width || canvas.height !== height) {
        canvas = await resizeLanczos(canvas, width, height);
      }
    } else if (s.algorithm === 'lanczos') {
      onProgress?.('Ridimensiono con Lanczos…');
      canvas = await resizeLanczos(canvas, width, height);
    } else {
      canvas = resizeBicubic(canvas, width, height);
    }
  }

  canvas = sharpen(denoise(canvas, s.denoise), s.sharpen);
  onProgress?.('Salvo la foto…');
  const { blob, width: outW, height: outH } = await encode(canvas, s.format, s.quality, s.targetKb);
  return { blob, width: outW, height: outH, url: URL.createObjectURL(blob) };
}

/** Stepwise canvas scaling — smoother than one big jump. */
function resizeBicubic(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  let current = source;
  while (current.width > width * 2 || current.height > height * 2) {
    const step = makeCanvas(Math.max(width, current.width / 2), Math.max(height, current.height / 2));
    const ctx = step.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(current, 0, 0, step.width, step.height);
    current = step;
  }
  const out = makeCanvas(width, height);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(current, 0, 0, width, height);
  return out;
}
