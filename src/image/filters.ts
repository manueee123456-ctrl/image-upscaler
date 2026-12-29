import { makeCanvas } from './load';

/** Denoise: blend the image with a blurred copy (amount 0–100). */
export function denoise(source: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  if (amount <= 0) return source;
  const blurred = makeCanvas(source.width, source.height);
  const bCtx = blurred.getContext('2d')!;
  bCtx.filter = `blur(${Math.max(0.4, amount / 28)}px)`;
  bCtx.drawImage(source, 0, 0);

  const out = makeCanvas(source.width, source.height);
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  ctx.globalAlpha = Math.min(0.85, amount / 100);
  ctx.drawImage(blurred, 0, 0);
  return out;
}

/** Sharpen: 3x3 unsharp convolution (amount 0–100). */
export function sharpen(source: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  if (amount <= 0) return source;
  const k = amount / 100; // 0..1
  const kernel = [0, -k, 0, -k, 1 + 4 * k, -k, 0, -k, 0];
  const { width: w, height: h } = source;
  const src = source.getContext('2d')!.getImageData(0, 0, w, h);
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d')!;
  const dst = ctx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let ky = -1; ky <= 1; ky++) {
          const sy = Math.min(h - 1, Math.max(0, y + ky));
          for (let kx = -1; kx <= 1; kx++) {
            const sx = Math.min(w - 1, Math.max(0, x + kx));
            sum += src.data[(sy * w + sx) * 4 + c] * kernel[(ky + 1) * 3 + kx + 1];
          }
        }
        dst.data[o + c] = sum;
      }
      dst.data[o + 3] = src.data[o + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
  return out;
}
