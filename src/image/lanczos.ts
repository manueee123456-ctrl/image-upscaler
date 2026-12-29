import { makeCanvas } from './load';

/**
 * Separable Lanczos-3 resampling on raw pixels.
 * Canvas smoothing is bicubic-like; this is the sharper option.
 * Runs in row chunks so the UI can breathe on large images.
 */
const A = 3;

function kernel(x: number): number {
  if (x === 0) return 1;
  if (Math.abs(x) >= A) return 0;
  const px = Math.PI * x;
  return (A * Math.sin(px) * Math.sin(px / A)) / (px * px);
}

interface Weights { start: number; values: Float32Array }

function axisWeights(srcSize: number, dstSize: number): Weights[] {
  const scale = srcSize / dstSize;
  const support = A * Math.max(1, scale);
  const result: Weights[] = [];
  for (let i = 0; i < dstSize; i++) {
    const center = (i + 0.5) * scale - 0.5;
    const start = Math.max(0, Math.floor(center - support));
    const end = Math.min(srcSize - 1, Math.ceil(center + support));
    const values = new Float32Array(end - start + 1);
    let sum = 0;
    for (let j = start; j <= end; j++) {
      const w = kernel((j - center) / Math.max(1, scale));
      values[j - start] = w;
      sum += w;
    }
    for (let j = 0; j < values.length; j++) values[j] /= sum || 1;
    result.push({ start, values });
  }
  return result;
}

export async function resizeLanczos(
  source: HTMLCanvasElement,
  width: number,
  height: number,
  onProgress?: (ratio: number) => void,
): Promise<HTMLCanvasElement> {
  const src = source.getContext('2d')!.getImageData(0, 0, source.width, source.height);
  const xWeights = axisWeights(source.width, width);
  const yWeights = axisWeights(source.height, height);

  // Horizontal pass: source.width x source.height -> width x source.height
  const tmp = new Float32Array(width * source.height * 4);
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < width; x++) {
      const { start, values } = xWeights[x];
      const out = (y * width + x) * 4;
      for (let k = 0; k < values.length; k++) {
        const inp = (y * source.width + start + k) * 4;
        const w = values[k];
        tmp[out] += src.data[inp] * w;
        tmp[out + 1] += src.data[inp + 1] * w;
        tmp[out + 2] += src.data[inp + 2] * w;
        tmp[out + 3] += src.data[inp + 3] * w;
      }
    }
    if (y % 128 === 0) { onProgress?.(y / source.height / 2); await tick(); }
  }

  // Vertical pass: width x source.height -> width x height
  const outCanvas = makeCanvas(width, height);
  const outCtx = outCanvas.getContext('2d')!;
  const out = outCtx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const { start, values } = yWeights[y];
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0; k < values.length; k++) {
        const inp = ((start + k) * width + x) * 4;
        const w = values[k];
        r += tmp[inp] * w; g += tmp[inp + 1] * w;
        b += tmp[inp + 2] * w; a += tmp[inp + 3] * w;
      }
      out.data[o] = r; out.data[o + 1] = g; out.data[o + 2] = b; out.data[o + 3] = a;
    }
    if (y % 128 === 0) { onProgress?.(0.5 + y / height / 2); await tick(); }
  }
  outCtx.putImageData(out, 0, 0);
  onProgress?.(1);
  return outCanvas;
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
