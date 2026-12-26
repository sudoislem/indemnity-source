import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';

export default function SiteFooter({ variant = 'page' }) {
  const { t } = useTranslation();
  const { role } = useAuth();
  const homePath = role === 'citizen' ? '/portal' : role ? '/staff' : '/';

  const platform = [
    { to: '/about', label: t('nav.about') },
    { to: '/faq', label: t('nav.faq') },
    { to: '/verify', label: t('nav.verify') }
  ];

  let portal = [];
  if (role === 'citizen') {
    portal = [
      { to: '/portal/claims', label: t('nav.portal') },
      { to: '/portal/new', label: t('nav.newClaim') },
      { to: '/portal/settings', label: t('nav.settings') }
    ];
  } else if (role === 'employee' || role === 'super_admin') {
    portal = [
      { to: '/staff/claims', label: t('nav.claims') },
      { to: '/staff/map', label: t('nav.map') },
      { to: '/staff/dashboard', label: t('nav.dashboard') },
      { to: '/staff/citizens', label: t('nav.citizens') }
    ];
    if (role === 'super_admin') {
      portal.push(
        { to: '/staff/employees', label: t('nav.employees') },
        { to: '/staff/audit', label: t('nav.audit') }
      );
    }
    portal.push({ to: '/staff/settings', label: t('nav.settings') });
  } else {
    portal = [
      { to: '/signin', label: t('nav.signIn') },
      { to: '/signup', label: t('nav.signUp') }
    ];
  }

  const portalTitle = role === 'employee' || role === 'super_admin'
    ? t('nav.staff')
    : t('landing.footerPortal');

  const legal = [
    { to: '/about#terms', label: t('landing.footerTerms') },
    { to: '/faq', label: t('landing.footerPrivacy') },
    { to: '/faq#contact', label: t('about.ctaButton') }
  ];

  return (
    <footer className={`site-footer site-footer-${variant}`}>
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo to={homePath} />
            <p>{t('landing.footerTagline')}</p>
          </div>
          <div className="footer-columns">
            <div className="footer-column">
              <h3>{t('landing.footerPlatform')}</h3>
              {platform.map((link) => (
                <Link key={link.to} to={link.to}>{link.label}</Link>
              ))}
            </div>
            <div className="footer-column">
              <h3>{portalTitle}</h3>
              {portal.map((link) => (
                <Link key={link.to} to={link.to}>{link.label}</Link>
              ))}
            </div>
            <div className="footer-column">
              <h3>{t('landing.footerLegal')}</h3>
              {legal.map((link) => (
                <Link key={link.to} to={link.to}>{link.label}</Link>
              ))}
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Indemnity</span>
          <span>{t('landing.footerRights')}</span>
          <span>Made by Islem Amrani</span>
        </div>
      </div>
    </footer>
  );
}
