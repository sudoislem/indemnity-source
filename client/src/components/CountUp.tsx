import { useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { localeFor } from '../i18n/index';

gsap.registerPlugin(ScrollTrigger);

interface CountUpProps {
  value: number;
  suffix?: string;
  language: string;
  className?: string;
}

export default function CountUp({ value, suffix = '', language, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const finalText = useMemo(() => {
    const formatted = new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 }).format(value);
    return `${formatted}${suffix}`;
  }, [value, suffix, language]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const formatter = new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 });
    const state = { current: 0 };
    const render = () => {
      element.textContent = `${formatter.format(Math.round(state.current))}${suffix}`;
    };
    render();
    const tween = gsap.to(state, {
      current: value,
      duration: 1.9,
      ease: 'power3.out',
      onUpdate: render,
      onComplete: render,
      scrollTrigger: {
        trigger: element,
        start: 'top 90%',
        once: true
      }
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [value, suffix, language]);

  return (
    <span ref={ref} className={className}>
      {finalText}
    </span>
  );
}
