import { el, imageFiles, on, setStatus, wireDropzone } from '../dom';
import { formatBytes, savingPercent } from '../format';
import { imagesToPdf } from '../pdf/imagesToPdf';
import { compressPdf } from '../pdf/compressPdf';
import { downloadBlob } from '../export';
import type { PdfLevel } from '../types';

/** PDF tab: images -> PDF (reorderable) and PDF compression. */
export class PdfTools {
  private pages: { file: File; thumb: string }[] = [];
  private pdfFile: File | null = null;
  private compressed: Blob | null = null;

  constructor() {
    wireDropzone(el('pdf-drop'), el<HTMLInputElement>('pdf-input'), (files) => this.addPages(files));
    wireDropzone(el('pdfc-drop'), el<HTMLInputElement>('pdfc-input'), (files) => this.setPdf(files));
    on(el('pdf-export'), 'click', () => void this.exportPdf());
    on(el('pdfc-run'), 'click', () => void this.runCompress());
    on(el('pdfc-download'), 'click', () => {
      if (this.compressed && this.pdfFile) {
        downloadBlob(this.compressed, this.pdfFile.name.replace(/\.pdf$/i, '-compressed.pdf'));
      }
    });
  }

  private addPages(files: File[]): void {
    const images = imageFiles(files);
    if (!images.length) { setStatus('Nessuna foto trovata in quei file.', true); return; }
    for (const file of images) this.pages.push({ file, thumb: URL.createObjectURL(file) });
    this.renderPages();
  }

  private renderPages(): void {
    const list = el('pdf-list');
    list.innerHTML = '';
    this.pages.forEach((page, index) => {
      const li = document.createElement('li');
      li.draggable = true;
      li.innerHTML = `<span class="mono muted">${index + 1}</span><img alt="" />
        <div class="file-meta"><div class="file-name"></div>
        <div class="file-sub mono">${formatBytes(page.file.size)}</div></div>
        <button class="btn btn-ghost btn-small remove" type="button">Rimuovi</button>`;
      li.querySelector('img')!.src = page.thumb;
      li.querySelector('.file-name')!.textContent = page.file.name;
      li.querySelector('.remove')!.addEventListener('click', () => {
        URL.revokeObjectURL(page.thumb);
        this.pages.splice(index, 1);
        this.renderPages();
      });
      li.addEventListener('dragstart', (e) => {
        li.classList.add('is-dragging');
        e.dataTransfer?.setData('text/plain', String(index));
      });
      li.addEventListener('dragend', () => li.classList.remove('is-dragging'));
      li.addEventListener('dragover', (e) => e.preventDefault());
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer?.getData('text/plain'));
        if (Number.isNaN(from) || from === index) return;
        const [moved] = this.pages.splice(from, 1);
        this.pages.splice(index, 0, moved);
        this.renderPages();
      });
      list.append(li);
    });
    el<HTMLButtonElement>('pdf-export').disabled = this.pages.length === 0;
  }

  private async exportPdf(): Promise<void> {
    try {
      setStatus('Creo il PDF…');
      const pdf = await imagesToPdf(this.pages.map((p) => p.file), {
        pageSize: el<HTMLSelectElement>('pdf-page-size').value as 'a4' | 'fit',
        orientation: el<HTMLSelectElement>('pdf-orientation').value as 'auto' | 'portrait' | 'landscape',
        marginMm: Number(el<HTMLInputElement>('pdf-margin').value) || 0,
      });
      downloadBlob(pdf, 'pixcale-images.pdf');
      setStatus(`PDF pronto · ${formatBytes(pdf.size)}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  }

  private setPdf(files: File[]): void {
    const pdf = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf) { setStatus('Trascina un file PDF.', true); return; }
    this.pdfFile = pdf;
    this.compressed = null;
    el('pdfc-name').textContent = `${pdf.name} · ${formatBytes(pdf.size)}`;
    el<HTMLButtonElement>('pdfc-run').disabled = false;
    el<HTMLButtonElement>('pdfc-download').disabled = true;
    el('pdfc-status').textContent = '';
  }

  private async runCompress(): Promise<void> {
    if (!this.pdfFile) return;
    const level = document.querySelector<HTMLInputElement>('input[name="pdfc"]:checked')!.value as PdfLevel;
    const status = el('pdfc-status');
    el<HTMLButtonElement>('pdfc-run').disabled = true;
    try {
      this.compressed = await compressPdf(this.pdfFile, level, (msg) => { status.textContent = msg; });
      const saved = savingPercent(this.pdfFile.size, this.compressed.size);
      status.textContent =
        `${formatBytes(this.pdfFile.size)} → ${formatBytes(this.compressed.size)} (${saved}% risparmiato)`;
      el<HTMLButtonElement>('pdfc-download').disabled = false;
      if (this.compressed.size >= this.pdfFile.size) {
        setStatus('Questo PDF è già ben ottimizzato: prova un livello più forte.', true);
      }
    } catch (error) {
      status.textContent = '';
      setStatus(error instanceof Error ? error.message : String(error), true);
    } finally {
      el<HTMLButtonElement>('pdfc-run').disabled = false;
    }
  }
}
