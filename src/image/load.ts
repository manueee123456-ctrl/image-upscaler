import type { SourceImage } from '../types';

/** Decode a file once; EXIF orientation is applied by the browser. */
export async function loadSource(file: File): Promise<SourceImage> {
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" non è una foto.`);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(
      `Non riesco ad aprire "${file.name}": formato non supportato dal browser (es. HEIC) o file danneggiato.`,
    );
  }
  return { file, bitmap, url: URL.createObjectURL(file) };
}

export function bitmapToCanvas(bitmap: ImageBitmap | HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  return canvas;
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}
