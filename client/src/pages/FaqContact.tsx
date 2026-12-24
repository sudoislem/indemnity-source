import { useMemo, useRef, useState } from 'react';
import type { FieldErrors } from '../types';
import { Accordion, Alert, Autocomplete, Button, TextInput, Textarea } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck, IconMail, IconSearch, IconUserCircle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../components/EmptyState';
import CaptchaField from '../components/CaptchaField';
import { api, errorMessageKey } from '../lib/api';
import { isEmail } from '../lib/validators';
import { useAuth } from '../context/AuthContext';

const GROUPS = [
  { key: 'eligibility', title: 'faq.groupEligibility', prefix: 'eligibility' },
  { key: 'process', title: 'faq.groupProcess', prefix: 'process' },
  { key: 'payments', title: 'faq.groupPayments', prefix: 'payments' },
  { key: 'privacy', title: 'faq.groupPrivacy', prefix: 'privacy' }
];

const EMPTY_CONTACT = { name: '', email: '', subject: '', message: '' };

function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .trim();
}

function validateContact(
  values: { name?: string; email?: string; subject?: string; message?: string },
  skipIdentity = false
): FieldErrors {
  const errors: FieldErrors = {};
  if (!skipIdentity) {
    if (String(values.name).trim().length < 2) errors.name = 'name';
    if (!isEmail(values.email)) errors.email = 'email';
  }
  if (String(values.subject).trim().length < 3) errors.subject = 'subject';
  if (String(values.message).trim().length < 10) errors.message = 'message';
  return errors;
}

