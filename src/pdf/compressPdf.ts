import { PDFDocument } from 'pdf-lib';
import type { PdfLevel } from '../types';

/**
 * Local PDF compression.
 * light:    re-save with object streams, strip metadata (text kept).
 * balanced: re-render pages at 150 dpi, JPEG q72 (big saving, text lost).
 * extreme:  re-render pages at 100 dpi, JPEG q50 (smallest, text lost).
 */
export async function compressPdf(
  file: File,
  level: PdfLevel,
  onProgress?: (message: string) => void,
): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (level === 'light') return compressLight(bytes);
  const dpi = level === 'balanced' ? 150 : 100;
  const quality = level === 'balanced' ? 0.72 : 0.5;
  return compressByRendering(bytes, dpi, quality, onProgress);
}

async function compressLight(bytes: Uint8Array): Promise<Blob> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setProducer('Pixcale');
  const out = await doc.save({ useObjectStreams: true, addDefaultPage: false });
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}

async function compressByRendering(
  bytes: Uint8Array,
  dpi: number,
  quality: number,
  onProgress?: (message: string) => void,
): Promise<Blob> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const source = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const doc = await PDFDocument.create();
  doc.setProducer('Pixcale');
  const scale = dpi / 72;

  for (let pageNo = 1; pageNo <= source.numPages; pageNo++) {
    onProgress?.(`Comprimo pagina ${pageNo}/${source.numPages}…`);
    const page = await source.getPage(pageNo);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const jpeg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Pagina PDF non leggibile.'))), 'image/jpeg', quality),
    );
    const image = await doc.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
    const [w, h] = [viewport.width / scale, viewport.height / scale];
    doc.addPage([w, h]).drawImage(image, { x: 0, y: 0, width: w, height: h });
    page.cleanup();
  }

  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}
