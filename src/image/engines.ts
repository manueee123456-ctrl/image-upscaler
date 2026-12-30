import {
  base64ToCanvas, blobToCanvas, canvasBlob, canvasToBase64,
  MCP_KEY_STORAGE, MCP_TOOL_STORAGE, MCP_URL_STORAGE,
  HF_TOKEN_STORAGE, HF_URL_STORAGE, PROVIDER_KEY_STORAGE, PROVIDER_MODEL_STORAGE,
  PROVIDER_PATH_STORAGE, PROVIDER_URL_STORAGE,
  UPSCALE_PROMPT,
} from './remoteAi';

/**
 * Free public Hugging Face ZeroGPU Space (Real-ESRGAN), no account or
 * key needed: uses the visitor's free daily GPU quota. The Space is a
 * third-party service, so the photo is uploaded to Hugging Face.
 */
export async function upscaleHuggingFace(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  const base = (localStorage.getItem(HF_URL_STORAGE)?.trim().replace(/\/$/, '') ||
    'https://sorabing-image-upscaler.hf.space');
  const hfToken = localStorage.getItem(HF_TOKEN_STORAGE)?.trim();
  const auth = hfToken ? { Authorization: `Bearer ${hfToken}` } : undefined;
  onProgress?.('Hugging Face gratis: invio la foto alla GPU…');
  const form = new FormData();
  form.append('files', await canvasBlob(source), 'photo.png');
  const uploaded = await fetch(`${base}/gradio_api/upload`, { method: 'POST', body: form, headers: auth });
  if (!uploaded.ok) throw new Error(`Hugging Face ha risposto ${uploaded.status} all'upload.`);
  const [path] = await uploaded.json() as string[];
  const scale = factor > 2.5 ? 'x4' : 'x2';
  const call = await fetch(`${base}/gradio_api/call/upscale`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ data: [{ path, meta: { _type: 'gradio.FileData' } }, scale] }),
  });
  if (!call.ok) throw new Error(`Hugging Face ha risposto ${call.status}: quota gratis finita?`);
  const { event_id: eventId } = await call.json() as { event_id: string };
  onProgress?.('Hugging Face gratis: Real-ESRGAN sta ricostruendo…');
  const stream = await fetch(`${base}/gradio_api/call/upscale/${eventId}`, { headers: auth });
  const text = await stream.text();
  const done = text.split('\n').filter((l) => l.startsWith('data:')).pop();
  if (!done || text.includes('event: error')) {
    throw new Error('Hugging Face: elaborazione fallita o quota gratis finita per oggi.');
  }
  const result = JSON.parse(done.slice(5)) as { url?: string }[];
  const url = result[1]?.url ?? result[0]?.url;
  if (!url) throw new Error('Hugging Face non ha restituito nessuna immagine.');
  const image = await fetch(url);
  if (!image.ok) throw new Error(`Download risultato Hugging Face fallito (${image.status}).`);
  return blobToCanvas(await image.blob());
}

/**
 * Any OpenAI-compatible image provider: the user pastes the endpoint
 * base URL (e.g. https://api.openai.com/v1), their API key and the
 * model name. Calls POST {endpoint}/images/edits with the photo and
 * an upscale prompt; accepts b64_json or url in the response.
 */
export async function upscaleProvider(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  const base = localStorage.getItem(PROVIDER_URL_STORAGE)?.trim().replace(/\/$/, '');
  const key = localStorage.getItem(PROVIDER_KEY_STORAGE)?.trim();
  const model = localStorage.getItem(PROVIDER_MODEL_STORAGE)?.trim();
  if (!base || !key || !model) {
    throw new Error('Inserisci endpoint, API key e modello del produttore nella sezione 4 · Motore AI.');
  }
  onProgress?.('Produttore API: invio la foto e ricostruisco i dettagli…');
  const form = new FormData();
  form.append('image', await canvasBlob(source), 'photo.png');
  form.append('model', model);
  form.append('prompt', UPSCALE_PROMPT(Math.round(factor)));
  const path = localStorage.getItem(PROVIDER_PATH_STORAGE)?.trim() || '/images/edits';
  const response = await fetch(`${base}${path.startsWith('/') ? path : `/${path}`}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Il produttore ha risposto ${response.status}. ${detail.slice(0, 200)}`);
  }
  const json = await response.json() as { data?: { b64_json?: string; url?: string }[] };
  const item = json.data?.[0];
  if (item?.b64_json) return base64ToCanvas(item.b64_json);
  if (item?.url) {
    const image = await fetch(item.url);
    if (image.ok) return blobToCanvas(await image.blob());
  }
  throw new Error('Il produttore non ha restituito nessuna immagine.');
}

/**
 * Any MCP server over HTTP (Streamable HTTP / JSON-RPC): the user
 * pastes the server URL, an optional bearer key and the tool name.
 * Calls tools/call with { image_base64, scale, prompt } and accepts
 * an image content block, a data URL, raw base64 or an image URL in
 * the reply. Works with a self-hosted MCP bridge wrapping Codex,
 * Claude or Gemini; those web chats expose no MCP endpoint directly.
 */
export async function upscaleMcp(
  source: HTMLCanvasElement,
  factor: number,
  onProgress?: (message: string) => void,
): Promise<HTMLCanvasElement> {
  const url = localStorage.getItem(MCP_URL_STORAGE)?.trim();
  const key = localStorage.getItem(MCP_KEY_STORAGE)?.trim();
  const tool = localStorage.getItem(MCP_TOOL_STORAGE)?.trim() || 'enhance_image';
  if (!url) throw new Error('Inserisci prima l\'URL del server MCP nella sezione 4 · Motore AI.');
  onProgress?.('MCP: chiamo il tool di miglioramento immagine…');
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: {
        name: tool,
        arguments: {
          image_base64: await canvasToBase64(source),
          scale: Math.round(factor),
          prompt: UPSCALE_PROMPT(Math.round(factor)),
        },
      },
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Il server MCP ha risposto ${response.status}. ${detail.slice(0, 200)}`);
  }
  const raw = await response.text();
  const payload = raw.includes('data:')
    ? raw.split('\n').filter((l) => l.startsWith('data:')).pop()!.slice(5)
    : raw;
  const json = JSON.parse(payload) as {
    error?: { message?: string };
    result?: { content?: { type: string; data?: string; mimeType?: string; text?: string }[] };
  };
  if (json.error) throw new Error(`MCP: ${json.error.message ?? 'errore del tool'}`);
  for (const block of json.result?.content ?? []) {
    if (block.type === 'image' && block.data) return base64ToCanvas(block.data, block.mimeType);
    const text = block.text?.trim() ?? '';
    if (/^https?:\/\//.test(text)) {
      const image = await fetch(text);
      if (image.ok) return blobToCanvas(await image.blob());
    }
    if (text.startsWith('data:image') || /^[A-Za-z0-9+/=\s]{1000,}$/.test(text)) {
      return base64ToCanvas(text);
    }
  }
  throw new Error('Il tool MCP non ha restituito nessuna immagine.');
}
