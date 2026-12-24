import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import CountUp from './CountUp';
import { formatNumber } from '../lib/format';

gsap.registerPlugin(ScrollTrigger);

const CARDS = [
  { key: '2026', value: 141000, suffix: '+', featured: true },
  { key: '2025', value: 5289, suffix: '', featured: false },
  { key: '2024', value: 3484, suffix: '', featured: false },
  { key: '2023', value: 40591, suffix: '', featured: false }
];

const BARS = [
  { key: '2023', value: 40591, suffix: '', pct: 28.8 },
  { key: '2024', value: 3484, suffix: '', pct: 2.5 },
  { key: '2025', value: 5289, suffix: '', pct: 3.8 },
  { key: '2026', value: 141000, suffix: '+', pct: 100 }
];

export default function FireFacts() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const sectionRef = useRef<HTMLElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const chart = chartRef.current;
    if (!section || !chart) {
      return undefined;
    }
    const context = gsap.context(() => {
      const fills = chart.querySelectorAll<HTMLElement>('.fire-fact-bar-fill');
      if (!fills.length) {
        return;
      }
      gsap.fromTo(
        fills,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.25,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: chart,
            start: 'top 84%',
            once: true
          }
        }
      );
    }, section);
    ScrollTrigger.refresh();
    return () => context.revert();
  }, [language]);

  return (
    <section id="forest-fires" className="fire-facts" ref={sectionRef} aria-labelledby="fire-facts-title">
      <div className="fire-facts-bg" aria-hidden="true" />
      <div className="container">
        <div className="fire-facts-head">
          <span className="section-kicker mono">02</span>
          <h2 id="fire-facts-title">{t('about.fireTitle')}</h2>
          <p>{t('about.fireIntro')}</p>
        </div>

        <div className="fire-facts-grid">
          {CARDS.map((card) => (
            <article className={`fire-fact-card${card.featured ? ' is-featured' : ''}`} key={card.key}>
              <div className="fire-fact-meta">
                <span className="fire-fact-year mono tnum">{card.key}</span>
                <span className="fire-fact-dot" aria-hidden="true" />
              </div>
              <div className="fire-fact-number">
                <CountUp
                  value={card.value}
                  suffix={card.suffix}
                  language={language}
                  className="fire-fact-value tnum"
                />
                <span className="fire-fact-unit">{t('about.fireUnit')}</span>
              </div>
              <p className="fire-fact-label">{t(`about.fire${card.key}Label`)}</p>
              <p className="fire-fact-source">{t(`about.fire${card.key}Source`)}</p>
            </article>
          ))}
        </div>

        <div className="fire-fact-chart" ref={chartRef}>
          <div className="fire-fact-chart-head">
            <h3>{t('about.fireChartTitle')}</h3>
            <span className="mono tnum">{t('about.fireChartUnit')}</span>
          </div>
          <div className="fire-fact-bars" role="list" aria-label={t('about.fireChartTitle')}>
            {BARS.map((bar) => {
              const printedValue = `${formatNumber(bar.value, language)}${bar.suffix}`;
              const readableValue = t('about.fireBarValue', { value: printedValue });
              return (
                <div className="fire-fact-bar-row" role="listitem" key={bar.key} aria-label={`${bar.key}: ${readableValue}`}>
                  <span className="fire-fact-bar-year mono tnum">{bar.key}</span>
                  <div className="fire-fact-bar-track" aria-hidden="true">
                    <div
                      className={`fire-fact-bar-fill${bar.key === '2026' ? ' is-featured' : ''}`}
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="fire-fact-bar-value mono tnum">{printedValue}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="fire-facts-note">{t('about.fireNote')}</p>
      </div>
    </section>
  );
}
