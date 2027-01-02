import { Link } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconArrowLeft, IconArrowRight } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';
import logoUrl from '../assets/logo.png';

export default function NotFound() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const portalTarget = profile ? (profile.role === 'citizen' ? '/portal' : '/staff') : '/signin';

  return (
    <div className="not-found-page" dir={i18n.dir()}>
      <main id="main-content" className="not-found-shell">
        <div className="not-found-top">
          <Logo to="/" />
        </div>
        <div className="not-found-art" aria-hidden="true" dir="ltr">
          <span className="not-found-digit">4</span>
          <span className="not-found-zero">
            <span className="not-found-zero-ring" />
            <img src={logoUrl} alt="" className="not-found-zero-mark" draggable={false} />
          </span>
          <span className="not-found-digit not-found-digit-outline">4</span>
        </div>
        <span className="not-found-kicker mono">{t('notFound.kicker')}</span>
        <h1>{t('notFound.title')}</h1>
        <p>{t('notFound.text')}</p>
        <div className="not-found-actions">
          <Button
            component={Link}
            to="/"
            color="indemnity"
            size="lg"
            leftSection={<IconArrowLeft size={18} aria-hidden="true" className="directional-arrow" />}
          >
            {t('notFound.home')}
          </Button>
          <Button
            component={Link}
            to={portalTarget}
            variant="default"
            size="lg"
            rightSection={<IconArrowRight size={18} aria-hidden="true" className="directional-arrow" />}
          >
            {t('notFound.portal')}
          </Button>
        </div>
      </main>
    </div>
  );
}
