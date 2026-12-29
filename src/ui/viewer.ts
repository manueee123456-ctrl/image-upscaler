import { clamp } from '../format';
import { el, on } from '../dom';

/** Before/after split viewer with zoom, pan, fit and 100% modes. */
export class Viewer {
  private scale = 1;
  private tx = 0;
  private ty = 0;
  private naturalW = 0;
  private naturalH = 0;
  private split = 50;
  private fitMode = true;

  private stage = el('viewer-stage');
  private canvas = el('viewer-canvas');
  private before = el<HTMLImageElement>('img-before');
  private after = el<HTMLImageElement>('img-after');
  private handle = el('split-handle');
  private range = el<HTMLInputElement>('split-range');

  constructor() {
    on(this.range, 'input', () => this.setSplit(Number(this.range.value)));
    on(el('zoom-in'), 'click', () => this.zoomBy(1.25));
    on(el('zoom-out'), 'click', () => this.zoomBy(0.8));
    on(el('zoom-fit'), 'click', () => this.fit());
    on(el('zoom-100'), 'click', () => this.actualSize());
    on(this.stage, 'wheel', (e) => {
      e.preventDefault();
      this.zoomBy(e.deltaY < 0 ? 1.1 : 0.9);
    });
    this.bindDrag();
    new ResizeObserver(() => { if (this.fitMode) this.fit(); }).observe(this.stage);
  }

  show(beforeUrl: string, afterUrl: string, width: number, height: number): void {
    this.before.src = beforeUrl;
    this.after.src = afterUrl;
    this.naturalW = width;
    this.naturalH = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.setSplit(50);
    this.fit();
  }

  updateAfter(afterUrl: string, width: number, height: number): void {
    this.after.src = afterUrl;
    this.naturalW = width;
    this.naturalH = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    if (this.fitMode) this.fit();
    else this.applyTransform();
  }

  setSplit(percent: number): void {
    this.split = clamp(percent, 0, 100);
    this.range.value = String(this.split);
    this.after.style.clipPath = `inset(0 0 0 ${this.split}%)`;
    this.handle.style.left = `${this.split}%`;
  }

  /** Hold Space: peek at the untouched original. */
  peekOriginal(on_: boolean): void {
    this.after.style.clipPath = on_ ? 'inset(0 0 0 100%)' : `inset(0 0 0 ${this.split}%)`;
    this.handle.style.opacity = on_ ? '0' : '1';
  }

  zoomBy(factor: number): void {
    const rect = this.stage.getBoundingClientRect();
    this.zoomAt(rect.width / 2, rect.height / 2, factor);
  }

  fit(): void {
    if (!this.naturalW) return;
    const rect = this.stage.getBoundingClientRect();
    this.scale = Math.min((rect.width - 32) / this.naturalW, (rect.height - 32) / this.naturalH, 1);
    this.tx = (rect.width - this.naturalW * this.scale) / 2;
    this.ty = (rect.height - this.naturalH * this.scale) / 2;
    this.fitMode = true;
    this.applyTransform();
  }

  actualSize(): void {
    const rect = this.stage.getBoundingClientRect();
    this.scale = 1;
    this.tx = (rect.width - this.naturalW) / 2;
    this.ty = (rect.height - this.naturalH) / 2;
    this.fitMode = false;
    this.applyTransform();
  }

  private zoomAt(px: number, py: number, factor: number): void {
    const next = clamp(this.scale * factor, 0.02, 16);
    const ratio = next / this.scale;
    this.tx = px - (px - this.tx) * ratio;
    this.ty = py - (py - this.ty) * ratio;
    this.scale = next;
    this.fitMode = false;
    this.applyTransform();
  }

  private applyTransform(): void {
    this.canvas.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    el('zoom-label').textContent = this.fitMode ? 'Adatta' : `${Math.round(this.scale * 100)}%`;
  }

  private bindDrag(): void {
    let mode: 'pan' | 'split' | null = null;
    let lastX = 0, lastY = 0;
    on(this.stage, 'pointerdown', (e) => {
      const rect = this.stage.getBoundingClientRect();
      const handleX = this.tx + (this.naturalW * this.split / 100) * this.scale;
      mode = Math.abs(e.clientX - rect.left - handleX) < 16 ? 'split' : 'pan';
      lastX = e.clientX;
      lastY = e.clientY;
      this.stage.setPointerCapture(e.pointerId);
    });
    on(this.stage, 'pointermove', (e) => {
      if (!mode) return;
      if (mode === 'pan') {
        this.tx += e.clientX - lastX;
        this.ty += e.clientY - lastY;
        this.fitMode = false;
        this.applyTransform();
      } else {
        const rect = this.stage.getBoundingClientRect();
        const x = (e.clientX - rect.left - this.tx) / this.scale;
        this.setSplit((x / this.naturalW) * 100);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    });
    const end = () => { mode = null; };
    on(this.stage, 'pointerup', end);
    on(this.stage, 'pointercancel', end);
  }
}
