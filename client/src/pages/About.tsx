import { Link } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconArrowRight, IconCheck, IconFlask, IconShieldCheck } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import FireFacts from '../components/FireFacts';

export default function About() {
  const { t } = useTranslation();
  const missionPoints = [t('about.missionPoint1'), t('about.missionPoint2'), t('about.missionPoint3')];
  const verifySteps = [1, 2, 3].map((index) => ({
    number: `0${index}`,
    title: t(`about.verifyStep${index}Title`),
    body: t(`about.verifyStep${index}Body`)
  }));
  const terms = [t('about.termsPoint1'), t('about.termsPoint2'), t('about.termsPoint3'), t('about.termsPoint4')];

  return (
    <div className="about-page">
      <section className="subpage-hero">
        <div className="container">
          <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.about')}</span>
          <h1>{t('about.title')}</h1>
          <p className="subpage-lead">{t('about.intro')}</p>
        </div>
      </section>

      <section className="about-section">
        <div className="container about-grid">
          <div className="about-heading">
            <span className="section-kicker mono">01</span>
            <h2>{t('about.missionTitle')}</h2>
          </div>
          <div className="about-body">
            <p>{t('about.missionBody1')}</p>
            <p>{t('about.missionBody2')}</p>
            <ul className="check-list">
              {missionPoints.map((point) => (
                <li key={point}>
                  <IconCheck size={17} stroke={1.8} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <FireFacts />

      <section className="about-band" id="verification">
        <div className="container">
          <div className="about-band-head">
            <span className="section-kicker mono">03</span>
            <h2>{t('about.verificationTitle')}</h2>
            <p>{t('about.verificationIntro')}</p>
          </div>
          <div className="verify-steps">
            {verifySteps.map((step) => (
              <article className="verify-step" key={step.number}>
                <span className="verify-step-number mono tnum">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section" id="terms">
        <div className="container about-grid">
          <div className="about-heading about-heading-sticky">
            <span className="section-kicker mono">04</span>
            <h2>{t('about.termsTitle')}</h2>
          </div>
          <div className="about-body">
            <p>{t('about.termsIntro')}</p>
            <div className="terms-notice" role="note">
              <span className="terms-notice-icon" aria-hidden="true">
                <IconFlask size={20} stroke={1.6} />
              </span>
              <div>
                <strong>{t('about.termsTestingTitle')}</strong>
                <p>{t('about.termsTesting')}</p>
              </div>
            </div>
            <ol className="terms-list">
              {terms.map((term, index) => (
                <li key={term}>
                  <span className="mono tnum">{String(index + 1).padStart(2, '0')}</span>
                  <p>{term}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="about-cta">
        <div className="container about-cta-inner">
          <div>
            <IconShieldCheck size={28} stroke={1.4} aria-hidden="true" className="accent-icon" />
            <h2>{t('about.ctaTitle')}</h2>
            <p>{t('about.ctaText')}</p>
          </div>
          <Button
            component={Link}
            to="/signup"
            size="lg"
            color="indemnity"
            rightSection={<IconArrowRight size={18} aria-hidden="true" className="directional-arrow" />}
          >
            {t('about.ctaButton')}
          </Button>
        </div>
      </section>
    </div>
  );
}
