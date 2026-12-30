/** Tiny DOM helpers — no framework, one responsibility each. */

export function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

export function on<K extends keyof HTMLElementEventMap>(
  node: EventTarget,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
): void {
  node.addEventListener(type, handler as EventListener);
}

let statusTimer = 0;
export function setStatus(message: string, isError = false): void {
  const node = el('status');
  node.textContent = message;
  node.classList.toggle('is-error', isError);
  window.clearTimeout(statusTimer);
  if (message && !isError) {
    statusTimer = window.setTimeout(() => { node.textContent = ''; }, 6000);
  }
}

/** Wire a drop zone: click opens the picker, drag & drop calls back. */
export function wireDropzone(
  zone: HTMLElement,
  input: HTMLInputElement,
  accept: (files: File[]) => void,
): void {
  zone.tabIndex = 0;
  zone.setAttribute('role', 'button');
  on(zone, 'keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    e.preventDefault();
    input.click();
  });
  on(zone, 'click', (e) => {
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    input.click();
  });
  on(zone, 'dragover', (e) => { e.preventDefault(); zone.classList.add('is-dragging'); });
  on(zone, 'dragleave', () => zone.classList.remove('is-dragging'));
  on(zone, 'drop', (e) => {
    e.preventDefault();
    zone.classList.remove('is-dragging');
    accept([...(e.dataTransfer?.files ?? [])]);
  });
  on(input, 'change', () => {
    accept([...(input.files ?? [])]);
    input.value = '';
  });
}

export const imageFiles = (files: File[]): File[] =>
  files.filter((f) => f.type.startsWith('image/'));
