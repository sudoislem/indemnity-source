import { useEffect } from 'react';
import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { registerLenis } from '../lib/lenis';

ScrollTrigger.config({ ignoreMobileResize: true });

export default function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      wheelMultiplier: 1,
      touchMultiplier: 1.45,
      smoothWheel: true,
      syncTouch: false,
      overscroll: false,
      autoResize: true,
      respectReducedMotion: false,
      prevent: (node) => Boolean(node.closest?.(
        '[data-lenis-prevent], .mantine-Combobox-dropdown, .mantine-Popover-dropdown, .mantine-Menu-dropdown, .mantine-Modal-content, .mantine-Drawer-content, .mantine-ScrollArea-viewport'
      ))
    });
    registerLenis(lenis);
    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);
    const refreshId = window.requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      window.cancelAnimationFrame(refreshId);
      lenis.off('scroll', onScroll);
      lenis.destroy();
      registerLenis(null);
    };
  }, []);

  return null;
}
