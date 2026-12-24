import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { TextInput } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { getTheme, subscribeTheme } from '../lib/themeStore';

export default function CaptchaField({ onVerify, resetKey = 0, error = false }) {
  const { t } = useTranslation();
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'light');
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [answer, setAnswer] = useState('');
  const [attempt, setAttempt] = useState(0);
  const verifyRef = useRef(onVerify);
  verifyRef.current = onVerify;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    setAnswer('');
    verifyRef.current?.('');
    try {
      const data = await api.get('/api/public/captcha', { publicCall: true });
      setChallenge(data);
    } catch {
      setChallenge(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, resetKey, attempt]);

  const handleChange = (event) => {
    const value = event.currentTarget.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase();
    setAnswer(value);
    if (challenge && value.length === 5) {
      verifyRef.current?.(`${challenge.id}:${value}`);
    } else {
      verifyRef.current?.('');
    }
  };

  return (
    <div className={`captcha-field ${error ? 'has-error' : ''}`}>
      <div className="captcha-head">
        <span className="captcha-label">{t('auth.captchaLabel')}</span>
        <button
          type="button"
          className="captcha-refresh"
          onClick={() => setAttempt((value) => value + 1)}
          disabled={loading}
          aria-label={t('auth.captchaRefresh')}
        >
          <IconRefresh size={14} className={loading ? 'captcha-spin' : ''} aria-hidden="true" />
          <span>{t('auth.captchaRefresh')}</span>
        </button>
      </div>
      <div className="captcha-row">
        <div className="captcha-image-wrap" aria-live="polite">
          {loading ? (
            <span className="captcha-placeholder">{t('auth.captchaLoading')}</span>
          ) : loadError ? (
            <span className="captcha-placeholder">{t('auth.captchaLoadError')}</span>
          ) : (
            <img
              src={theme === 'dark' ? challenge.imageDark || challenge.image : challenge.image}
              alt={t('auth.captchaImageAlt')}
              width="240"
              height="80"
              draggable="false"
            />
          )}
        </div>
        <TextInput
          className="captcha-answer"
          value={answer}
          onChange={handleChange}
          placeholder={t('auth.captchaPlaceholder')}
          aria-label={t('auth.captchaPlaceholder')}
          maxLength={5}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={loading || loadError}
        />
      </div>
      {error ? <div className="field-error" role="alert">{t('auth.captchaRequired')}</div> : null}
    </div>
  );
}
