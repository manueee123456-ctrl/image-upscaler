import { makeCanvas } from './load';

/**
 * Real AI detail reconstruction: ESRGAN-medium (UpscalerJS/TensorFlow.js).
 * Unlike Lanczos/bicubic interpolation, the network synthesises plausible
 * fur, texture and edge detail that is not in the source pixels.
 * Library + model lazy-load only in AI mode; inference is 100% on-device.
 * Native 2x and 4x models; other factors chain/resize afterwards.
 */
type UpscalerInstance = {
  upscale: (
    input: HTMLCanvasElement,
    options?: { patchSize?: number; padding?: number },
  ) => Promise<string>;
};

const instances = new Map<number, UpscalerInstance>();

async function getUpscaler(scale: 2 | 4): Promise<UpscalerInstance> {
  const cached = instances.get(scale);
  if (cached) return cached;
  const [{ default: Upscaler }, model] = await Promise.all([
    import('upscaler'),
    scale === 4
      ? import('@upscalerjs/esrgan-medium/4x')
      : import('@upscalerjs/esrgan-medium/2x'),
  ]);
  // Point the model at the weights bundled with the app (dist/models/),
  // instead of resolving them from a CDN at runtime.
  const definition = model.default as unknown as {
    path?: string;
    _internals?: unknown;
  };
  definition.path = new URL(`models/x${scale}/model.json`, document.baseURI).href;
  delete definition._internals;
  const instance = new Upscaler({ model: definition as never }) as unknown as UpscalerInstance;
  instances.set(scale, instance);
  return instance;
}

export async function upscaleAi(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  // One native ESRGAN pass: 4x model for big enlargements, else 2x.
  const scale: 2 | 4 = factor > 2.5 ? 4 : 2;
  onProgress?.('AI: carico il modello ESRGAN (solo la prima volta)…');
  const upscaler = await getUpscaler(scale);
  onProgress?.(`AI: ricostruisco i dettagli ${scale}×… può volerci un po'`);
  // Patching keeps phone memory bounded on large photos.
  const patchSize = 128; // tiled inference: bounded memory, GPU-friendly
  const dataUrl = await upscaler.upscale(source, { patchSize, padding: 4 });
  return dataUrlToCanvas(dataUrl);
}

function dataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('Il modello AI ha restituito un\'immagine illeggibile.'));
    img.src = dataUrl;
  });
}
