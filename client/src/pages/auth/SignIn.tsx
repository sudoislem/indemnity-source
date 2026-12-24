import { useCallback, useRef, useState } from 'react';
import type { FieldErrors } from '../../types';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Anchor, Button, PasswordInput, TextInput } from '@mantine/core';
import { IconAlertTriangle, IconArrowRight, IconLock } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { signInWithCustomToken } from '../../lib/firebase';
import { api, errorMessageKey } from '../../lib/api';
import { isEmail } from '../../lib/validators';
import { useAuth } from '../../context/AuthContext';
import CaptchaField from '../../components/CaptchaField';

function safeNext(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return null;
  }
  return value;
}

export default function SignIn() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, profile, emailVerified, loading, refreshProfile } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaError, setCaptchaError] = useState(false);
  const [banner, setBanner] = useState(() => (location.state?.disabled ? t('auth.accountDisabled') : ''));
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);

  const handleCaptcha = useCallback((token) => {
    setCaptchaToken(token);
    if (token) {
      setCaptchaError(false);
    }
  }, []);

  if (!loading && user && profile && emailVerified) {
    const target = safeNext(searchParams.get('next')) || (profile.role === 'citizen' ? '/portal' : '/staff');
    return <Navigate to={target} replace />;
  }

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (lock.current) {
      return;
    }
    const errors: FieldErrors = {};
    const email = form.email.trim().toLowerCase();
    if (!isEmail(email)) errors.email = 'email';
    if (!form.password) errors.password = 'password';
    if (!captchaToken) {
      errors.captchaToken = 'captchaToken';
      setCaptchaError(true);
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBanner(errors.captchaToken && !errors.email && !errors.password ? t('auth.captchaRequired') : t('claim.requiredFields'));
      return;
    }
    lock.current = true;
    setSubmitting(true);
    setBanner('');
    try {
      const data = await api.post('/api/auth/sign-in', {
        email,
        password: form.password,
        captchaToken
      }, { publicCall: true });
      await signInWithCustomToken(data.customToken);
      const me = await refreshProfile(true);
      const role = me?.profile?.role || 'citizen';
      const target = safeNext(searchParams.get('next')) || (role === 'citizen' ? '/portal' : '/staff');
      navigate(target, { replace: true });
    } catch (error) {
      setBanner(t(errorMessageKey(error)));
      if (error.code === 'VALIDATION_ERROR' && error.details) {
        setFieldErrors((current) => ({ ...current, ...error.details }));
      }
      setCaptchaToken('');
      setCaptchaError(false);
      setCaptchaKey((value) => value + 1);
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card" aria-labelledby="signin-title">
      <div className="auth-card-icon" aria-hidden="true"><IconLock size={22} stroke={1.5} /></div>
      <h1 id="signin-title">{t('auth.signInTitle')}</h1>
      <p className="auth-subtitle">{t('auth.signInSubtitle')}</p>
      <form onSubmit={handleSubmit} noValidate className="form-stack">
        {banner ? (
          <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
            {banner}
          </Alert>
        ) : null}
        <TextInput
          label={t('auth.email')}
          placeholder={t('auth.emailPlaceholder')}
          type="email"
          value={form.email}
          onChange={(event) => updateField('email', event.currentTarget.value)}
          error={fieldErrors.email ? t(`errors.fields.${fieldErrors.email}`) : null}
          autoComplete="email"
          required
        />
        <PasswordInput
          label={t('auth.password')}
          placeholder={t('auth.passwordPlaceholder')}
          value={form.password}
          onChange={(event) => updateField('password', event.currentTarget.value)}
          error={fieldErrors.password ? t(`errors.fields.${fieldErrors.password}`) : null}
          autoComplete="current-password"
          required
        />
        <div className="auth-inline-link">
          <Anchor component={Link} to="/forgot-password" size="sm" c="indemnity.4">
            {t('auth.forgotLink')}
          </Anchor>
        </div>
        <CaptchaField onVerify={handleCaptcha} resetKey={captchaKey} error={captchaError || Boolean(fieldErrors.captchaToken)} />
        <Button
          type="submit"
          size="md"
          color="indemnity"
          loading={submitting}
          fullWidth
          rightSection={!submitting ? <IconArrowRight size={18} aria-hidden="true" className="directional-arrow" /> : null}
        >
          {submitting ? t('auth.signingIn') : t('auth.signInButton')}
        </Button>
      </form>
      <p className="auth-switch">
        {t('auth.noAccount')} <Anchor component={Link} to="/signup" c="indemnity.4">{t('auth.createOne')}</Anchor>
      </p>
      <div className="auth-locale-note" lang={i18n.language === 'ar' ? 'ar' : undefined} />
    </section>
  );
}
