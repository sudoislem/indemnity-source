import { useEffect, useRef } from 'react';

const SEQUENCE_TIMEOUT_MS = 2500;

export function useAdminResetShortcut(enabled: boolean, onTrigger: () => void): void {
  const triggerRef = useRef(onTrigger);
  triggerRef.current = onTrigger;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let stage = 0;
    let timer = 0;

    const reset = () => {
      stage = 0;
      if (timer) {
        window.clearTimeout(timer);
        timer = 0;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) {
        reset();
        return;
      }
      if (event.code === 'KeyR') {
        event.preventDefault();
        event.stopPropagation();
        stage = 1;
        if (timer) {
          window.clearTimeout(timer);
        }
        timer = window.setTimeout(reset, SEQUENCE_TIMEOUT_MS);
        return;
      }
      if (event.code === 'KeyE' && stage === 1) {
        event.preventDefault();
        event.stopPropagation();
        reset();
        triggerRef.current();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!event.ctrlKey || !event.shiftKey) {
        reset();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', reset);
    return () => {
      reset();
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', reset);
    };
  }, [enabled]);
}
