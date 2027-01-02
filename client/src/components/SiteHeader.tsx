import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Burger, Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import MobileMenu from './MobileMenu';
import { useHideHeader } from '../hooks/useHideHeader';
import { useAuth } from '../context/AuthContext';

export default function SiteHeader() {
  const { t } = useTranslation();
  const { profile, role } = useAuth();
  const location = useLocation();
  const [opened, setOpened] = useState(false);
  const hidden = useHideHeader(opened);

  useEffect(() => {
    setOpened(false);
  }, [location.pathname]);

  const links = [
    { to: '/about', label: t('nav.about') },
    { to: '/faq', label: t('nav.faq') },
    { to: '/verify', label: t('nav.verify') }
  ];
  const mobileLinks = [{ to: '/', label: t('nav.home'), end: true }, ...links];
  const portalPath = profile ? (profile.role === 'citizen' ? '/portal' : '/staff') : null;
  const isStaff = role === 'employee' || role === 'super_admin';
  const portalLabel = isStaff ? t('nav.management') : t('nav.portal');

  return (
    <>
      <header className={`site-header ${hidden ? 'is-hidden' : 'is-visible'}`}>
        <div className="container site-header-inner">
          <Logo to="/" />
          <nav className="site-nav" aria-label={t('common.menu')}>
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `site-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="site-header-actions">
            <LanguageSwitcher />
            <ThemeToggle />
            {portalPath ? (
              <Button component={Link} to={portalPath} color="indemnity" variant="filled" size="sm" className="header-portal-button">
                {portalLabel}
              </Button>
            ) : (
              <div className="header-auth-actions">
                <Button component={Link} to="/signin" variant="subtle" color="gray" size="sm" className="header-signin">
                  {t('nav.signIn')}
                </Button>
                <Button component={Link} to="/signup" color="indemnity" variant="filled" size="sm" className="header-signup">
                  {t('nav.signUp')}
                </Button>
              </div>
            )}
            <Burger
              opened={opened}
              onClick={() => setOpened((value) => !value)}
              className={`mobile-menu-button ${opened ? 'is-behind-menu' : ''}`}
              size="sm"
              color="var(--text)"
              aria-label={opened ? t('common.closeMenu') : t('common.openMenu')}
              aria-expanded={opened}
            />
          </div>
        </div>
      </header>

      <MobileMenu opened={opened} onClose={() => setOpened(false)} home="/" links={mobileLinks}>
        {portalPath ? (
          <Button component={Link} to={portalPath} color="indemnity" size="md" fullWidth onClick={() => setOpened(false)}>
            {portalLabel}
          </Button>
        ) : (
          <div className="mobile-menu-auth">
            <Button component={Link} to="/signin" variant="default" size="md" fullWidth onClick={() => setOpened(false)}>
              {t('nav.signIn')}
            </Button>
            <Button component={Link} to="/signup" color="indemnity" size="md" fullWidth onClick={() => setOpened(false)}>
              {t('nav.signUp')}
            </Button>
          </div>
        )}
      </MobileMenu>
    </>
  );
}
