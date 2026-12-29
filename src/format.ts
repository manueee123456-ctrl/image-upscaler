export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
}

/** Signed saving: positive means the output is smaller. */
export function savingPercent(original: number, output: number): number {
  if (original <= 0) return 0;
  return Math.round((1 - output / original) * 100);
}

export function extensionFor(format: string): string {
  return { 'image/webp': 'webp', 'image/avif': 'avif', 'image/jpeg': 'jpg', 'image/png': 'png' }[format] ?? 'bin';
}

export function outputName(fileName: string, format: string, suffix = '-pixcale'): string {
  const base = fileName.replace(/\.[^.]+$/, '') || 'image';
  return `${base}${suffix}.${extensionFor(format)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
