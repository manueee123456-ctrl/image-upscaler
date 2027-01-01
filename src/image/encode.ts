import { makeCanvas } from './load';
import type { OutputFormat } from '../types';

function toBlob(canvas: HTMLCanvasElement, format: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Codifica fallita.'))),
      format,
      quality / 100,
    );
  });
}

/**
 * Encode a canvas. With a target size, quality is binary-searched
 * (lossy formats) or dimensions are stepped down (PNG).
 * Re-encoding never carries EXIF over — that is the privacy guarantee.
 */
export async function encode(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality: number,
  targetKb: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const flat = format === 'image/jpeg' ? flatten(canvas) : canvas;
  let blob = await toBlob(flat, format, quality);
  if (blob.type !== format) {
    throw new Error(`Questo browser non sa salvare in ${format.split('/')[1].toUpperCase()}. Prova WebP o JPEG.`);
  }
  if (targetKb <= 0 || blob.size <= targetKb * 1024) {
    return { blob, width: flat.width, height: flat.height };
  }

  const target = targetKb * 1024;
  if (format !== 'image/png') {
    // best = highest quality that fits; smallest = fallback when even
    // quality 1 cannot reach the target (never return the huge original).
    let lo = 1, hi = quality, best: Blob | null = null, smallest = blob;
    for (let i = 0; i < 8; i++) {
      const mid = Math.round((lo + hi) / 2);
      const candidate = await toBlob(flat, format, mid);
      if (candidate.size < smallest.size) smallest = candidate;
      if (candidate.size <= target) { best = candidate; lo = mid + 1; }
      else { hi = mid - 1; }
      if (lo > hi) break;
    }
    return { blob: best ?? smallest, width: flat.width, height: flat.height };
  }

  // PNG is lossless: shrink dimensions until the target is met.
  let current = flat;
  for (let i = 0; i < 10 && blob.size > target; i++) {
    const ratio = Math.sqrt(target / blob.size) * 0.95;
    const next = makeCanvas(current.width * ratio, current.height * ratio);
    next.getContext('2d')!.drawImage(current, 0, 0, next.width, next.height);
    current = next;
    blob = await toBlob(current, format, 100);
  }
  return { blob, width: current.width, height: current.height };
}

/** JPEG has no alpha: composite on white instead of black. */
function flatten(source: HTMLCanvasElement): HTMLCanvasElement {
  const out = makeCanvas(source.width, source.height);
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(source, 0, 0);
  return out;
}
