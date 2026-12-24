import { Link, Outlet, useLocation } from 'react-router-dom';
import { IconArrowLeft } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import PageMotion from './PageMotion';
import SiteFooter from './SiteFooter';

export default function AuthLayout() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  return (
    <div className="auth-layout">
      <header className="auth-header">
        <div className="container auth-header-inner">
          <Logo to="/" />
          <div className="auth-header-actions">
            <LanguageSwitcher />
            <ThemeToggle />
            <Link to="/" className="auth-home-link">
              <IconArrowLeft size={16} aria-hidden="true" className="directional-arrow" />
              <span>{t('nav.home')}</span>
            </Link>
          </div>
        </div>
      </header>
      <main className="auth-main" id="main-content">
        <PageMotion key={`${location.pathname}-${i18n.language}`} language={i18n.language}>
          <Outlet />
        </PageMotion>
      </main>
      <SiteFooter variant="auth" />
    </div>
  );
}
