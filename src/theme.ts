import { el, on } from './dom';

const KEY = 'pixcale.theme';

/** Dark by default; only a saved choice overrides it. */
export function initTheme(): void {
  const initial = localStorage.getItem(KEY) ?? 'dark';
  apply(initial);
  on(el('theme-toggle'), 'click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(KEY, next);
    apply(next);
  });
}

function apply(theme: string): void {
  document.documentElement.dataset.theme = theme;
  el('theme-toggle').textContent = theme === 'dark' ? 'Chiaro' : 'Scuro';
}
