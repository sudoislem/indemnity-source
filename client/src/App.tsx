import { useEffect, useState } from 'react';
import {
  Navigate,
  Outlet,
  RouterProvider,
  createBrowserRouter,
  useLocation
} from 'react-router-dom';
import { Loader } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useAuth } from './context/AuthContext';
import { scrollToHash, scrollToTop } from './lib/scroll';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import AppHeader from './components/AppHeader';
import PageTransition from './components/PageTransition';
import PageMotion from './components/PageMotion';
import SmoothScroll from './components/SmoothScroll';
import AuthLayout from './components/AuthLayout';
import Logo from './components/Logo';
import Landing from './pages/Landing';
import About from './pages/About';
import FaqContact from './pages/FaqContact';
import Verify from './pages/Verify';
import NotFound from './pages/NotFound';
import SignIn from './pages/auth/SignIn';
import SignUp from './pages/auth/SignUp';
import ForgotPassword from './pages/auth/ForgotPassword';
import VerifyEmail from './pages/auth/VerifyEmail';
import NewClaim from './pages/portal/NewClaim';
import EditClaim from './pages/portal/EditClaim';
import MyClaims from './pages/portal/MyClaims';
import Receipt from './pages/portal/Receipt';
import StaffClaims from './pages/staff/StaffClaims';
import StaffMap from './pages/staff/StaffMap';
import StaffDashboard from './pages/staff/StaffDashboard';
import StaffAccounts from './pages/staff/StaffAccounts';
import StaffAudit from './pages/staff/StaffAudit';
import AccountSettings from './pages/AccountSettings';
import ResetEverythingDialog from './components/staff/ResetEverythingDialog';
import { useAdminResetShortcut } from './hooks/useAdminResetShortcut';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);
  useEffect(() => {
    if (hash) {
      const timer = window.setTimeout(() => {
        scrollToHash(hash);
      }, 160);
      return () => window.clearTimeout(timer);
    }
    scrollToTop();
    return undefined;
  }, [pathname, hash]);
  return null;
}

function RootLayout() {
  return (
    <>
      <SmoothScroll />
      <ScrollManager />
      <PageTransition>
        <Outlet />
      </PageTransition>
    </>
  );
}

function SkipLink() {
  const { t } = useTranslation();
  return <a className="skip-link" href="#main-content">{t('common.skipToContent')}</a>;
}

function PublicLayout() {
  const { i18n } = useTranslation();
  const location = useLocation();
  return (
    <div className="page-shell">
      <SkipLink />
      <SiteHeader />
      <main id="main-content" className="public-main">
        <PageMotion key={`${location.pathname}-${i18n.language}`} language={i18n.language}>
          <Outlet />
        </PageMotion>
      </main>
      <SiteFooter />
    </div>
  );
}

function PortalLayout() {
  const { t, i18n } = useTranslation();
  const links = [
    { to: '/portal/claims', label: t('nav.portal'), end: true },
    { to: '/portal/new', label: t('nav.newClaim'), end: true },
    { to: '/portal/settings', label: t('nav.settings'), end: true }
  ];
  return (
    <div className="app-shell">
      <SkipLink />
      <AppHeader links={links} />
      <main id="main-content" className="app-main">
        <div className="container">
          <PageMotion key={`${location.pathname}-${i18n.language}`} language={i18n.language}>
            <Outlet />
          </PageMotion>
        </div>
      </main>
      <SiteFooter variant="portal" />
    </div>
  );
}

