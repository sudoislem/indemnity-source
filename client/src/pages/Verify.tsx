import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Autocomplete, Button, Skeleton } from '@mantine/core';
import { IconAlertTriangle, IconArrowRight, IconCircleCheck, IconQrcode, IconShieldCheck } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessageKey } from '../lib/api';
import { autocompleteFilter } from '../lib/search';
import { isValidClaimCode } from '../lib/validators';
import { formatDate, localizedName } from '../lib/format';
import { useAuth } from '../context/AuthContext';

export default function Verify() {
  const { t, i18n } = useTranslation();
  const { claimCode } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const language = i18n.language || 'en';
  const [code, setCode] = useState((claimCode || '').toUpperCase());
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('idle');
  const [errorText, setErrorText] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    let recent: string[] = [];
    try {
      const raw = JSON.parse(window.localStorage.getItem('indemnity_recent_codes') || '[]');
      if (Array.isArray(raw)) {
        recent = raw.filter((value) => typeof value === 'string');
      }
    } catch {
      recent = [];
    }
    if (recent.length > 0) {
      setSuggestions((current) => [...new Set([...recent, ...current])]);
    }
    if (profile?.role === 'citizen') {
      api.get('/api/claims/mine?page=1&pageSize=20')
        .then((data) => {
          if (!active) {
            return;
          }
          const codes = (data.items || []).map((claim) => claim.claimCode).filter(Boolean);
          setSuggestions((current) => [...new Set([...recent, ...codes, ...current])]);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [profile]);

  const runVerification = useCallback(async (rawCode) => {
    const normalized = String(rawCode || '').trim().toUpperCase();
    if (!isValidClaimCode(normalized)) {
      setResult(null);
      setErrorText(t('errors.CLAIM_CODE_INVALID'));
      setStatus('invalid');
      return;
    }
    setStatus('loading');
    setErrorText('');
    try {
      const data = await api.get(`/api/public/verify/${encodeURIComponent(normalized)}`, { publicCall: true });
      setResult(data);
      setStatus('valid');
      try {
        const raw = JSON.parse(window.localStorage.getItem('indemnity_recent_codes') || '[]');
        const recent = Array.isArray(raw) ? raw.filter((value) => typeof value === 'string') : [];
        const next = [normalized, ...recent.filter((value) => value !== normalized)].slice(0, 8);
        window.localStorage.setItem('indemnity_recent_codes', JSON.stringify(next));
        setSuggestions((current) => [...new Set([...next, ...current])]);
      } catch {
        // Ignore storage errors.
      }
    } catch (error) {
      setResult(null);
      if (error.code === 'CLAIM_NOT_FOUND') {
        setStatus('not-found');
      } else {
        setErrorText(t(errorMessageKey(error)));
        setStatus('error');
      }
    }
  }, [t]);

  useEffect(() => {
    if (claimCode) {
      const normalized = claimCode.toUpperCase();
      setCode(normalized);
      runVerification(normalized);
    }
  }, [claimCode, runVerification]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    setCode(normalized);
    if (normalized && normalized !== (claimCode || '').toUpperCase()) {
      navigate(`/verify/${encodeURIComponent(normalized)}`, { replace: false });
    } else {
      runVerification(normalized);
    }
  };

  const reset = () => {
    setCode('');
    setResult(null);
    setStatus('idle');
    setErrorText('');
    if (claimCode) {
      navigate('/verify');
    }
  };

  const portalTarget = profile ? (profile.role === 'citizen' ? '/portal' : '/staff') : '/signin';

  return (
    <div className="verify-page">
      <section className="subpage-hero subpage-hero-compact">
        <div className="container verify-container">
          <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.verify')}</span>
          <h1>{t('verify.title')}</h1>
          <p className="subpage-lead">{t('verify.subtitle')}</p>
          <form className="verify-form" onSubmit={handleSubmit} noValidate>
            <Autocomplete
              value={code}
              onChange={(value) => {
                setCode(value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 15));
              }}
              onOptionSubmit={(value) => {
                setCode(value.toUpperCase());
              }}
              data={suggestions}
              filter={autocompleteFilter}
              maxDropdownHeight={280}
              placeholder={t('verify.codePlaceholder')}
              aria-label={t('verify.codeLabel')}
              leftSection={<IconQrcode size={19} stroke={1.6} aria-hidden="true" />}
              size="lg"
              radius="xl"
              className="verify-input mono"
              error={status === 'invalid' ? errorText : null}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              disabled={status === 'loading'}
            />
            <Button type="submit" size="lg" color="indemnity" loading={status === 'loading'}>
              {status === 'loading' ? t('verify.checking') : t('verify.check')}
            </Button>
          </form>
        </div>
      </section>

      <section className="verify-result-section">
        <div className="container verify-container">
          {status === 'loading' ? (
            <div className="verify-card" aria-busy="true">
              <Skeleton height={28} width={160} mb="lg" circle />
              <Skeleton height={22} width="60%" mb="sm" />
              <Skeleton height={16} width="40%" mb="xl" />
              <Skeleton height={48} mb="xs" />
              <Skeleton height={48} mb="xs" />
              <Skeleton height={48} />
            </div>
          ) : null}

          {status === 'valid' && result ? (
            <div className="verify-card verify-card-valid" role="status">
              <div className="verify-card-head">
                <span className="verify-icon" aria-hidden="true"><IconShieldCheck size={26} stroke={1.5} /></span>
                <div>
                  <h2>{t('verify.validTitle')}</h2>
                  <p>{t('verify.validText')}</p>
                </div>
              </div>
              <div className="verify-code-row">
                <span className="mono tnum verify-code">{result.claimCodeMasked}</span>
                <StatusBadge status={result.status} size="lg" />
              </div>
              <dl className="verify-grid">
                <div>
                  <dt>{t('verify.wilaya')}</dt>
                  <dd>{localizedName(result.wilaya, language)}</dd>
                </div>
                <div>
                  <dt>{t('verify.commune')}</dt>
                  <dd>{localizedName(result.commune, language)}</dd>
                </div>
                <div>
                  <dt>{t('verify.submitted')}</dt>
                  <dd className="tnum">{formatDate(result.submittedAt, language)}</dd>
                </div>
                <div>
                  <dt>{t('verify.decided')}</dt>
                  <dd className="tnum">{result.decidedAt ? formatDate(result.decidedAt, language) : '—'}</dd>
                </div>
                <div>
                  <dt>{t('verify.requested')}</dt>
                  <dd className="mono tnum">{result.requestedAmountMasked}</dd>
                </div>
                <div>
                  <dt>{t('verify.status')}</dt>
                  <dd>{t(`status.${result.status}`)}</dd>
                </div>
              </dl>
              <p className="verify-masked-note">
                <IconCircleCheck size={15} stroke={1.7} aria-hidden="true" />
                {t('verify.maskedNote')}
              </p>
            </div>
          ) : null}

          {status === 'not-found' || status === 'invalid' || status === 'error' ? (
            <div className="verify-card verify-card-invalid" role="alert">
              <span className="verify-icon verify-icon-invalid" aria-hidden="true"><IconAlertTriangle size={26} stroke={1.5} /></span>
              <h2>{status === 'invalid' ? t('errors.CLAIM_CODE_INVALID') : t('verify.invalidTitle')}</h2>
              <p>{status === 'error' ? errorText : status === 'invalid' ? t('errors.fields.form') : t('verify.invalidText')}</p>
              <Button variant="default" onClick={reset}>{t('verify.tryAgain')}</Button>
            </div>
          ) : null}

          {status === 'idle' ? (
            <div className="verify-empty">
              <span className="code-chip mono tnum">IND-2026-7KQ4M2</span>
              <p>{t('verify.subtitle')}</p>
            </div>
          ) : null}

          <div className="verify-footer-cta">
            <p>{t('verify.cta')}</p>
            <Button
              component={Link}
              to={portalTarget}
              variant="subtle"
              color="indemnity"
              rightSection={<IconArrowRight size={17} aria-hidden="true" className="directional-arrow" />}
            >
              {profile ? t('verify.openPortal') : t('nav.signIn')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
