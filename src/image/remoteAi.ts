import { makeCanvas } from './load';

/**
 * Optional cloud/remote AI engines, chosen by the user in the sidebar.
 * - Gemini: the user's own Google AI Studio API key (stored only in
 *   this browser's localStorage, sent only to Google).
 * - Remote GPU: the user's own server (e.g. a free Google Colab T4
 *   running the notebook in docs/), reached through its tunnel URL.
 * The photo leaves the device only when one of these is selected.
 */
export const GEMINI_KEY_STORAGE = 'pixcale-gemini-key';
export const REMOTE_URL_STORAGE = 'pixcale-remote-gpu-url';
export const PROVIDER_URL_STORAGE = 'pixcale-provider-url';
export const PROVIDER_KEY_STORAGE = 'pixcale-provider-key';
export const PROVIDER_MODEL_STORAGE = 'pixcale-provider-model';
export const MCP_URL_STORAGE = 'pixcale-mcp-url';
export const MCP_KEY_STORAGE = 'pixcale-mcp-key';
export const MCP_TOOL_STORAGE = 'pixcale-mcp-tool';
export const HF_URL_STORAGE = 'pixcale-hf-url';
export const HF_TOKEN_STORAGE = 'pixcale-hf-token';
export const GEMINI_MODEL_STORAGE = 'pixcale-gemini-model';
export const PROVIDER_PATH_STORAGE = 'pixcale-provider-path';
export const REMOTE_TOKEN_STORAGE = 'pixcale-remote-token';

export const UPSCALE_PROMPT = (factor: number) =>
  `Upscale this photo ${factor}x and reconstruct real fine detail ` +
  '(fur, texture, edges). Keep subject, composition, colours and ' +
  'lighting exactly identical. Photorealistic, no artistic changes.';

export async function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG non riuscito'))), 'image/png'));
}

export async function base64ToCanvas(data: string, mime = 'image/png'): Promise<HTMLCanvasElement> {
  const clean = data.replace(/^data:[^;]+;base64,/, '');
  const bytes = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return blobToCanvas(new Blob([bytes], { type: mime }));
}

export async function canvasToBase64(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG non riuscito'))), 'image/png'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  const canvas = makeCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  return canvas;
}

/** Gemini image model: reconstruct detail, keep the photo identical. */
export async function upscaleGemini(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  const key = localStorage.getItem(GEMINI_KEY_STORAGE)?.trim();
  if (!key) throw new Error('Inserisci prima la tua API key Gemini nella sezione 4 · Motore AI.');
  onProgress?.('Gemini: ricostruisco i dettagli…');
  const model = localStorage.getItem(GEMINI_MODEL_STORAGE)?.trim() || 'gemini-2.5-flash-image';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: `Upscale this photo ${factor}x and reconstruct real fine detail ` +
                '(fur, texture, edges). Keep subject, composition, colours and ' +
                'lighting exactly identical. Photorealistic, no artistic changes.',
            },
            { inline_data: { mime_type: 'image/png', data: await canvasToBase64(source) } },
          ],
        }],
        generationConfig: { responseModalities: ['IMAGE'] },
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Gemini ha risposto ${response.status}: controlla API key e quota.`);
  }
  const json = await response.json() as {
    candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string } }[] } }[];
  };
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData) throw new Error('Gemini non ha restituito nessuna immagine.');
  const bytes = Uint8Array.from(atob(part.inlineData.data), (c) => c.charCodeAt(0));
  return blobToCanvas(new Blob([bytes], { type: part.inlineData.mimeType }));
}

/** User's own GPU server (Colab notebook in docs/): POST /upscale. */
export async function upscaleRemoteGpu(
  source: HTMLCanvasElement,
  factor: number,
  model: string,
  faceEnhance: boolean,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  const base = localStorage.getItem(REMOTE_URL_STORAGE)?.trim().replace(/\/$/, '');
  if (!base) throw new Error('Inserisci prima l\'URL del tuo server GPU nella sezione 4 · Motore AI.');
  onProgress?.('GPU remota: invio la foto e ricostruisco i dettagli…');
  const blob = await new Promise<Blob>((resolve, reject) =>
    source.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG non riuscito'))), 'image/png'));
  const form = new FormData();
  form.append('image', blob, 'photo.png');
  form.append('scale', String(Math.round(factor)));
  form.append('model', model);
  form.append('face_enhance', faceEnhance ? '1' : '0');
  const token = localStorage.getItem(REMOTE_TOKEN_STORAGE)?.trim();
  const response = await fetch(`${base}/upscale`, {
    method: 'POST', body: form,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Il server GPU ha risposto ${response.status}. ${detail.slice(0, 200)}`);
  }
  return blobToCanvas(await response.blob());
}