export default function FaqContact() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const signedIn = Boolean(user || profile);
  const profileName = `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim();
  const accountName = String(profile?.displayName || profileName || profile?.username || user?.displayName || '').trim();
  const accountEmail = String(profile?.email || user?.email || '').trim();
  const [search, setSearch] = useState('');
  const [openItems, setOpenItems] = useState<string[]>([]);
  const [form, setForm] = useState(EMPTY_CONTACT);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaError, setCaptchaError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [banner, setBanner] = useState('');
  const submitLock = useRef(false);

  const groups = useMemo(() => GROUPS.map((group) => ({
    ...group,
    items: [1, 2, 3].map((index) => ({
      id: `${group.key}-${index}`,
      question: t(`faq.${group.prefix}Q${index}`),
      answer: t(`faq.${group.prefix}A${index}`)
    }))
  })), [t]);

  const allItems = useMemo(() => groups.flatMap((group) => (
    group.items.map((item) => ({ ...item, groupKey: group.key }))
  )), [groups]);

  const suggestions = useMemo(() => {
    const query = normalizeText(search);
    if (!query) {
      return [];
    }
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of allItems) {
      const normalizedQuestion = normalizeText(item.question);
      if (normalizedQuestion.includes(query) && !seen.has(normalizedQuestion)) {
        seen.add(normalizedQuestion);
        result.push(item.question);
        if (result.length >= 8) {
          break;
        }
      }
    }
    return result;
  }, [allItems, search]);

  const handleSuggestion = (value: string) => {
    setSearch(value);
    const match = allItems.find((item) => item.question === value);
    if (match) {
      setOpenItems([match.id]);
    }
  };

  const normalized = normalizeText(search);
  const filtered = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => (
        !normalized
        || normalizeText(item.question).includes(normalized)
        || normalizeText(item.answer).includes(normalized)
      ))
    }))
    .filter((group) => group.items.length > 0);
  const totalResults = filtered.reduce((total, group) => total + group.items.length, 0);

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
    if (submitLock.current) {
      return;
    }
    const errors = validateContact(form, signedIn);
    if (!captchaToken) {
      setCaptchaError(true);
    }
    if (Object.keys(errors).length > 0 || !captchaToken) {
      setFieldErrors(errors);
      if (!captchaToken) {
        setBanner(t('auth.captchaRequired'));
      }
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    setBanner('');
    try {
      const payload = {
        name: signedIn ? accountName : form.name,
        email: signedIn ? accountEmail : form.email,
        subject: form.subject,
        message: form.message,
        captchaToken
      };
      await api.post('/api/public/contact', payload, signedIn ? {} : { publicCall: true });
      setSent(true);
      setForm(EMPTY_CONTACT);
      setFieldErrors({});
      setCaptchaToken('');
      setCaptchaKey((value) => value + 1);
      setCaptchaError(false);
    } catch (error) {
      setBanner(t(errorMessageKey(error)));
      if (error.code === 'CAPTCHA_FAILED' || error.code === 'CAPTCHA_REQUIRED') {
        setCaptchaToken('');
        setCaptchaKey((value) => value + 1);
        setCaptchaError(true);
      }
      if (error.code === 'VALIDATION_ERROR' && error.details) {
        const mapped = {};
        for (const field of Object.keys(error.details)) {
          mapped[field] = field;
        }
        setFieldErrors(mapped);
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSent(false);
    setBanner('');
    setForm(EMPTY_CONTACT);
    setCaptchaToken('');
    setCaptchaError(false);
    setCaptchaKey((value) => value + 1);
  };

  return (
    <div className="faq-page">
      <section className="subpage-hero subpage-hero-compact">
        <div className="container">
          <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.faq')}</span>
          <h1>{t('faq.title')}</h1>
          <p className="subpage-lead">{t('faq.intro')}</p>
        </div>
      </section>

      <section className="faq-section">
        <div className="container faq-container">
          <Autocomplete
            value={search}
            onChange={(value) => setSearch(value)}
            onOptionSubmit={handleSuggestion}
            data={suggestions}
            filter={({ options }) => options}
            limit={8}
            placeholder={t('faq.searchPlaceholder')}
            aria-label={t('faq.searchPlaceholder')}
            leftSection={<IconSearch size={18} stroke={1.6} aria-hidden="true" />}
            size="lg"
            radius="xl"
            className="faq-search"
            rightSection={search ? (
              <button type="button" className="text-button" onClick={() => setSearch('')}>
                {t('common.clear')}
              </button>
            ) : null}
            rightSectionWidth={search ? 76 : undefined}
          />

          {totalResults === 0 ? (
            <EmptyState icon={IconSearch} title={t('common.noResults')} text={t('faq.empty')} />
          ) : (
            <div className="faq-groups">
              {filtered.map((group) => (
                <section className="faq-group" key={group.key} aria-labelledby={`faq-${group.key}`}>
                  <h2 id={`faq-${group.key}`}>{t(group.title)}</h2>
                  <Accordion
                    variant="separated"
                    radius="md"
                    multiple
                    value={openItems.filter((id) => id.startsWith(`${group.key}-`))}
                    onChange={(values) => setOpenItems((current) => [
                      ...current.filter((id) => !id.startsWith(`${group.key}-`)),
                      ...values
                    ])}
                  >
                    {group.items.map((item) => (
                      <Accordion.Item value={item.id} key={item.id}>
                        <Accordion.Control>{item.question}</Accordion.Control>
                        <Accordion.Panel><p>{item.answer}</p></Accordion.Panel>
                      </Accordion.Item>
                    ))}
                  </Accordion>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="container contact-grid">
          <div className="contact-copy">
            <span className="section-kicker mono">04</span>
            <h2>{t('faq.contactTitle')}</h2>
            <p>{t('faq.contactText')}</p>
            <div className="contact-note">
              <IconMail size={18} stroke={1.5} aria-hidden="true" />
              <span>{t('faq.contactNote')}</span>
            </div>
          </div>
          <div className="contact-panel">
            {sent ? (
              <div className="contact-success" role="status">
                <IconCircleCheck size={38} stroke={1.4} aria-hidden="true" />
                <h3>{t('faq.successTitle')}</h3>
                <p>{t('faq.successText')}</p>
                <Button variant="default" onClick={resetForm}>{t('faq.sendAnother')}</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="form-stack">
                {banner ? (
                  <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                    {banner}
                  </Alert>
                ) : null}
                {signedIn ? (
                  <div className="contact-account">
                    <span className="contact-account-icon" aria-hidden="true"><IconUserCircle size={22} stroke={1.5} /></span>
                    <div className="contact-account-info">
                      <span>{t('faq.sendingAs')}</span>
                      <strong>{accountName || accountEmail}</strong>
                      {accountName && accountEmail ? <span>{accountEmail}</span> : null}
                    </div>
                  </div>
                ) : (
                  <div className="form-grid-2">
                    <TextInput
                      label={t('faq.name')}
                      placeholder={t('faq.namePlaceholder')}
                      value={form.name}
                      onChange={(event) => updateField('name', event.currentTarget.value)}
                      error={fieldErrors.name ? t(`errors.fields.${fieldErrors.name}`) : null}
                      autoComplete="name"
                      required
                    />
                    <TextInput
                      label={t('faq.email')}
                      placeholder={t('faq.emailPlaceholder')}
                      value={form.email}
                      onChange={(event) => updateField('email', event.currentTarget.value)}
                      error={fieldErrors.email ? t(`errors.fields.${fieldErrors.email}`) : null}
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </div>
                )}
                <TextInput
                  label={t('faq.subject')}
                  placeholder={t('faq.subjectPlaceholder')}
                  value={form.subject}
                  onChange={(event) => updateField('subject', event.currentTarget.value)}
                  error={fieldErrors.subject ? t(`errors.fields.${fieldErrors.subject}`) : null}
                  required
                />
                <Textarea
                  label={t('faq.message')}
                  placeholder={t('faq.messagePlaceholder')}
                  value={form.message}
                  onChange={(event) => updateField('message', event.currentTarget.value)}
                  error={fieldErrors.message ? t(`errors.fields.${fieldErrors.message}`) : null}
                  minRows={5}
                  maxLength={3000}
                  required
                />
                <CaptchaField
                  resetKey={captchaKey}
                  error={captchaError}
                  onVerify={(token) => {
                    setCaptchaToken(token);
                    if (token) {
                      setCaptchaError(false);
                    }
                  }}
                />
                <Button type="submit" color="indemnity" size="md" loading={submitting} fullWidth>
                  {submitting ? t('faq.sending') : t('faq.send')}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
