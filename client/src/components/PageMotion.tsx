import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isPageTransitionPending, onPageReveal } from '../lib/pageReveal';

gsap.registerPlugin(ScrollTrigger);

const REVEAL_SELECTOR = [
  '.page-head',
  '.page-head > div',
  '.form-section',
  '.settings-card',
  '.table-wrap',
  '.kpi-card',
  '.chart-card',
  '.about-section > .container > *',
  '.about-band-head',
  '.verify-step',
  '.terms-list li',
  '.check-list li',
  '.faq-group',
  '.contact-grid > *',
  '.contact-panel',
  '.step-row',
  '.claim-card',
  '.timeline-item',
  '.verify-inner',
  '.verify-card',
  '.auth-card',
  '.list-toolbar',
  '.filters-panel',
  '.receipt-card',
  '.receipt-sheet',
  '.receipt-toolbar',
  '.receipt-title-row',
  '.receipt-grid > div',
  '.receipt-section',
  '.receipt-amounts',
  '.receipt-footer',
  '.empty-state',
  '.staff-map-wrap',
  '.map-legend',
  '.fire-facts-head',
  '.fire-fact-card',
  '.fire-fact-chart',
  '.fire-facts-note',
  '[data-reveal]'
].join(', ');

const TEXT_SELECTOR = [
  'h1',
  'h2',
  'h3',
  'h4',
  '.page-head p',
  '.subpage-lead',
  '.auth-subtitle',
  '.auth-switch',
  '.settings-head p',
  '.section-kicker',
  '.about-body p',
  '.about-band-head p',
  '.faq-group h2',
  '.faq-item p',
  '.contact-copy p',
  '.verify-step p',
  '.fire-facts-head p',
  '.receipt-sheet p',
  '.form-section-head p',
  '.form-section-head h2',
  '.form-row-hint',
  '.field-note',
  '.settings-card h3',
  '.settings-card p',
  '.claim-card .claim-meta',
  '.claim-card .refusal-box p',
  '.empty-state h3',
  '.empty-state p',
  '.notifications-toolbar .muted-text',
  '.staff-map-wrap + *',
  '.about-cta p',
  '.terms-list li',
  '.check-list li'
].join(', ');

function splitWords(element: Element): HTMLElement[] {
  if (element.children.length > 0 || (element as HTMLElement).dataset.splitWords === 'done') {
    return [];
  }
  const text = (element.textContent || '').trim();
  if (!text) {
    return [];
  }
  const words = text.split(/\s+/);
  const fragment = document.createDocumentFragment();
  words.forEach((word, index) => {
    if (index > 0) {
      fragment.appendChild(document.createTextNode(' '));
    }
    const outer = document.createElement('span');
    outer.className = 'reveal-word';
    const inner = document.createElement('span');
    inner.className = 'reveal-word-inner';
    inner.textContent = word;
    outer.appendChild(inner);
    fragment.appendChild(outer);
  });
  element.textContent = '';
  element.appendChild(fragment);
  (element as HTMLElement).dataset.splitWords = 'done';
  return [...element.querySelectorAll<HTMLElement>('.reveal-word-inner')];
}

interface PageMotionProps {
  children: ReactNode;
  language?: string;
}

export default function PageMotion({ children, language }: PageMotionProps) {
  const scopeRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) {
      return undefined;
    }
    const isRtl = document.documentElement.dir === 'rtl';
    const context = gsap.context(() => {}, scope);

    const setup = () => {
      scope.querySelectorAll(TEXT_SELECTOR).forEach((element) => {
        if (element.closest('.landing')) {
          return;
        }
        const words = splitWords(element);
        if (words.length === 0) {
          return;
        }
        gsap.fromTo(
          words,
          { yPercent: 120, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.95,
            stagger: 0.04,
            ease: 'power4.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: element, start: 'top 94%' }
          }
        );
      });

      scope.querySelectorAll(REVEAL_SELECTOR).forEach((element) => {
        if (element.closest('.landing') || (element as HTMLElement).dataset.revealed === 'true') {
          return;
        }
        (element as HTMLElement).dataset.revealed = 'true';
        if (element.matches('.terms-list li, .check-list li')) {
          const fromX = isRtl ? 34 : -34;
          gsap.fromTo(
            element,
            { autoAlpha: 0, x: fromX },
            {
              autoAlpha: 1,
              x: 0,
              duration: 0.9,
              ease: 'power4.out',
              scrollTrigger: { trigger: element, start: 'top 92%' }
            }
          );
          return;
        }
        if (element.matches('.kpi-card, .chart-card, .fire-fact-card, .verify-step')) {
          gsap.fromTo(
            element,
            { autoAlpha: 0, y: 44, scale: 0.97 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.9,
              ease: 'power4.out',
              scrollTrigger: { trigger: element, start: 'top 90%' }
            }
          );
          return;
        }
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 36 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.9,
            ease: 'power4.out',
            scrollTrigger: { trigger: element, start: 'top 90%' }
          }
        );
      });
    };

    let started = false;
    let observer: MutationObserver | null = null;
    const timers: number[] = [];
    const startMotion = () => {
      if (started) {
        return;
      }
      started = true;
      context.add(setup);
      ScrollTrigger.refresh();

      const selector = `${TEXT_SELECTOR}, ${REVEAL_SELECTOR}`;
      observer = new MutationObserver((mutations) => {
        let hasNewContent = false;
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType !== Node.ELEMENT_NODE) {
              continue;
            }
            const el = node as Element;
            if (el.closest('.reveal-word')) {
              continue;
            }
            if (el.matches(selector) || el.querySelector(selector)) {
              hasNewContent = true;
              break;
            }
          }
          if (hasNewContent) {
            break;
          }
        }
        if (!hasNewContent) {
          return;
        }
        context.add(setup);
        ScrollTrigger.refresh();
      });
      observer.observe(scope, { childList: true, subtree: true });

      timers.push(window.setTimeout(() => ScrollTrigger.refresh(), 320));
      timers.push(window.setTimeout(() => observer?.disconnect(), 7000));
      document.fonts?.ready.then(() => {
        if (started) {
          ScrollTrigger.refresh();
        }
      });
    };

    let unsubscribe: (() => void) | null = null;
    if (isPageTransitionPending()) {
      unsubscribe = onPageReveal(startMotion);
    } else {
      startMotion();
    }

    return () => {
      unsubscribe?.();
      timers.forEach((timer) => window.clearTimeout(timer));
      observer?.disconnect();
      context.revert();
    };
  }, [language]);

  return (
    <div ref={scopeRef} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}
