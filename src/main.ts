import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/base.css';
import './styles/layout.css';
import './styles/viewer.css';
import './styles/lists.css';

import { el, imageFiles, on, setStatus, wireDropzone } from './dom';
import { formatBytes, outputName, savingPercent } from './format';
import { initTheme } from './theme';
import { Controls } from './ui/controls';
import { Viewer } from './ui/viewer';
import { Batch } from './ui/batch';
import { PdfTools } from './ui/pdfTools';
import { loadSource } from './image/load';
import { processImage } from './image/process';
import { copyImage, downloadBlob } from './export';
import type { ProcessedImage, SourceImage } from './types';

initTheme();

let source: SourceImage | null = null;
let result: ProcessedImage | null = null;
let runId = 0;
let debounce = 0;

const viewer = new Viewer();
const controls = new Controls(() => scheduleProcess());
new Batch(() => controls.settings);
new PdfTools();

// Tabs
document.querySelectorAll<HTMLButtonElement>('.tab').forEach((tab) => {
  on(tab, 'click', () => {
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('is-active', t === tab);
      t.setAttribute('aria-selected', String(t === tab));
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `panel-${tab.dataset.tab}`);
    });
  });
});

// Single image intake: drop, browse, replace, paste
const fileInput = el<HTMLInputElement>('file-input');
wireDropzone(el('dropzone'), fileInput, (files) => void acceptSingle(files));
on(el('browse-btn'), 'click', () => fileInput.click());
on(el('replace-btn'), 'click', () => fileInput.click());
on(document, 'paste', (e) => {
  const files = imageFiles([...(e.clipboardData?.files ?? [])]);
  if (files.length) void acceptSingle(files);
});
on(document, 'dragover', (e) => e.preventDefault());
on(document, 'drop', (e) => e.preventDefault());

async function acceptSingle(files: File[]): Promise<void> {
  const [file] = imageFiles(files);
  if (!file) { setStatus('Quel file non è una foto supportata.', true); return; }
  try {
    // Load first: a broken replacement must not destroy the current photo.
    const next = await loadSource(file);
    if (source) { URL.revokeObjectURL(source.url); source.bitmap.close(); }
    source = next;
    controls.setAspect(source.bitmap.width, source.bitmap.height);
    el('dropzone').hidden = true;
    el('viewer').hidden = false;
    viewer.show(source.url, source.url, source.bitmap.width, source.bitmap.height);
    await processNow();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
}

function scheduleProcess(): void {
  if (!source) return;
  window.clearTimeout(debounce);
  debounce = window.setTimeout(() => void processNow(), 220);
}

async function processNow(): Promise<void> {
  if (!source) return;
  const id = ++runId;
  try {
    const next = await processImage(source, controls.settings, (msg) => {
      if (id === runId) setStatus(msg);
    });
    if (id !== runId) { URL.revokeObjectURL(next.url); return; } // superseded
    if (result) URL.revokeObjectURL(result.url);
    result = next;
    viewer.updateAfter(next.url, next.width, next.height);
    updateStats();
    setStatus('');
  } catch (error) {
    if (id === runId) setStatus(error instanceof Error ? error.message : String(error), true);
  }
}

function updateStats(): void {
  if (!source || !result) return;
  el('stat-before').textContent =
    `${source.bitmap.width}×${source.bitmap.height} · ${formatBytes(source.file.size)}`;
  el('stat-after').textContent =
    `${result.width}×${result.height} · ${formatBytes(result.blob.size)}`;
  const saved = savingPercent(source.file.size, result.blob.size);
  const badge = el('stat-saved');
  badge.hidden = false;
  badge.textContent = saved >= 0 ? `−${saved}%` : `+${-saved}%`;
  badge.classList.toggle('is-worse', saved < 0);
  el<HTMLButtonElement>('download-btn').disabled = false;
}

on(el('download-btn'), 'click', () => {
  if (!source || !result) return;
  // Extension from the actual result, not the (maybe just-changed) setting.
  downloadBlob(result.blob, outputName(source.file.name, result.blob.type || controls.settings.format));
  setStatus('Foto scaricata.');
});

on(el('copy-btn'), 'click', () => {
  if (!result) return;
  copyImage(result.blob)
    .then(() => setStatus('Copiata negli appunti.'))
    .catch((error: Error) => setStatus(error.message, true));
});

// Keyboard: Ctrl+V paste (native), +/- zoom, Space peeks at original
on(document, 'keydown', (e) => {
  const target = e.target as HTMLElement;
  if (target.matches('input, select, textarea')) return;
  if (e.key === '+' || e.key === '=') viewer.zoomBy(1.25);
  else if (e.key === '-') viewer.zoomBy(0.8);
  else if (e.key === ' ' && source) { e.preventDefault(); viewer.peekOriginal(true); }
});
on(document, 'keyup', (e) => {
  if (e.key === ' ') viewer.peekOriginal(false);
});
