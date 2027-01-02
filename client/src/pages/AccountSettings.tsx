import { useEffect, useState } from 'react';
import type { FieldErrors } from '../types';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Modal, PasswordInput, TextInput } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCheck,
  IconKey,
  IconLock,
  IconMail,
  IconTrash,
  IconUserCheck,
  IconUserOff
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api, errorMessageKey } from '../lib/api';
import { signInWithCustomToken } from '../lib/firebase';
import {
  isEmail,
  isStrongPassword,
  isValidAlgerianPhone,
  isValidUsername,
  normalizePhone
} from '../lib/validators';
import { useAuth } from '../context/AuthContext';

function fieldsFrom(profile, user) {
  const fallback = String(user?.displayName || '').trim().split(/\s+/);
  return {
    firstName: profile?.firstName || fallback[0] || '',
    lastName: profile?.lastName || fallback.slice(1).join(' ') || '',
    username: profile?.username || '',
    email: profile?.email || user?.email || '',
    phone: profile?.phone || ''
  };
}

export default function AccountSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [form, setForm] = useState(() => fieldsFrom(profile, user));
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [profileBanner, setProfileBanner] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [passwordBanner, setPasswordBanner] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [confirmAction, setConfirmAction] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setForm(fieldsFrom(profile, user));
  }, [profile?.uid, user?.uid]);

  const updateProfileField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setProfileSuccess('');
    if (profileErrors[field]) {
      setProfileErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const submitProfile = async (event) => {
    event.preventDefault();
    if (savingProfile) {
      return;
    }
    const errors: FieldErrors = {};
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();
    const phone = normalizePhone(form.phone);
    if (firstName.length < 2 || firstName.length > 60) errors.firstName = 'firstName';
    if (lastName.length < 2 || lastName.length > 60) errors.lastName = 'lastName';
    if (!isValidUsername(username)) errors.username = 'username';
    if (!isEmail(email)) errors.email = 'email';
    if (!isValidAlgerianPhone(phone)) errors.phone = 'phone';
    setProfileErrors(errors);
    setProfileSuccess('');
    setProfileBanner('');
    if (Object.keys(errors).length > 0) {
      return;
    }
    setSavingProfile(true);
    try {
      const data = await api.patch('/api/account', { firstName, lastName, username, email, phone });
      setForm(fieldsFrom(data.profile, user));
      if (data.emailChanged) {
        if (data.customToken) {
          try {
            await signInWithCustomToken(data.customToken);
          } catch {
            await signOut();
            navigate('/signin', { replace: true });
            return;
          }
        }
        await refreshProfile(true);
        navigate('/verify-email', {
          replace: true,
          state: {
            devVerificationLink: data.devVerificationLink || '',
            verificationEmailSent: data.verificationEmailSent !== false
          }
        });
        return;
      }
      setProfileSuccess(t('settings.profileSaved'));
      await refreshProfile(true);
    } catch (error) {
      if (error.code === 'VALIDATION_ERROR' && error.details && typeof error.details === 'object') {
        const details = { ...error.details };
        delete details.form;
        setProfileErrors(details);
      } else if (error.code === 'USERNAME_TAKEN') {
        setProfileErrors({ username: 'username' });
      } else if (error.code === 'EMAIL_IN_USE') {
        setProfileErrors({ email: 'email' });
      }
      setProfileBanner(t(errorMessageKey(error)));
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePasswordField = (field, value) => {
    setPasswords((current) => ({ ...current, [field]: value }));
    setPasswordSuccess('');
    if (passwordErrors[field]) {
      setPasswordErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    if (savingPassword) {
      return;
    }
    const errors: FieldErrors = {};
    if (!passwords.currentPassword) errors.currentPassword = 'currentPassword';
    if (!isStrongPassword(passwords.newPassword)) errors.newPassword = 'newPassword';
    if (passwords.newPassword !== passwords.confirmPassword) errors.confirmPassword = 'confirmPassword';
    setPasswordErrors(errors);
    setPasswordSuccess('');
    setPasswordBanner('');
    if (Object.keys(errors).length > 0) {
      return;
    }
    setSavingPassword(true);
    try {
      await api.post('/api/account/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSuccess(t('settings.passwordSaved'));
    } catch (error) {
      if (error.code === 'INVALID_CURRENT_PASSWORD') {
        setPasswordErrors({ currentPassword: 'currentPassword' });
      } else if (error.code === 'VALIDATION_ERROR' && error.details && typeof error.details === 'object') {
        const details = { ...error.details };
        delete details.form;
        setPasswordErrors(details);
      }
      setPasswordBanner(t(errorMessageKey(error)));
    } finally {
      setSavingPassword(false);
    }
  };

  const openConfirm = (action) => {
    setActionError('');
    setConfirmAction(action);
  };

  const runAction = async () => {
    if (!confirmAction || actionLoading) {
      return;
    }
    setActionLoading(true);
    setActionError('');
    try {
      if (confirmAction === 'delete') {
        await api.delete('/api/account');
        setConfirmAction(null);
        await signOut();
        navigate('/', { replace: true });
        return;
      }
      await api.post('/api/account/disable', {});
      setConfirmAction(null);
      await signOut();
      navigate('/signin', { replace: true, state: { disabled: true } });
    } catch (error) {
      setActionError(t(errorMessageKey(error)));
    } finally {
      setActionLoading(false);
    }
  };

  const isDelete = confirmAction === 'delete';

  return (
    <div className="settings-page">
      <div className="page-head settings-head">
        <div>
          <h1>{t('settings.title')}</h1>
          <p>{t('settings.subtitle')}</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="settings-card" aria-labelledby="settings-profile-title">
          <div className="settings-card-head">
            <div className="settings-card-icon" aria-hidden="true"><IconUserCheck size={19} stroke={1.6} /></div>
            <div>
              <h2 id="settings-profile-title">{t('settings.profileTitle')}</h2>
              <p>{t('settings.profileText')}</p>
            </div>
          </div>
          <form onSubmit={submitProfile} noValidate className="form-stack">
            {profileBanner ? (
              <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                {profileBanner}
              </Alert>
            ) : null}
            {profileSuccess ? (
              <Alert color="indemnity" variant="light" icon={<IconCheck size={18} aria-hidden="true" />} role="status">
                {profileSuccess}
              </Alert>
            ) : null}
            <div className="form-grid-2">
              <TextInput
                label={t('settings.firstName')}
                placeholder={t('auth.firstNamePlaceholder')}
                value={form.firstName}
                onChange={(event) => updateProfileField('firstName', event.currentTarget.value)}
                error={profileErrors.firstName ? t(`errors.fields.${profileErrors.firstName}`) : null}
                autoComplete="given-name"
                required
              />
              <TextInput
                label={t('settings.lastName')}
                placeholder={t('auth.lastNamePlaceholder')}
                value={form.lastName}
                onChange={(event) => updateProfileField('lastName', event.currentTarget.value)}
                error={profileErrors.lastName ? t(`errors.fields.${profileErrors.lastName}`) : null}
                autoComplete="family-name"
                required
              />
            </div>
            <div className="form-grid-2">
              <TextInput
                label={t('settings.username')}
                placeholder={t('settings.usernamePlaceholder')}
                value={form.username}
                onChange={(event) => updateProfileField('username', event.currentTarget.value)}
                error={profileErrors.username ? t(`errors.fields.${profileErrors.username}`) : null}
                leftSection={<span className="input-prefix">@</span>}
                autoComplete="username"
                required
              />
              <TextInput
                label={t('settings.phone')}
                placeholder={t('auth.phonePlaceholder')}
                value={form.phone}
                onChange={(event) => updateProfileField('phone', event.currentTarget.value)}
                error={profileErrors.phone ? t(`errors.fields.${profileErrors.phone}`) : null}
                leftSection={<IconPhoneIcon />}
                autoComplete="tel"
                required
              />
            </div>
            <TextInput
              label={t('settings.email')}
              placeholder={t('auth.emailPlaceholder')}
              type="email"
              value={form.email}
              onChange={(event) => updateProfileField('email', event.currentTarget.value)}
              error={profileErrors.email ? t(`errors.fields.${profileErrors.email}`) : null}
              leftSection={<IconMail size={16} aria-hidden="true" />}
              autoComplete="email"
              required
            />
            <p className="form-row-hint">{t('settings.emailHint')}</p>
            <div className="settings-actions">
              <Button type="submit" color="indemnity" size="md" loading={savingProfile}>
                {savingProfile ? t('settings.saving') : t('settings.saveProfile')}
              </Button>
            </div>
          </form>
        </section>

        <div className="settings-side">
          <section className="settings-card" aria-labelledby="settings-password-title">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true"><IconKey size={19} stroke={1.6} /></div>
              <div>
                <h2 id="settings-password-title">{t('settings.passwordTitle')}</h2>
                <p>{t('settings.passwordText')}</p>
              </div>
            </div>
            <form onSubmit={submitPassword} noValidate className="form-stack">
              {passwordBanner ? (
                <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                  {passwordBanner}
                </Alert>
              ) : null}
              {passwordSuccess ? (
                <Alert color="indemnity" variant="light" icon={<IconCheck size={18} aria-hidden="true" />} role="status">
                  {passwordSuccess}
                </Alert>
              ) : null}
              <PasswordInput
                label={t('settings.currentPassword')}
                placeholder={t('settings.currentPasswordPlaceholder')}
                value={passwords.currentPassword}
                onChange={(event) => updatePasswordField('currentPassword', event.currentTarget.value)}
                error={passwordErrors.currentPassword ? t(`errors.fields.${passwordErrors.currentPassword}`) : null}
                autoComplete="current-password"
                required
              />
              <PasswordInput
                label={t('settings.newPassword')}
                placeholder={t('settings.newPasswordPlaceholder')}
                value={passwords.newPassword}
                onChange={(event) => updatePasswordField('newPassword', event.currentTarget.value)}
                error={passwordErrors.newPassword ? t(`errors.fields.${passwordErrors.newPassword}`) : null}
                autoComplete="new-password"
                required
              />
              <PasswordInput
                label={t('settings.confirmPassword')}
                placeholder={t('settings.confirmPasswordPlaceholder')}
                value={passwords.confirmPassword}
                onChange={(event) => updatePasswordField('confirmPassword', event.currentTarget.value)}
                error={passwordErrors.confirmPassword ? t(`errors.fields.${passwordErrors.confirmPassword}`) : null}
                autoComplete="new-password"
                required
              />
              <div className="settings-actions">
                <Button type="submit" color="indemnity" size="md" loading={savingPassword}>
                  {savingPassword ? t('settings.saving') : t('settings.savePassword')}
                </Button>
              </div>
            </form>
          </section>

          <section className="settings-card danger-card" aria-labelledby="settings-danger-title">
            <div className="settings-card-head">
              <div className="settings-card-icon" aria-hidden="true"><IconAlertTriangle size={19} stroke={1.6} /></div>
              <div>
                <h2 id="settings-danger-title">{t('settings.dangerTitle')}</h2>
                <p>{t('settings.dangerText')}</p>
              </div>
            </div>
            <div className="danger-row">
              <div>
                <h3>{t('settings.disableTitle')}</h3>
                <p>{t('settings.disableText')}</p>
              </div>
              <Button variant="default" size="sm" leftSection={<IconUserOff size={16} aria-hidden="true" />} onClick={() => openConfirm('disable')}>
                {t('settings.disableButton')}
              </Button>
            </div>
            <div className="danger-row">
              <div>
                <h3>{t('settings.deleteTitle')}</h3>
                <p>{t('settings.deleteText')}</p>
              </div>
              <Button color="orange" variant="light" size="sm" leftSection={<IconTrash size={16} aria-hidden="true" />} onClick={() => openConfirm('delete')}>
                {t('settings.deleteButton')}
              </Button>
            </div>
          </section>
        </div>
      </div>

      <Modal
        opened={confirmAction !== null}
        onClose={() => (actionLoading ? null : setConfirmAction(null))}
        title={isDelete ? t('settings.deleteModalTitle') : t('settings.disableModalTitle')}
        centered
        radius="lg"
        overlayProps={{ backgroundOpacity: 0.45, blur: 0 }}
      >
        <div className="settings-modal">
          <p>{isDelete ? t('settings.deleteModalText') : t('settings.disableModalText')}</p>
          {actionError ? (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
              {actionError}
            </Alert>
          ) : null}
          <div className="settings-modal-actions">
            <Button variant="default" onClick={() => setConfirmAction(null)} disabled={actionLoading}>
              {t('common.cancel')}
            </Button>
            <Button color={isDelete ? 'orange' : 'indemnity'} loading={actionLoading} onClick={runAction} leftSection={isDelete ? <IconTrash size={16} aria-hidden="true" /> : <IconLock size={16} aria-hidden="true" />}>
              {isDelete ? t('settings.deleteConfirm') : t('settings.disableConfirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function IconPhoneIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}
