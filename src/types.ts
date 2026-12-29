export type Algorithm = 'lanczos' | 'bicubic' | 'ai';
export type AiEngine = 'local' | 'huggingface' | 'gemini' | 'provider' | 'mcp' | 'remote';
export type AiModel = 'general' | 'plus' | 'seedvr2' | 'diffuser';
export type OutputFormat = 'image/webp' | 'image/avif' | 'image/jpeg' | 'image/png';
export type ResizePreset = 'none' | 'web' | 'social' | '1080p' | '4k';
export type PdfLevel = 'light' | 'balanced' | 'extreme';

export interface Settings {
  scale: 1 | 2 | 3 | 4 | 'custom';
  customWidth: number;
  customHeight: number;
  lockAspect: boolean;
  algorithm: Algorithm;
  aiEngine: AiEngine;
  aiModel: AiModel;
  faceEnhance: boolean;
  resizePreset: ResizePreset;
  enhance: number; // 0–100, auto "perfect image" pipeline
  denoise: number; // 0–100
  sharpen: number; // 0–100
  format: OutputFormat;
  quality: number; // 1–100
  targetKb: number; // 0 = off
  stripExif: boolean;
}

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
  /** Object URL for preview; caller owns revocation. */
  url: string;
}

export interface SourceImage {
  file: File;
  bitmap: ImageBitmap;
  url: string;
}

declare global {
  interface Window {
    pixcaleDesktop?: {
      saveToFolder: (files: { name: string; data: ArrayBuffer }[]) => Promise<string | null>;
    };
  }
}
