import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button } from '@mantine/core';
import { IconAlertTriangle, IconArrowRight, IconCircleCheck, IconExternalLink, IconMail, IconRefresh } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api, errorMessageKey } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const IS_EMULATOR = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

export default function VerifyEmail() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, emailVerified, loading, refreshProfile, signOut } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [devLink, setDevLink] = useState(location.state?.devVerificationLink || '');
  const [sendFailed, setSendFailed] = useState(location.state?.verificationEmailSent === false);

  useEffect(() => {
    let active = true;
    if (!user || emailVerified) {
      return undefined;
    }
    const syncVerification = async () => {
      try {
        await user.reload();
        if (!active) {
          return;
        }
        const me = await refreshProfile(true);
        if (active && me?.emailVerified && me.profile) {
          navigate(me.profile.role === 'citizen' ? '/portal' : '/staff', { replace: true });
        }
      } catch {
        return;
      }
    };
    syncVerification();
    return () => {
      active = false;
    };
  }, [user, emailVerified, refreshProfile, navigate]);

  useEffect(() => {
    let active = true;
    if (!IS_EMULATOR || !user || emailVerified || devLink) {
      return undefined;
    }
    api.get('/api/auth/verification-link')
      .then((data) => {
        if (active && data?.devLink) {
          setDevLink(data.devLink);
        }
      })
      .catch(() => {
        return;
      });
    return () => {
      active = false;
    };
  }, [user, emailVerified, devLink]);

  if (!loading && !user) {
    return <Navigate to="/signin" replace />;
  }

  if (!loading && user && emailVerified && profile) {
    return <Navigate to={profile.role === 'citizen' ? '/portal' : '/staff'} replace />;
  }

  const resend = async () => {
    if (!user) {
      return;
    }
    setSending(true);
    setError('');
    setMessage('');
    try {
      const data = await api.post('/api/auth/resend-verification', {});
      if (data?.devLink) {
        setDevLink(data.devLink);
        setMessage(t('auth.resendLocal'));
      } else {
        setMessage(t('auth.resendDone'));
      }
      setSendFailed(false);
    } catch (err) {
      setError(t(errorMessageKey(err)));
    } finally {
      setSending(false);
    }
  };

  const check = async () => {
    if (!user) {
      return;
    }
    setChecking(true);
    setError('');
    setMessage('');
    try {
      await user.reload();
      const me = await refreshProfile(true);
      if (me?.emailVerified && me.profile) {
        navigate(me.profile.role === 'citizen' ? '/portal' : '/staff', { replace: true });
      } else {
        setError(t('auth.notVerifiedYet'));
      }
    } catch (err) {
      setError(t(errorMessageKey(err)));
    } finally {
      setChecking(false);
    }
  };

  const logout = async () => {
    await signOut();
    navigate('/signin', { replace: true });
  };

  return (
    <section className="auth-card" aria-labelledby="verify-email-title">
      <div className="auth-card-icon" aria-hidden="true"><IconMail size={22} stroke={1.5} /></div>
      <h1 id="verify-email-title">{t('auth.verifyTitle')}</h1>
      <p className="auth-subtitle">{t('auth.verifySubtitle')}</p>
      <div className="verify-email-address">
        <span>{t('auth.verifySentTo')}</span>
        <strong>{user?.email || profile?.email}</strong>
      </div>
      {sendFailed && !IS_EMULATOR ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
          {t('auth.verifySendFailed')}
        </Alert>
      ) : null}
      {IS_EMULATOR && devLink ? (
        <div className="emulator-mail-box">
          <p>{t('auth.emulatorMailNote')}</p>
          <Button
            component="a"
            href={devLink}
            target="_blank"
            rel="noreferrer"
            color="indemnity"
            variant="light"
            fullWidth
            leftSection={<IconExternalLink size={17} aria-hidden="true" />}
          >
            {t('auth.openVerificationLink')}
          </Button>
        </div>
      ) : null}
      {message ? (
        <Alert color="indemnity" variant="light" icon={<IconCircleCheck size={18} aria-hidden="true" />} role="status">
          {message}
        </Alert>
      ) : null}
      {error ? (
        <Alert color="orange" variant="light" role="alert">
          {error}
        </Alert>
      ) : null}
      <div className="form-stack">
        <Button
          onClick={check}
          color="indemnity"
          size="md"
          loading={checking}
          fullWidth
          rightSection={!checking ? <IconArrowRight size={18} aria-hidden="true" className="directional-arrow" /> : null}
        >
          {t('auth.checkVerified')}
        </Button>
        <Button
          onClick={resend}
          variant="default"
          loading={sending}
          fullWidth
          leftSection={<IconRefresh size={17} aria-hidden="true" />}
        >
          {t('auth.resend')}
        </Button>
      </div>
      <p className="auth-switch">
        <button type="button" className="text-button" onClick={logout}>{t('auth.signOut')}</button>
      </p>
    </section>
  );
}
