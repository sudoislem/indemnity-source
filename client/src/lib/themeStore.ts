import type { ThemeMode } from '../types';

let currentTheme: ThemeMode = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const listeners = new Set<() => void>();

export function getTheme(): ThemeMode {
  return currentTheme;
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function applyTheme(theme: string): void {
  const next: ThemeMode = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try {
    window.localStorage.setItem('indemnity_theme', next);
    if (next === 'dark') {
      window.localStorage.setItem('mantine-color-scheme-value', 'dark');
    } else {
      window.localStorage.removeItem('mantine-color-scheme-value');
    }
  } catch {
    return;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', next === 'dark' ? '#000000' : '#FFFFFF');
  }
  document.dispatchEvent(new CustomEvent('indemnity-theme', { detail: next }));
}

export function setTheme(theme: string): void {
  const next: ThemeMode = theme === 'dark' ? 'dark' : 'light';
  currentTheme = next;
  applyTheme(next);
  listeners.forEach((listener) => listener());
}
