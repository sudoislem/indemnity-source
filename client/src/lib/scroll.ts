let scrollLocked = false;
let previousHtmlOverflow = '';
let previousBodyOverflow = '';
let previousBodyPadding = '';

export function lockPageScroll(): void {
  if (scrollLocked) {
    return;
  }
  scrollLocked = true;
  previousHtmlOverflow = document.documentElement.style.overflow;
  previousBodyOverflow = document.body.style.overflow;
  previousBodyPadding = document.body.style.paddingRight;
  const scrollbarGap = window.innerWidth - document.documentElement.clientWidth;
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  if (scrollbarGap > 0) {
    document.body.style.paddingRight = `${scrollbarGap}px`;
  }
}

export function unlockPageScroll(): void {
  if (!scrollLocked) {
    return;
  }
  scrollLocked = false;
  document.documentElement.style.overflow = previousHtmlOverflow;
  document.body.style.overflow = previousBodyOverflow;
  document.body.style.paddingRight = previousBodyPadding;
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

export function scrollToHash(hash: string): void {
  const target = document.getElementById(hash);
  if (!target) {
    return;
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = target.getBoundingClientRect().top + window.scrollY - 86;
  window.scrollTo({ top: Math.max(0, top), left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
}
