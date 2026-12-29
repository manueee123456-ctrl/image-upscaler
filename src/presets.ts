import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  scale: 2, customWidth: 0, customHeight: 0, lockAspect: true,
  algorithm: 'lanczos', aiEngine: 'local', aiModel: 'general', faceEnhance: false, resizePreset: 'none',
  enhance: 50, denoise: 8, sharpen: 18,
  format: 'image/webp', quality: 82, targetKb: 0, stripExif: true,
};

export const BUILT_IN_PRESETS: Record<string, Partial<Settings>> = {
  'Web Optimized': { scale: 1, resizePreset: 'web', format: 'image/webp', quality: 80, targetKb: 500, enhance: 50 },
  'Lossless Archive': { scale: 1, resizePreset: 'none', format: 'image/png', quality: 100, targetKb: 0, enhance: 0, denoise: 0, sharpen: 0 },
  'High-Res Print': { scale: 4, algorithm: 'ai', format: 'image/png', quality: 100, sharpen: 25, enhance: 70 },
  'Compact PDF': { scale: 1, resizePreset: 'social', format: 'image/jpeg', quality: 72, targetKb: 300, enhance: 45 },
};

const STORAGE_KEY = 'pixcale.presets.v1';

export function loadUserPresets(): Record<string, Settings> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, Settings>;
  } catch {
    return {};
  }
}

export function saveUserPreset(name: string, settings: Settings): void {
  const all = loadUserPresets();
  all[name] = settings;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}
