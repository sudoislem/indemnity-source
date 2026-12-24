import type Lenis from 'lenis';

let instance: Lenis | null = null;

export function registerLenis(lenis: Lenis | null): void {
  instance = lenis;
}

export function getLenis(): Lenis | null {
  return instance;
}

export function stopLenis(): void {
  instance?.stop();
}

export function startLenis(): void {
  instance?.start();
}

export function scrollToTop(immediate = true): void {
  if (instance) {
    instance.scrollTo(0, { immediate, force: true });
    return;
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

export function scrollToHash(hash: string): void {
  const target = document.getElementById(hash);
  if (!target) {
    return;
  }
  if (instance) {
    instance.scrollTo(target, { offset: -86, duration: 0.9 });
    return;
  }
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
