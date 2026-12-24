type RevealListener = () => void;

let transitionPending = false;
const listeners = new Set<RevealListener>();

export function beginPageTransition(): void {
  transitionPending = true;
}

export function isPageTransitionPending(): boolean {
  return transitionPending;
}

export function onPageReveal(listener: RevealListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function revealPage(): void {
  transitionPending = false;
  const pending = [...listeners];
  listeners.clear();
  pending.forEach((listener) => listener());
}
