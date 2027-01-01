import { el, imageFiles, on, setStatus, wireDropzone } from '../dom';
import { formatBytes, outputName, savingPercent } from '../format';
import { loadSource } from '../image/load';
import { processImage } from '../image/process';
import { imagesToPdf } from '../pdf/imagesToPdf';
import { downloadBlob, downloadZip, isDesktop, saveToFolder } from '../export';
import type { ProcessedImage, Settings } from '../types';

interface BatchItem { file: File; thumb: string; result?: ProcessedImage; error?: string }

export class Batch {
  private items: BatchItem[] = [];
  private running = false;

  constructor(private getSettings: () => Settings) {
    wireDropzone(el('batch-drop'), el<HTMLInputElement>('batch-input'), (files) => this.add(files));
    on(el('batch-run'), 'click', () => void this.run());
    on(el('batch-zip'), 'click', () => void this.exportZip());
    on(el('batch-pdf'), 'click', () => void this.exportPdf());
    on(el('batch-folder'), 'click', () => void this.exportFolder());
    el('batch-folder').hidden = !isDesktop();
  }

  add(files: File[]): void {
    const images = imageFiles(files);
    if (!images.length) { setStatus('Nessuna foto trovata in quei file.', true); return; }
    for (const file of images) this.items.push({ file, thumb: URL.createObjectURL(file) });
    this.render();
  }

  private done(): BatchItem[] {
    return this.items.filter((i) => i.result);
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const settings = this.getSettings();
    const wrap = el('batch-progress-wrap');
    const bar = el('batch-progress');
    wrap.hidden = false;
    el<HTMLButtonElement>('batch-run').disabled = true;
    let savedBefore = 0, savedAfter = 0;

    for (const [index, item] of this.items.entries()) {
      el('batch-status').textContent = `${index + 1}/${this.items.length} · ${item.file.name}`;
      let source: Awaited<ReturnType<typeof loadSource>> | null = null;
      try {
        source = await loadSource(item.file);
        if (item.result) URL.revokeObjectURL(item.result.url);
        item.result = await processImage(source, settings);
        item.error = undefined;
        savedBefore += item.file.size;
        savedAfter += item.result.blob.size;
      } catch (error) {
        item.error = error instanceof Error ? error.message : String(error);
      } finally {
        if (source) { URL.revokeObjectURL(source.url); source.bitmap.close(); }
      }
      bar.style.width = `${((index + 1) / this.items.length) * 100}%`;
      this.render();
    }

    this.running = false;
    wrap.hidden = true;
    el('batch-status').textContent =
      `${formatBytes(savedBefore)} → ${formatBytes(savedAfter)} (${savingPercent(savedBefore, savedAfter)}% risparmiato)`;
    this.render();
  }

  private outputs(): { name: string; blob: Blob }[] {
    // Extension from each actual result, not the current setting.
    return this.done().map((i) => ({
      name: outputName(i.file.name, i.result!.blob.type || this.getSettings().format),
      blob: i.result!.blob,
    }));
  }

  private async exportZip(): Promise<void> {
    try {
      await downloadZip(this.outputs(), 'pixcale-batch.zip');
      setStatus('ZIP scaricato.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  }

  private async exportPdf(): Promise<void> {
    const files = this.done().map((i) => new File([i.result!.blob], i.file.name, { type: i.result!.blob.type }));
    try {
      const pdf = await imagesToPdf(files, { pageSize: 'a4', orientation: 'auto', marginMm: 10 });
      downloadBlob(pdf, 'pixcale-batch.pdf');
      setStatus('PDF scaricato.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  }

  private async exportFolder(): Promise<void> {
    try {
      const folder = await saveToFolder(this.outputs());
      if (folder) setStatus(`Salvato in ${folder}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  }

  private render(): void {
    const list = el('batch-list');
    list.innerHTML = '';
    this.items.forEach((item, index) => {
      const li = document.createElement('li');
      const sub = item.error
        ? item.error
        : item.result
          ? `${formatBytes(item.file.size)} → ${formatBytes(item.result.blob.size)} · ${item.result.width}×${item.result.height}px`
          : formatBytes(item.file.size);
      li.innerHTML = `<img alt="" /><div class="file-meta">
        <div class="file-name"></div><div class="file-sub mono"></div></div>
        <button class="btn btn-ghost btn-small remove" type="button">Rimuovi</button>`;
      li.querySelector('img')!.src = item.thumb;
      li.querySelector('.file-name')!.textContent = item.file.name;
      li.querySelector('.file-sub')!.textContent = sub;
      li.querySelector('.remove')!.addEventListener('click', () => {
        URL.revokeObjectURL(item.thumb);
        if (item.result) URL.revokeObjectURL(item.result.url);
        this.items.splice(index, 1);
        this.render();
      });
      list.append(li);
    });
    el<HTMLButtonElement>('batch-run').disabled = this.items.length === 0 || this.running;
    const hasResults = this.done().length > 0;
    el<HTMLButtonElement>('batch-zip').disabled = !hasResults;
    el<HTMLButtonElement>('batch-pdf').disabled = !hasResults;
    el<HTMLButtonElement>('batch-folder').disabled = !hasResults;
  }
}
