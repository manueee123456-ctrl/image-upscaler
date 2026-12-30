import { PDFDocument } from 'pdf-lib';

export interface PdfOptions {
  pageSize: 'a4' | 'fit';
  orientation: 'auto' | 'portrait' | 'landscape';
  marginMm: number;
}

const A4: [number, number] = [595.28, 841.89]; // points
const mm = (value: number) => (value * 72) / 25.4;

/** One image per page, in the order given. Runs fully locally. */
export async function imagesToPdf(files: File[], options: PdfOptions): Promise<Blob> {
  const doc = await PDFDocument.create();
  doc.setTitle('Pixcale export');
  doc.setProducer('Pixcale');

  for (const file of files) {
    const image = await embed(doc, file);
    const margin = options.pageSize === 'fit' ? 0 : mm(options.marginMm);
    const [pageW, pageH] = pageDimensions(image.width, image.height, options);
    const page = doc.addPage([pageW, pageH]);
    const scale = Math.min(
      (pageW - margin * 2) / image.width,
      (pageH - margin * 2) / image.height,
    );
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
  }

  const bytes = await doc.save({ useObjectStreams: true });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

function pageDimensions(imgW: number, imgH: number, o: PdfOptions): [number, number] {
  if (o.pageSize === 'fit') return [imgW, imgH];
  const landscape = o.orientation === 'landscape' || (o.orientation === 'auto' && imgW > imgH);
  return landscape ? [A4[1], A4[0]] : A4;
}

/** pdf-lib embeds JPG/PNG directly; anything else goes through canvas. */
async function embed(doc: PDFDocument, file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (file.type === 'image/jpeg') return doc.embedJpg(bytes);
  if (file.type === 'image/png') return doc.embedPng(bytes);
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Conversione foto fallita.'))), 'image/jpeg', 0.92),
  );
  return doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
}
