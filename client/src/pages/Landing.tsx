import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import IntroCurtain from '../components/IntroCurtain';
import { api } from '../lib/api';
import { localeFor } from '../i18n/index';
import { useAuth } from '../context/AuthContext';

gsap.registerPlugin(ScrollTrigger);

const EMBERS = Array.from({ length: 16 }, (_, index) => ({
  x: `${6 + ((index * 17) % 88)}%`,
  delay: `-${(index * 0.9) % 12}s`,
  dur: `${9 + (index % 5) * 1.8}s`,
  size: `${2 + (index % 3)}px`,
  drift: `${(index % 2 === 0 ? 1 : -1) * (18 + index * 4)}px`
}));

const QR_ROWS = [
  '111111101',
  '100000101',
  '101110101',
  '101010000',
  '101110111',
  '000001001',
  '111101101',
  '100001001',
  '101110111'
];
const QR_CELLS = QR_ROWS.join('').split('').map((cell) => cell === '1');

function RevealWords({ text }) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  return (
    <span className="reveal-group">
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <span className="reveal-word">
            <span className="reveal-word-inner">{word}</span>
          </span>
          {index < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </span>
  );
}

function readIntroFlag() {
  try {
    return window.sessionStorage.getItem('indemnity_intro_seen') === '1';
  } catch {
    return false;
  }
}

function AnimatedCounter({ value, language }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const formatter = new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 });
    const finalValue = Number(value) || 0;
    const render = (current) => {
      element.textContent = formatter.format(Math.round(current));
    };
    const state = { current: 0 };
    render(0);
    const tween = gsap.to(state, {
      current: finalValue,
      duration: 1.8,
      ease: 'power3.out',
      onUpdate: () => render(state.current),
      scrollTrigger: { trigger: element, start: 'top 88%', once: true }
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [value, language]);

  return <span ref={ref} className="stat-value tnum">0</span>;
}

