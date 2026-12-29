import { makeCanvas } from './load';

/**
 * "Perfect image" auto-enhance, real pixel processing (no fake filter):
 * 1. Edge-aware smoothing (separable bilateral) removes JPEG blocks,
 *    grain and ugly isolated pixels while keeping real edges sharp,
 *    so flat areas become clean and unified like a quality photo.
 * 2. Auto levels + gentle white balance fix washed-out / tinted shots.
 * 3. Vibrance restores colour without clipping skin tones.
 * 4. Clarity (large-radius unsharp) adds local contrast and depth.
 * Intensity 0–100 scales every stage.
 */
export async function enhanceImage(
  source: HTMLCanvasElement,
  intensity: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  if (intensity <= 0) return source;
  const k = intensity / 100;
  onProgress?.('Miglioramento: pulizia pixel e artefatti…');
  let canvas = await bilateralSmooth(source, k);
  onProgress?.('Miglioramento: luce e colori…');
  canvas = toneAndColour(canvas, k);
  onProgress?.('Miglioramento: dettaglio e contrasto…');
  return clarity(canvas, k);
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Separable bilateral filter: smooths flat areas, preserves edges. */
async function bilateralSmooth(src: HTMLCanvasElement, k: number): Promise<HTMLCanvasElement> {
  const passes = k > 0.88 ? 2 : 1;
  let current = src;
  for (let p = 0; p < passes; p++) {
    current = await bilateralPass(current, true, k);
    current = await bilateralPass(current, false, k);
  }
  return current;
}

async function bilateralPass(
  src: HTMLCanvasElement,
  horizontal: boolean,
  k: number,
): Promise<HTMLCanvasElement> {
  const { width: w, height: h } = src;
  const data = src.getContext('2d')!.getImageData(0, 0, w, h);
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d')!;
  const dst = ctx.createImageData(w, h);
  const radius = k > 0.88 ? 3 : 2;
  const sigmaColour = 13 + k * 24; // gentle: clean grain, keep fur/texture detail
  const spatial = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / 4));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      let r = 0, g = 0, b = 0, weightSum = 0;
      for (let d = -radius; d <= radius; d++) {
        const sx = horizontal ? Math.min(w - 1, Math.max(0, x + d)) : x;
        const sy = horizontal ? y : Math.min(h - 1, Math.max(0, y + d));
        const i = (sy * w + sx) * 4;
        const dr = data.data[i] - data.data[o];
        const dg = data.data[i + 1] - data.data[o + 1];
        const db = data.data[i + 2] - data.data[o + 2];
        const colourDist = (dr * dr + dg * dg + db * db) / (2 * sigmaColour * sigmaColour);
        const weight = spatial[d + radius] * Math.exp(-colourDist);
        r += data.data[i] * weight;
        g += data.data[i + 1] * weight;
        b += data.data[i + 2] * weight;
        weightSum += weight;
      }
      // Blend with the original so texture is cleaned, not erased.
      const blend = Math.min(0.8, 0.22 + k * 0.5);
      dst.data[o] = data.data[o] + (r / weightSum - data.data[o]) * blend;
      dst.data[o + 1] = data.data[o + 1] + (g / weightSum - data.data[o + 1]) * blend;
      dst.data[o + 2] = data.data[o + 2] + (b / weightSum - data.data[o + 2]) * blend;
      dst.data[o + 3] = data.data[o + 3];
    }
    if (y % 160 === 0) await tick();
  }
  ctx.putImageData(dst, 0, 0);
  return out;
}

/** Auto levels (percentile stretch), gray-world WB, vibrance. */
function toneAndColour(src: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const img = src.getContext('2d')!.getImageData(0, 0, w, h);
  const d = img.data;
  const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  const sums = [0, 0, 0];
  const step = Math.max(1, Math.floor(w * h / 200_000)) * 4;
  let samples = 0;
  for (let i = 0; i < d.length; i += step) {
    for (let c = 0; c < 3; c++) { hist[c][d[i + c]]++; sums[c] += d[i + c]; }
    samples++;
  }
  const percentile = (c: number, p: number) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[c][v]; if (acc >= samples * p) return v; }
    return 255;
  };
  const grey = (sums[0] + sums[1] + sums[2]) / 3 / samples;
  const lut = [0, 1, 2].map((c) => {
    const lo = percentile(c, 0.004);
    const hi = Math.max(lo + 24, percentile(c, 0.996));
    const wb = Math.min(1.08, Math.max(0.93, grey / (sums[c] / samples || 1)));
    const table = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      const stretched = ((v - lo) / (hi - lo)) * 255;
      const balanced = v * (1 + (wb - 1) * k * 0.35);
      table[v] = v + (stretched * 0.5 + balanced * 0.5 - v) * k * 0.55;
    }
    return table;
  });

  const vibrance = 1 + k * 0.16;
  for (let i = 0; i < d.length; i += 4) {
    let r = lut[0][d[i]], g = lut[1][d[i + 1]], b = lut[2][d[i + 2]];
    const avg = (r + g + b) / 3;
    const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const boost = 1 + (vibrance - 1) * (1 - sat); // protect saturated colours
    r = avg + (r - avg) * boost;
    g = avg + (g - avg) * boost;
    b = avg + (b - avg) * boost;
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  const out = makeCanvas(w, h);
  out.getContext('2d')!.putImageData(img, 0, 0);
  return out;
}

/** Clarity: local contrast via large-radius unsharp mask. */
function clarity(src: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const blurred = makeCanvas(w, h);
  const bCtx = blurred.getContext('2d')!;
  bCtx.filter = `blur(${Math.max(2, Math.min(w, h) / 90)}px)`;
  bCtx.drawImage(src, 0, 0);
  const base = src.getContext('2d')!.getImageData(0, 0, w, h);
  const blurData = bCtx.getImageData(0, 0, w, h).data;
  const amount = k * 0.22;
  for (let i = 0; i < base.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      base.data[i + c] += (base.data[i + c] - blurData[i + c]) * amount;
    }
  }
  const out = makeCanvas(w, h);
  out.getContext('2d')!.putImageData(base, 0, 0);
  return out;
}
