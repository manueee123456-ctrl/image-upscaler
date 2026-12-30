import { el, on, setStatus } from '../dom';
import type { Settings } from '../types';
import { BUILT_IN_PRESETS, DEFAULT_SETTINGS, loadUserPresets, saveUserPreset } from '../presets';
import {
  GEMINI_KEY_STORAGE, GEMINI_MODEL_STORAGE, HF_TOKEN_STORAGE, HF_URL_STORAGE,
  MCP_KEY_STORAGE, MCP_TOOL_STORAGE, MCP_URL_STORAGE, PROVIDER_KEY_STORAGE,
  PROVIDER_MODEL_STORAGE, PROVIDER_PATH_STORAGE, PROVIDER_URL_STORAGE,
  REMOTE_TOKEN_STORAGE, REMOTE_URL_STORAGE,
} from '../image/remoteAi';

/** Owns the sidebar: reads/writes Settings, notifies on every change. */
export class Controls {
  settings: Settings = { ...DEFAULT_SETTINGS };
  private aspect = 0;

  constructor(private onChange: () => void) {
    this.bindScale();
    this.bindInputs();
    this.bindPresets();
    this.bindQuickActions();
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
    select('ai-engine', 'aiEngine');
    select('ai-model', 'aiModel');
    const stored = (id: string, storageKey: string) => {
      const input = el<HTMLInputElement>(id);
      input.value = localStorage.getItem(storageKey) ?? '';
      on(input, 'input', () => localStorage.setItem(storageKey, input.value.trim()));
    };
    const storedFields: [string, string][] = [
      ['gemini-key', GEMINI_KEY_STORAGE], ['gemini-model', GEMINI_MODEL_STORAGE],
      ['remote-url', REMOTE_URL_STORAGE], ['remote-token', REMOTE_TOKEN_STORAGE],
      ['provider-url', PROVIDER_URL_STORAGE], ['provider-key', PROVIDER_KEY_STORAGE],
      ['provider-model', PROVIDER_MODEL_STORAGE], ['provider-path', PROVIDER_PATH_STORAGE],
      ['mcp-url', MCP_URL_STORAGE], ['mcp-key', MCP_KEY_STORAGE], ['mcp-tool', MCP_TOOL_STORAGE],
      ['hf-url', HF_URL_STORAGE], ['hf-token', HF_TOKEN_STORAGE],
    ];
    for (const [id, key] of storedFields) stored(id, key);
    select('resize-preset', 'resizePreset');
    select('format', 'format');

    const range = (id: string, key: 'enhance' | 'denoise' | 'sharpen' | 'quality') =>
      on(el<HTMLInputElement>(id), 'input', (e) => {
        this.settings[key] = Number((e.target as HTMLInputElement).value);
        this.changed();
      });
    range('enhance', 'enhance');
    range('denoise', 'denoise');
    range('sharpen', 'sharpen');
    range('quality', 'quality');

    on(el<HTMLInputElement>('target-kb'), 'input', (e) => {
      this.settings.targetKb = Number((e.target as HTMLInputElement).value) || 0;
      this.changed();
    });
    on(el<HTMLInputElement>('face-enhance'), 'change', (e) => {
      this.settings.faceEnhance = (e.target as HTMLInputElement).checked;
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
      selectEl.innerHTML = '<option value="">Impostazioni libere</option>';
      for (const name of Object.keys(BUILT_IN_PRESETS)) selectEl.add(new Option(name, `builtin:${name}`));
      for (const name of Object.keys(loadUserPresets())) selectEl.add(new Option(`${name} (salvato)`, `user:${name}`));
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
      const name = prompt('Nome del preset:')?.trim();
      if (!name) return;
      saveUserPreset(name, this.settings);
      rebuild();
      selectEl.value = `user:${name}`;
      setStatus(`Preset "${name}" salvato su questo dispositivo.`);
    });
  }

  /** One-tap recipes for people who do not want to touch sliders. */
  private bindQuickActions(): void {
    const apply = (id: string, patch: Partial<Settings>) =>
      on(el(id), 'click', () => {
        this.settings = { ...this.settings, ...patch };
        this.sync();
        this.changed();
      });
    apply('action-perfect', {
      scale: 2, algorithm: 'ai', enhance: 35, denoise: 0,
      sharpen: 10, format: 'image/webp', quality: 90, targetKb: 0, resizePreset: 'none',
    });
    apply('action-big', {
      scale: 4, algorithm: 'ai', enhance: 35, denoise: 0,
      sharpen: 10, format: 'image/png', quality: 100, targetKb: 0, resizePreset: 'none',
    });
    apply('action-light', {
      scale: 1, algorithm: 'lanczos', enhance: 45, denoise: 5,
      sharpen: 15, format: 'image/webp', quality: 78, targetKb: 500, resizePreset: 'web',
    });
  }

  private syncCustom(): void {
    el<HTMLInputElement>('custom-w').value = String(this.settings.customWidth || '');
    el<HTMLInputElement>('custom-h').value = String(this.settings.customHeight || '');
  }

  private syncLabels(): void {
    el('enhance-val').textContent = String(this.settings.enhance);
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
    el<HTMLSelectElement>('ai-engine').value = s.aiEngine;
    el<HTMLSelectElement>('ai-model').value = s.aiModel;
    el<HTMLInputElement>('face-enhance').checked = s.faceEnhance;
    el<HTMLSelectElement>('resize-preset').value = s.resizePreset;
    el<HTMLSelectElement>('format').value = s.format;
    el<HTMLInputElement>('enhance').value = String(s.enhance);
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