function StaffLayout() {
  const { t, i18n } = useTranslation();
  const { role } = useAuth();
  const [resetOpen, setResetOpen] = useState(false);
  useAdminResetShortcut(role === 'super_admin', () => setResetOpen(true));
  const links = [
    { to: '/staff/claims', label: t('nav.claims'), end: true },
    { to: '/staff/map', label: t('nav.map'), end: true },
    { to: '/staff/dashboard', label: t('nav.dashboard'), end: true },
    { to: '/staff/citizens', label: t('nav.citizens'), end: true }
  ];
  if (role === 'super_admin') {
    links.push(
      { to: '/staff/employees', label: t('nav.employees'), end: true },
      { to: '/staff/audit', label: t('nav.audit'), end: true }
    );
  }
  links.push({ to: '/staff/settings', label: t('nav.settings'), end: true });
  return (
    <div className="app-shell">
      <SkipLink />
      <AppHeader links={links} />
      <main id="main-content" className="app-main">
        <div className="container">
          <PageMotion key={`${location.pathname}-${i18n.language}`} language={i18n.language}>
            <Outlet />
          </PageMotion>
        </div>
      </main>
      <SiteFooter variant="portal" />
      <ResetEverythingDialog opened={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  );
}

function ReceiptLayout() {
  const { i18n } = useTranslation();
  const location = useLocation();
  return (
    <div className="app-shell">
      <main id="main-content" className="app-main receipt-main">
        <div className="container">
          <PageMotion key={`${location.pathname}-${i18n.language}`} language={i18n.language}>
            <Receipt />
          </PageMotion>
        </div>
      </main>
      <SiteFooter variant="portal" />
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="full-loader" role="status" aria-live="polite">
      <Logo to="/" />
      <Loader color="indemnity" size="sm" />
    </div>
  );
}

function ProtectedRoute({ roles }) {
  const { user, profile, role, emailVerified, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <FullScreenLoader />;
  }
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/signin?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!profile || !role) {
    return <Navigate to="/signin" replace />;
  }
  if (!emailVerified) {
    return <Navigate to="/verify-email" replace />;
  }
  if (roles && !roles.includes(role)) {
    return <Navigate to={role === 'citizen' ? '/portal/claims' : '/staff/claims'} replace />;
  }
  return <Outlet />;
}

function SuperAdminOnly({ children }) {
  const { role, loading } = useAuth();
  if (loading) {
    return <FullScreenLoader />;
  }
  if (role !== 'super_admin') {
    return <Navigate to="/staff/claims" replace />;
  }
  return children;
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <Landing /> },
      {
        element: <AuthLayout />,
        children: [
          { path: '/signin', element: <SignIn /> },
          { path: '/signup', element: <SignUp /> },
          { path: '/forgot-password', element: <ForgotPassword /> },
          { path: '/verify-email', element: <VerifyEmail /> }
        ]
      },
      {
        element: <PublicLayout />,
        children: [
          { path: '/about', element: <About /> },
          { path: '/faq', element: <FaqContact /> },
          { path: '/verify', element: <Verify /> },
          { path: '/verify/:claimCode', element: <Verify /> }
        ]
      },
      {
        element: <ProtectedRoute roles={['citizen']} />,
        children: [
          { path: '/portal/claims/:claimId/receipt', element: <ReceiptLayout /> },
          {
            path: '/portal',
            element: <PortalLayout />,
            children: [
              { index: true, element: <Navigate to="/portal/claims" replace /> },
              { path: 'claims', element: <MyClaims /> },
              { path: 'claims/:claimId/edit', element: <EditClaim /> },
              { path: 'new', element: <NewClaim /> },
              { path: 'settings', element: <AccountSettings /> }
            ]
          }
        ]
      },
      {
        element: <ProtectedRoute roles={['employee', 'super_admin']} />,
        children: [
          {
            path: '/staff',
            element: <StaffLayout />,
            children: [
              { index: true, element: <Navigate to="/staff/claims" replace /> },
              { path: 'claims', element: <StaffClaims /> },
              { path: 'map', element: <StaffMap /> },
              { path: 'dashboard', element: <StaffDashboard /> },
              { path: 'citizens', element: <StaffAccounts mode="citizens" /> },
              { path: 'settings', element: <AccountSettings /> },
              {
                path: 'employees',
                element: <SuperAdminOnly><StaffAccounts mode="employees" /></SuperAdminOnly>
              },
              {
                path: 'audit',
                element: <SuperAdminOnly><StaffAudit /></SuperAdminOnly>
              }
            ]
          }
        ]
      },
      { path: '*', element: <NotFound /> }
    ]
  }
]);

export default function App() {
  return <RouterProvider router={router} />;
}
