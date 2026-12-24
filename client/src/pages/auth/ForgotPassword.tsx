import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Anchor, Button, TextInput } from '@mantine/core';
import { IconArrowLeft, IconMailForward } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { sendPasswordResetEmail } from '../../lib/firebase';
import { isEmail } from '../../lib/validators';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const lock = useRef(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (lock.current) {
      return;
    }
    const normalized = email.trim().toLowerCase();
    if (!isEmail(normalized)) {
      setError('email');
      return;
    }
    lock.current = true;
    setSubmitting(true);
    setError('');
    try {
      await sendPasswordResetEmail(normalized);
    } catch {
      setError('');
    } finally {
      lock.current = false;
      setSubmitting(false);
      setSent(true);
    }
  };

  return (
    <section className="auth-card" aria-labelledby="forgot-title">
      <div className="auth-card-icon" aria-hidden="true"><IconMailForward size={22} stroke={1.5} /></div>
      <h1 id="forgot-title">{sent ? t('auth.forgotSentTitle') : t('auth.forgotTitle')}</h1>
      <p className="auth-subtitle">{sent ? t('auth.forgotSentText') : t('auth.forgotSubtitle')}</p>
      {sent ? (
        <div className="form-stack">
          <Alert color="indemnity" variant="light" role="status">
            {t('auth.forgotSentText')}
          </Alert>
          <Button component={Link} to="/signin" color="indemnity" fullWidth leftSection={<IconArrowLeft size={17} aria-hidden="true" className="directional-arrow" />}>
            {t('auth.backToSignIn')}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="form-stack">
          <TextInput
            label={t('auth.email')}
            placeholder={t('auth.emailPlaceholder')}
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.currentTarget.value);
              if (error) {
                setError('');
              }
            }}
            error={error ? t(`errors.fields.${error}`) : null}
            autoComplete="email"
            required
          />
          <Button type="submit" color="indemnity" size="md" loading={submitting} fullWidth>
            {submitting ? t('auth.sendingReset') : t('auth.forgotButton')}
          </Button>
        </form>
      )}
      {!sent ? (
        <p className="auth-switch">
          <Anchor component={Link} to="/signin" c="indemnity.4">{t('auth.backToSignIn')}</Anchor>
        </p>
      ) : null}
    </section>
  );
}
