import JSZip from 'jszip';

/** Download a blob in the browser / Electron renderer. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Same-named outputs (IMG_1.jpg from two folders) must not overwrite each other. */
export function uniqueNames<T extends { name: string }>(files: T[]): T[] {
  const seen = new Map<string, number>();
  return files.map((file) => {
    const count = (seen.get(file.name) ?? 0) + 1;
    seen.set(file.name, count);
    if (count === 1) return file;
    const dot = file.name.lastIndexOf('.');
    const name = dot > 0
      ? `${file.name.slice(0, dot)}-${count}${file.name.slice(dot)}`
      : `${file.name}-${count}`;
    return { ...file, name };
  });
}

export async function downloadZip(files: { name: string; blob: Blob }[], zipName: string): Promise<void> {
  const zip = new JSZip();
  for (const file of uniqueNames(files)) zip.file(file.name, file.blob);
  downloadBlob(await zip.generateAsync({ type: 'blob' }), zipName);
}

/** Desktop only: write every file into a folder the user picks. */
export async function saveToFolder(files: { name: string; blob: Blob }[]): Promise<string | null> {
  if (!window.pixcaleDesktop) throw new Error('Salva in cartella è disponibile solo nell\'app desktop.');
  const payload = await Promise.all(
    uniqueNames(files).map(async (f) => ({ name: f.name, data: await f.blob.arrayBuffer() })),
  );
  return window.pixcaleDesktop.saveToFolder(payload);
}

export const isDesktop = (): boolean => Boolean(window.pixcaleDesktop);

/** Copy an image to the clipboard as PNG (the universally accepted type). */
export async function copyImage(blob: Blob): Promise<void> {
  const png = blob.type === 'image/png' ? blob : await toPng(blob);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

async function toPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Copia fallita.'))), 'image/png'),
  );
}
