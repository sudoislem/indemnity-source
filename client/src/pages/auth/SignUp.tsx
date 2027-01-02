import { useCallback, useMemo, useRef, useState } from 'react';
import type { FieldErrors } from '../../types';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Anchor, Button, Checkbox, PasswordInput, Select, TextInput } from '@mantine/core';
import { IconAlertTriangle, IconArrowRight, IconUserPlus } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { signInWithCustomToken } from '../../lib/firebase';
import { api, errorMessageKey } from '../../lib/api';
import { normalizePhone, validateSignUp } from '../../lib/validators';
import { wilayaOptions, communeOptions } from '../../data/wilayas';
import { useAuth } from '../../context/AuthContext';
import CaptchaField from '../../components/CaptchaField';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  wilayaCode: '',
  communeCode: '',
  password: '',
  confirmPassword: '',
  acceptAdult: false,
  acceptTerms: false
};

function maxBirthDate() {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  return date.toISOString().slice(0, 10);
}

export default function SignUp() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const navigate = useNavigate();
  const { user, profile, loading, refreshProfile } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaError, setCaptchaError] = useState(false);
  const [banner, setBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const maxDate = useMemo(() => maxBirthDate(), []);
  const wilayaData = useMemo(() => wilayaOptions(language), [language]);
  const communeData = useMemo(() => communeOptions(form.wilayaCode, language), [form.wilayaCode, language]);

  const handleCaptcha = useCallback((token) => {
    setCaptchaToken(token);
    if (token) {
      setCaptchaError(false);
    }
  }, []);

  if (!loading && user && profile) {
    return <Navigate to={profile.role === 'citizen' ? '/portal' : '/staff'} replace />;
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

  const handleWilaya = (value) => {
    setForm((current) => ({ ...current, wilayaCode: value || '', communeCode: '' }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.wilayaCode;
      delete next.communeCode;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (lock.current) {
      return;
    }
    const values = { ...form, captchaToken };
    const errors = validateSignUp(values);
    setFieldErrors(errors);
    setCaptchaError(Boolean(errors.captchaToken));
    if (Object.keys(errors).length > 0) {
      setBanner(errors.captchaToken && Object.keys(errors).length === 1 ? t('auth.captchaRequired') : t('claim.requiredFields'));
      return;
    }
    lock.current = true;
    setSubmitting(true);
    setBanner('');
    try {
      const data = await api.post('/api/auth/sign-up', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: normalizePhone(form.phone),
        dateOfBirth: form.dateOfBirth,
        password: form.password,
        wilayaCode: form.wilayaCode,
        communeCode: form.communeCode,
        acceptAdult: form.acceptAdult,
        acceptTerms: form.acceptTerms,
        captchaToken
      }, { publicCall: true });
      await signInWithCustomToken(data.customToken);
      await refreshProfile(true);
      navigate('/verify-email', {
        replace: true,
        state: {
          devVerificationLink: data.devVerificationLink || '',
          verificationEmailSent: data.verificationEmailSent !== false
        }
      });
    } catch (error) {
      setBanner(t(errorMessageKey(error)));
      if (error.code === 'VALIDATION_ERROR' && error.details) {
        setFieldErrors((current) => ({ ...current, ...error.details }));
      }
      if (error.code === 'UNDERAGE') {
        setFieldErrors((current) => ({ ...current, dateOfBirth: 'dateOfBirth' }));
      }
      if (error.code === 'EMAIL_IN_USE') {
        setFieldErrors((current) => ({ ...current, email: 'email' }));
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
    <section className="auth-card auth-card-wide" aria-labelledby="signup-title">
      <div className="auth-card-icon" aria-hidden="true"><IconUserPlus size={22} stroke={1.5} /></div>
      <h1 id="signup-title">{t('auth.signUpTitle')}</h1>
      <p className="auth-subtitle">{t('auth.signUpSubtitle')}</p>
      <form onSubmit={handleSubmit} noValidate className="form-stack">
        {banner ? (
          <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
            {banner}
          </Alert>
        ) : null}
        <div className="form-grid-2">
          <TextInput
            label={t('auth.firstName')}
            placeholder={t('auth.firstNamePlaceholder')}
            value={form.firstName}
            onChange={(event) => updateField('firstName', event.currentTarget.value)}
            error={fieldErrors.firstName ? t(`errors.fields.${fieldErrors.firstName}`) : null}
            autoComplete="given-name"
            required
          />
          <TextInput
            label={t('auth.lastName')}
            placeholder={t('auth.lastNamePlaceholder')}
            value={form.lastName}
            onChange={(event) => updateField('lastName', event.currentTarget.value)}
            error={fieldErrors.lastName ? t(`errors.fields.${fieldErrors.lastName}`) : null}
            autoComplete="family-name"
            required
          />
        </div>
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
        <div className="form-grid-2">
          <TextInput
            label={t('auth.phone')}
            placeholder={t('auth.phonePlaceholder')}
            type="tel"
            value={form.phone}
            onChange={(event) => updateField('phone', event.currentTarget.value)}
            error={fieldErrors.phone ? t(`errors.fields.${fieldErrors.phone}`) : null}
            autoComplete="tel"
            required
          />
          <TextInput
            label={t('auth.dateOfBirth')}
            placeholder={t('auth.dateOfBirthPlaceholder')}
            type="date"
            value={form.dateOfBirth}
            max={maxDate}
            onChange={(event) => updateField('dateOfBirth', event.currentTarget.value)}
            error={fieldErrors.dateOfBirth ? t(`errors.fields.${fieldErrors.dateOfBirth}`) : null}
            classNames={{ input: form.dateOfBirth ? 'date-input has-value' : 'date-input' }}
            required
          />
        </div>
        <p className="form-row-hint">{t('auth.ageHint')}</p>
        <div className="form-grid-2">
          <Select
            label={t('auth.wilaya')}
            placeholder={t('auth.wilayaPlaceholder')}
            data={wilayaData}
            value={form.wilayaCode || null}
            onChange={handleWilaya}
            searchable
            error={fieldErrors.wilayaCode ? t(`errors.fields.${fieldErrors.wilayaCode}`) : null}
            nothingFoundMessage={t('common.noResults')}
            required
          />
          <Select
            label={t('auth.commune')}
            placeholder={form.wilayaCode ? t('auth.communePlaceholder') : t('auth.chooseWilayaFirst')}
            data={communeData}
            value={form.communeCode || null}
            onChange={(value) => updateField('communeCode', value || '')}
            searchable
            disabled={!form.wilayaCode}
            error={fieldErrors.communeCode ? t(`errors.fields.${fieldErrors.communeCode}`) : null}
            nothingFoundMessage={t('common.noResults')}
            required
          />
        </div>
        <div className="form-grid-2">
          <PasswordInput
            label={t('auth.password')}
            placeholder={t('auth.passwordPlaceholder')}
            value={form.password}
            onChange={(event) => updateField('password', event.currentTarget.value)}
            error={fieldErrors.password ? t(`errors.fields.${fieldErrors.password}`) : null}
            autoComplete="new-password"
            required
          />
          <PasswordInput
            label={t('auth.confirmPassword')}
            placeholder={t('auth.confirmPasswordPlaceholder')}
            value={form.confirmPassword}
            onChange={(event) => updateField('confirmPassword', event.currentTarget.value)}
            error={fieldErrors.confirmPassword ? t(`errors.fields.${fieldErrors.confirmPassword}`) : null}
            autoComplete="new-password"
            required
          />
        </div>
        <p className="form-row-hint">{t('auth.passwordHint')}</p>
        <div className="signup-consents">
          <Checkbox
            checked={form.acceptAdult}
            onChange={(event) => updateField('acceptAdult', event.currentTarget.checked)}
            label={t('auth.adultConfirm')}
            error={fieldErrors.acceptAdult ? t(`errors.fields.${fieldErrors.acceptAdult}`) : null}
          />
          <Checkbox
            checked={form.acceptTerms}
            onChange={(event) => updateField('acceptTerms', event.currentTarget.checked)}
            label={(
              <span>
                {t('auth.termsPrefix')}
                <Anchor
                  component={Link}
                  to="/about#terms"
                  target="_blank"
                  rel="noreferrer"
                  c="indemnity.4"
                  onClick={(event) => event.stopPropagation()}
                >
                  {t('auth.termsLink')}
                </Anchor>
              </span>
            )}
            error={fieldErrors.acceptTerms ? t(`errors.fields.${fieldErrors.acceptTerms}`) : null}
          />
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
          {submitting ? t('auth.signingUp') : t('auth.signUpButton')}
        </Button>
      </form>
      <p className="auth-switch">
        {t('auth.haveAccount')} <Anchor component={Link} to="/signin" c="indemnity.4">{t('auth.signInLink')}</Anchor>
      </p>
    </section>
  );
}
