import { useEffect } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

ScrollTrigger.config({ ignoreMobileResize: true });

export default function SmoothScroll() {
  useEffect(() => {
    const refreshId = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(refreshId);
  }, []);

  return null;
}
