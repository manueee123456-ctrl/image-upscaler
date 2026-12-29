import { el, on, setStatus } from '../dom';
import type { Settings } from '../types';
import { BUILT_IN_PRESETS, DEFAULT_SETTINGS, loadUserPresets, saveUserPreset } from '../presets';

/** Owns the sidebar: reads/writes Settings, notifies on every change. */
export class Controls {
  settings: Settings = { ...DEFAULT_SETTINGS };
  private aspect = 0;

  constructor(private onChange: () => void) {
    this.bindScale();
    this.bindInputs();
    this.bindPresets();
    this.sync();
  }

  setAspect(width: number, height: number): void {
    this.aspect = width / height;
    if (!this.settings.customWidth) {
      this.settings.customWidth = width * 2;
      this.settings.customHeight = height * 2;
      this.sync();
    }
  }

  private changed(): void {
    this.syncLabels();
    this.onChange();
  }

  private bindScale(): void {
    const group = el('scale-group');
    group.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      on(btn, 'click', () => {
        const value = btn.dataset.scale!;
        this.settings.scale = value === 'custom' ? 'custom' : (Number(value) as 1 | 2 | 3 | 4);
        this.sync();
        this.changed();
      });
    });
    on(el('lock-aspect'), 'click', () => {
      this.settings.lockAspect = !this.settings.lockAspect;
      this.sync();
    });
    on(el<HTMLInputElement>('custom-w'), 'input', (e) => {
      this.settings.customWidth = Number((e.target as HTMLInputElement).value) || 0;
      if (this.settings.lockAspect && this.aspect) {
        this.settings.customHeight = Math.round(this.settings.customWidth / this.aspect);
      }
      this.syncCustom();
      this.changed();
    });
    on(el<HTMLInputElement>('custom-h'), 'input', (e) => {
      this.settings.customHeight = Number((e.target as HTMLInputElement).value) || 0;
      if (this.settings.lockAspect && this.aspect) {
        this.settings.customWidth = Math.round(this.settings.customHeight * this.aspect);
      }
      this.syncCustom();
      this.changed();
    });
  }

  private bindInputs(): void {
    const select = <K extends keyof Settings>(id: string, key: K) =>
      on(el<HTMLSelectElement>(id), 'change', (e) => {
        this.settings[key] = (e.target as HTMLSelectElement).value as Settings[K];
        el('ai-hint').hidden = this.settings.algorithm !== 'ai';
        this.changed();
      });
    select('algorithm', 'algorithm');
    select('resize-preset', 'resizePreset');
    select('format', 'format');

    const range = (id: string, key: 'denoise' | 'sharpen' | 'quality') =>
      on(el<HTMLInputElement>(id), 'input', (e) => {
        this.settings[key] = Number((e.target as HTMLInputElement).value);
        this.changed();
      });
    range('denoise', 'denoise');
    range('sharpen', 'sharpen');
    range('quality', 'quality');

    on(el<HTMLInputElement>('target-kb'), 'input', (e) => {
      this.settings.targetKb = Number((e.target as HTMLInputElement).value) || 0;
      this.changed();
    });
    on(el<HTMLInputElement>('strip-exif'), 'change', (e) => {
      this.settings.stripExif = (e.target as HTMLInputElement).checked;
      this.changed();
    });
  }

  private bindPresets(): void {
    const selectEl = el<HTMLSelectElement>('preset-select');
    const rebuild = () => {
      selectEl.innerHTML = '<option value="">Custom settings</option>';
      for (const name of Object.keys(BUILT_IN_PRESETS)) selectEl.add(new Option(name, `builtin:${name}`));
      for (const name of Object.keys(loadUserPresets())) selectEl.add(new Option(`${name} (saved)`, `user:${name}`));
    };
    rebuild();
    on(selectEl, 'change', () => {
      const [kind, name] = selectEl.value.split(/:(.*)/s).filter(Boolean);
      if (!name) return;
      const preset = kind === 'builtin' ? BUILT_IN_PRESETS[name] : loadUserPresets()[name];
      if (preset) {
        this.settings = { ...this.settings, ...preset };
        this.sync();
        this.changed();
      }
    });
    on(el('preset-save'), 'click', () => {
      const name = prompt('Preset name:')?.trim();
      if (!name) return;
      saveUserPreset(name, this.settings);
      rebuild();
      selectEl.value = `user:${name}`;
      setStatus(`Preset "${name}" saved on this device.`);
    });
  }

  private syncCustom(): void {
    el<HTMLInputElement>('custom-w').value = String(this.settings.customWidth || '');
    el<HTMLInputElement>('custom-h').value = String(this.settings.customHeight || '');
  }

  private syncLabels(): void {
    el('denoise-val').textContent = String(this.settings.denoise);
    el('sharpen-val').textContent = String(this.settings.sharpen);
    el('quality-val').textContent = String(this.settings.quality);
  }

  sync(): void {
    const s = this.settings;
    el('scale-group').querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.scale === String(s.scale));
    });
    el('custom-size').hidden = s.scale !== 'custom';
    el('lock-aspect').classList.toggle('is-active', s.lockAspect);
    el<HTMLSelectElement>('algorithm').value = s.algorithm;
    el<HTMLSelectElement>('resize-preset').value = s.resizePreset;
    el<HTMLSelectElement>('format').value = s.format;
    el<HTMLInputElement>('denoise').value = String(s.denoise);
    el<HTMLInputElement>('sharpen').value = String(s.sharpen);
    el<HTMLInputElement>('quality').value = String(s.quality);
    el<HTMLInputElement>('target-kb').value = String(s.targetKb);
    el<HTMLInputElement>('strip-exif').checked = s.stripExif;
    el('ai-hint').hidden = s.algorithm !== 'ai';
    this.syncCustom();
    this.syncLabels();
  }
}
