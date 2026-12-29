import { makeCanvas } from './load';

/**
 * AI super-resolution with UpscalerJS (TensorFlow.js).
 * The library + model are lazy-loaded only when AI mode is used,
 * and inference runs entirely on this device.
 * The default model upscales 2x per pass; 3x/4x chain passes
 * and the caller resizes to the exact target afterwards.
 */
type UpscalerInstance = {
  upscale: (input: HTMLCanvasElement) => Promise<string>;
};

let instance: UpscalerInstance | null = null;

async function getUpscaler(): Promise<UpscalerInstance> {
  if (instance) return instance;
  const { default: Upscaler } = await import('upscaler');
  instance = new Upscaler() as unknown as UpscalerInstance;
  return instance;
}

export async function upscaleAi(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  onProgress?.('Loading AI model (first time only)…');
  const upscaler = await getUpscaler();
  const passes = Math.max(1, Math.ceil(Math.log2(Math.max(2, factor))));
  let current = source;
  for (let pass = 1; pass <= passes; pass++) {
    onProgress?.(`AI upscaling · pass ${pass}/${passes}…`);
    const dataUrl = await upscaler.upscale(current);
    current = await dataUrlToCanvas(dataUrl);
  }
  return current;
}

function dataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('AI model returned an unreadable image.'));
    img.src = dataUrl;
  });
}
