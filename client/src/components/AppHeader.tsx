import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ActionIcon, Burger, Button, Tooltip } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import MobileMenu from './MobileMenu';
import NotificationBell from './NotificationsDrawer';
import { useHideHeader } from '../hooks/useHideHeader';
import { useAuth } from '../context/AuthContext';

export default function AppHeader({ links }) {
  const { t } = useTranslation();
  const { profile, role, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [opened, setOpened] = useState(false);
  const hidden = useHideHeader(opened);
  const home = role === 'citizen' ? '/portal' : '/staff';

  useEffect(() => {
    setOpened(false);
  }, [location.pathname]);

  const handleSignOut = async () => {
    setOpened(false);
    await signOut();
    navigate('/');
  };

  return (
    <>
      <header className={`app-header ${hidden ? 'is-hidden' : 'is-visible'}`}>
        <div className="container app-header-inner">
          <div className="app-header-start">
            <Logo to={home} />
            {role === 'super_admin' || role === 'employee' ? (
              <span className="role-chip">{t(`roles.${role}`)}</span>
            ) : null}
          </div>
          <nav className="app-nav" aria-label={t('common.menu')}>
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `app-nav-link ${isActive ? 'is-active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="app-header-actions">
            <LanguageSwitcher />
            <ThemeToggle />
            <NotificationBell />
            <Tooltip label={`${profile?.displayName || ''} · ${t('common.signOut')}`} withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="lg"
                onClick={handleSignOut}
                aria-label={t('common.signOut')}
                className="desktop-signout header-icon-button"
              >
                <IconLogout size={19} stroke={1.6} aria-hidden="true" />
              </ActionIcon>
            </Tooltip>
            <Burger
              opened={opened}
              onClick={() => setOpened((value) => !value)}
              className="mobile-menu-button"
              size="sm"
              color="var(--text)"
              aria-label={opened ? t('common.closeMenu') : t('common.openMenu')}
              aria-expanded={opened}
            />
          </div>
        </div>
      </header>

      <MobileMenu opened={opened} onClose={() => setOpened(false)} home={home} links={links}>
        <div className="mobile-user-card">
          <span className="mobile-user-name">{profile?.displayName}</span>
          <span className="muted-text">{profile?.email}</span>
        </div>
        <Button
          variant="default"
          size="md"
          fullWidth
          leftSection={<IconLogout size={17} aria-hidden="true" />}
          onClick={handleSignOut}
        >
          {t('common.signOut')}
        </Button>
      </MobileMenu>
    </>
  );
}
