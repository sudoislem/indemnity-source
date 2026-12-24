import { Link } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconArrowLeft, IconCompass } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const portalTarget = profile ? (profile.role === 'citizen' ? '/portal' : '/staff') : '/signin';

  return (
    <section className="not-found-page">
      <div className="container not-found-inner">
        <div className="not-found-code mono tnum" aria-hidden="true">404</div>
        <span className="not-found-icon" aria-hidden="true"><IconCompass size={30} stroke={1.4} /></span>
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
          <Button component={Link} to={portalTarget} variant="default" size="lg">
            {t('notFound.portal')}
          </Button>
        </div>
      </div>
    </section>
  );
}