export default function Landing() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const language = i18n.language || 'en';
  const rootRef = useRef(null);
  const [showIntro, setShowIntro] = useState(() => !readIntroFlag());
  const [introDone, setIntroDone] = useState(() => readIntroFlag());
  const [stats, setStats] = useState({
    totalClaims: 0,
    peopleCompensated: 0,
    ongoingClaims: 0
  });

  useEffect(() => {
    let active = true;
    api.get('/api/public/stats', { publicCall: true })
      .then((data) => {
        if (active) {
          setStats({
            totalClaims: data.totalClaims || 0,
            peopleCompensated: data.peopleCompensated || 0,
            ongoingClaims: data.ongoingClaims || 0
          });
        }
      })
      .catch(() => {
        return;
      });
    return () => {
      active = false;
    };
  }, []);

  const handleIntroReveal = useCallback(() => {
    setIntroDone(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem('indemnity_intro_seen', '1');
    } catch {
      return;
    } finally {
      setShowIntro(false);
    }
  }, []);

  useLayoutEffect(() => {
    if (!introDone) {
      return undefined;
    }
    const hero = rootRef.current?.querySelector('.hero') as HTMLElement | null;
    const handlePointer = (event: PointerEvent) => {
      if (!hero) {
        return;
      }
      const rect = hero.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      hero.style.setProperty('--mx', `${Math.max(0, Math.min(100, x)).toFixed(1)}%`);
      hero.style.setProperty('--my', `${Math.max(0, Math.min(100, y)).toFixed(1)}%`);
    };
    hero?.addEventListener('pointermove', handlePointer);

    const context = gsap.context(() => {
      gsap.fromTo(
        '.landing-progress span',
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: rootRef.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.35
          }
        }
      );

      const heroTimeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
      heroTimeline
        .fromTo('.hero-line-inner', { yPercent: 130 }, { yPercent: 0, duration: 1.35, stagger: 0.14, ease: 'expo.out', clearProps: 'transform' })
        .fromTo('.hero-actions', { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.85, ease: 'expo.out', clearProps: 'transform' }, '-=0.78')
        .fromTo('.hero-scroll', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.7 }, '-=0.45');

      gsap.to('.hero-inner', {
        yPercent: -10,
        opacity: 0.3,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.4
        }
      });

      gsap.fromTo(
        '.hero-backdrop',
        { yPercent: 0, scale: 1 },
        {
          yPercent: 16,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: '.hero',
            start: 'top top',
            end: 'bottom top',
            scrub: 0.5
          }
        }
      );

      gsap.to('.hero-halo', {
        rotate: 26,
        yPercent: 12,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8
        }
      });

      gsap.fromTo(
        '.statement-head',
        { autoAlpha: 0, y: 22 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.statement-section', start: 'top 84%' }
        }
      );

      gsap.fromTo(
        '.statement-word',
        { opacity: 0.12, yPercent: 18 },
        {
          opacity: 1,
          yPercent: 0,
          stagger: 0.07,
          ease: 'none',
          scrollTrigger: {
            trigger: '.statement-section',
            start: 'top 78%',
            end: 'bottom 64%',
            scrub: 0.5
          }
        }
      );

      gsap.utils.toArray<HTMLElement>('.reveal-group').forEach((group) => {
        const words = group.querySelectorAll('.reveal-word-inner');
        if (!words.length) {
          return;
        }
        gsap.fromTo(
          words,
          { yPercent: 120, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.9,
            stagger: 0.055,
            ease: 'power4.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: group, start: 'top 88%' }
          }
        );
      });

      const statementLine = rootRef.current?.querySelector('.statement-draw-line') as SVGPathElement | null;
      if (statementLine) {
        statementLine.style.strokeDasharray = '1';
        const drawLoop = (progress: number) => {
          const clamped = Math.min(1, Math.max(0, progress));
          statementLine.style.strokeDashoffset = String(1 - clamped);
        };
        drawLoop(0);
        ScrollTrigger.create({
          trigger: '.statement-wrap',
          start: 'top 88%',
          end: 'bottom 45%',
          invalidateOnRefresh: true,
          onRefresh: (self) => drawLoop(self.progress),
          onUpdate: (self) => drawLoop(self.progress)
        });
      }

      gsap.fromTo(
        '.stats-list',
        { y: 44 },
        {
          y: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '.stats-list',
            start: 'top 96%',
            end: 'top 62%',
            scrub: 0.9
          }
        }
      );

      const statsTimeline = gsap.timeline({
        scrollTrigger: { trigger: '.stats-list', start: 'top 86%', once: true }
      });
      statsTimeline
        .fromTo('.stats-head', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' })
        .fromTo(
          '.stat-row',
          { autoAlpha: 0, y: 38, scale: 0.97 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, stagger: 0.13, ease: 'expo.out', clearProps: 'transform' },
          '-=0.22'
        )
        .fromTo('.stats-note', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' }, '-=0.35');

      gsap.fromTo(
        '.steps-intro-inner',
        { autoAlpha: 0, y: 34 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.steps-section', start: 'top 78%' }
        }
      );

      gsap.utils.toArray<HTMLElement>('.step-row').forEach((row) => {
        gsap.fromTo(
          row,
          { autoAlpha: 0, y: 48 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.9,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: row, start: 'top 86%' }
          }
        );
        ScrollTrigger.create({
          trigger: row,
          start: 'top 62%',
          end: 'bottom 38%',
          toggleClass: { targets: row, className: 'is-active' }
        });
        const number = row.querySelector('.step-number');
        if (number) {
          gsap.fromTo(
            number,
            { y: 22 },
            {
              y: -22,
              ease: 'none',
              scrollTrigger: {
                trigger: row,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.7
              }
            }
          );
        }
      });

      gsap.fromTo(
        '.verify-panel',
        { autoAlpha: 0, y: 46 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 1,
          ease: 'expo.out',
          scrollTrigger: { trigger: '.verify-band', start: 'top 80%' }
        }
      );

      gsap.fromTo(
        '.verify-pass',
        { y: 44, rotateY: -14, rotateX: 8, transformPerspective: 1000 },
        {
          y: -34,
          rotateY: 6,
          rotateX: -2,
          ease: 'none',
          scrollTrigger: {
            trigger: '.verify-band',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8
          }
        }
      );

      gsap.utils.toArray<HTMLElement>('.verify-side').forEach((element) => {
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 28 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.9,
            ease: 'power4.out',
            scrollTrigger: { trigger: element, start: 'top 92%' }
          }
        );
      });
    }, rootRef);
    ScrollTrigger.refresh();
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) {
        ScrollTrigger.refresh();
      }
    });
    return () => {
      active = false;
      hero?.removeEventListener('pointermove', handlePointer);
      context.revert();
    };
  }, [introDone, language]);

  const primaryTarget = profile ? (profile.role === 'citizen' ? '/portal/new' : '/staff') : '/signup';
  const statementWords = t('landing.statement').trim().split(/\s+/).filter(Boolean);
  const tickerItems = [t('landing.ticker1'), t('landing.ticker2'), t('landing.ticker3')];
  const steps = [1, 2, 3, 4].map((index) => ({
    number: String(index).padStart(2, '0'),
    title: t(`landing.step${index}Title`),
    body: t(`landing.step${index}Body`)
  }));

  return (
    <div ref={rootRef} className={`landing ${introDone ? '' : 'is-intro'}`}>
      {showIntro ? <IntroCurtain onReveal={handleIntroReveal} onComplete={handleIntroComplete} /> : null}
      <div className="landing-progress" aria-hidden="true"><span /></div>
      <SiteHeader />
      <main id="main-content">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-backdrop" aria-hidden="true">
            <div className="hero-spotlight" />
            <div className="hero-halo" />
            <div className="hero-embers">
              {EMBERS.map((ember, index) => (
                <span
                  key={index}
                  style={{
                    '--x': ember.x,
                    '--delay': ember.delay,
                    '--dur': ember.dur,
                    '--size': ember.size,
                    '--drift': ember.drift
                  } as CSSProperties}
                />
              ))}
            </div>
          </div>
          <div className="container hero-inner">
            <div className="hero-copy">
              <h1 id="hero-title" className="hero-title">
                <span className="hero-line">
                  <span className="hero-line-inner hero-anim">{t('landing.heroLine1')}</span>
                </span>
                <span className="hero-line">
                  <span className="hero-line-inner hero-line-accent hero-anim">{t('landing.heroLine2')}</span>
                </span>
              </h1>
              <div className="hero-actions hero-anim">
                <Button
                  component={Link}
                  to={primaryTarget}
                  size="lg"
                  color="indemnity"
                  variant="filled"
                  rightSection={<IconArrowRight size={18} aria-hidden="true" className="directional-arrow" />}
                >
                  {t('landing.ctaPrimary')}
                </Button>
                <Button component={Link} to="/verify" size="lg" variant="default" className="btn-outline">
                  {t('landing.ctaSecondary')}
                </Button>
              </div>
            </div>
          </div>
          <div className="hero-scroll" aria-hidden="true"><span /></div>
        </section>

        <section className="ticker-section" aria-hidden="true">
          <div className="ticker-track">
            {[0, 1].map((copy) => (
              <div className="ticker-group" key={copy}>
                {tickerItems.map((item, index) => (
                  <span className="ticker-item" key={`${copy}-${index}`}>{item}</span>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="statement-section" id="statement">
          <div className="container">
            <div className="statement-head">
              <span className="section-kicker mono">{t('landing.statementKicker')}</span>
              <span className="statement-rule" aria-hidden="true" />
              <span className="statement-mark" aria-hidden="true">“</span>
            </div>
            <div className="statement-wrap">
              <svg className="statement-draw" viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <path
                  className="statement-draw-line"
                  pathLength="1"
                  d="M 990 245 C 991 200 991 150 986 110 C 980 55 946 10 890 7 C 820 3 740 8 660 5 C 570 2 470 7 380 4 C 300 2 220 4 150 8 C 85 12 18 52 11 108 C 5 160 7 230 9 292 C 11 355 52 406 118 412 C 190 419 270 412 350 415 C 450 418 560 414 660 417 C 740 419 810 416 870 411 C 938 406 986 364 989 310 C 991 290 991 268 990 245 C 988 224 982 210 966 202"
                />
              </svg>
              <p className="statement">
                {statementWords.map((word, index) => (
                  <Fragment key={`${word}-${index}`}>
                    <span className={`statement-word${index === statementWords.length - 1 ? ' is-accent' : ''}`}>{word}</span>
                    {index < statementWords.length - 1 ? ' ' : null}
                  </Fragment>
                ))}
              </p>
            </div>
          </div>
        </section>

        <section className="stats-section" aria-label={t('landing.statsNote')}>
          <div className="container">
            <div className="stats-head">
              <span className="stats-live"><span className="live-dot" aria-hidden="true" />{t('landing.statsLive')}</span>
            </div>
            <div className="stats-list">
              <div className="stat-row">
                <div className="stat-row-head">
                  <span className="stat-index mono tnum">01</span>
                  <span className="stat-label">{t('landing.statsPeople')}</span>
                </div>
                <AnimatedCounter value={stats.peopleCompensated} language={language} />
              </div>
              <div className="stat-row">
                <div className="stat-row-head">
                  <span className="stat-index mono tnum">02</span>
                  <span className="stat-label">{t('landing.statsOngoing')}</span>
                </div>
                <AnimatedCounter value={stats.ongoingClaims} language={language} />
              </div>
              <div className="stat-row">
                <div className="stat-row-head">
                  <span className="stat-index mono tnum">03</span>
                  <span className="stat-label">{t('landing.statsTotal')}</span>
                </div>
                <AnimatedCounter value={stats.totalClaims} language={language} />
              </div>
            </div>
            <p className="stats-note">{t('landing.statsNote')}</p>
          </div>
        </section>

        <section className="steps-section" id="steps">
          <div className="container steps-grid">
            <div className="steps-intro">
              <div className="steps-intro-inner">
                <span className="section-kicker mono">04</span>
                <h2><RevealWords text={t('landing.stepsTitle')} /></h2>
              </div>
            </div>
            <div className="steps-list">
              {steps.map((step) => (
                <article className="step-row" key={step.number}>
                  <span className="step-number mono tnum">{step.number}</span>
                  <div className="step-content">
                    <h3><RevealWords text={step.title} /></h3>
                    <p>{step.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="verify-band" id="verify">
          <div className="container">
            <div className="verify-panel">
              <div className="verify-inner">
                <div className="verify-copy">
                  <span className="section-kicker mono verify-kicker">{t('landing.verifyKicker')}</span>
                  <h2><RevealWords text={t('landing.verifyTitle')} /></h2>
                  <p>{t('landing.verifyText')}</p>
                </div>
                <div className="verify-side">
                  <div className="verify-pass" aria-hidden="true">
                    <div className="verify-pass-top">
                      <span>{t('landing.passLabel')}</span>
                      <span className="verify-pass-dot" />
                    </div>
                    <div className="verify-qr">
                      {QR_CELLS.map((on, index) => (
                        <span key={index} className={on ? 'is-on' : undefined} />
                      ))}
                    </div>
                    <div className="verify-pass-info">
                      <span className="verify-pass-label">{t('landing.passCodeLabel')}</span>
                      <span className="verify-pass-code mono tnum">IND-2026-7KQ4M2</span>
                    </div>
                    <span className="verify-scan" />
                  </div>
                  <Button
                    component={Link}
                    to="/verify"
                    size="lg"
                    color="indemnity"
                    rightSection={<IconArrowRight size={18} aria-hidden="true" className="directional-arrow" />}
                  >
                    {t('landing.verifyCta')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter variant="landing" />
    </div>
  );
}
