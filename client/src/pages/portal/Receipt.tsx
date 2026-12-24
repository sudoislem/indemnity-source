import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Skeleton } from '@mantine/core';
import { IconArrowLeft, IconPrinter } from '@tabler/icons-react';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { api, errorMessageKey } from '../../lib/api';
import { formatDate, formatDzd, localizedName } from '../../lib/format';
import { verificationUrl } from '../../components/QrModal';

export default function Receipt() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const { claimId } = useParams();
  const [claim, setClaim] = useState(null);
  const [qr, setQr] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/api/claims/${claimId}`)
      .then((data) => {
        if (active) {
          setClaim(data.claim);
        }
      })
      .catch((err) => {
        if (active) {
          setError(t(errorMessageKey(err)));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [claimId, t]);

  useEffect(() => {
    if (!claim) {
      return undefined;
    }
    let active = true;
    QRCode.toDataURL(verificationUrl(claim.claimCode), {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' }
    })
      .then((value) => {
        if (active) {
          setQr(value);
        }
      })
      .catch(() => {
        if (active) {
          setQr('');
        }
      });
    return () => {
      active = false;
    };
  }, [claim]);

  if (loading) {
    return (
      <div className="receipt-page">
        <div className="receipt-toolbar no-print">
          <Skeleton height={36} width={160} />
          <Skeleton height={36} width={180} />
        </div>
        <div className="receipt-sheet">
          <Skeleton height={70} mb="xl" />
          <Skeleton height={28} width="40%" mb="lg" />
          <Skeleton height={160} />
        </div>
      </div>
    );
  }

  if (error || !claim) {
    return (
      <div className="receipt-page">
        <Alert color="orange" variant="light" role="alert" className="no-print">{error || t('errors.NOT_FOUND')}</Alert>
        <Button component={Link} to="/portal/claims" variant="default" className="no-print" mt="md" leftSection={<IconArrowLeft size={16} aria-hidden="true" className="directional-arrow" />}>
          {t('receipt.back')}
        </Button>
      </div>
    );
  }

  const verifyLink = verificationUrl(claim.claimCode);
  const dzdLabel = t('common.dzd');

  return (
    <div className="receipt-page">
      <div className="receipt-toolbar no-print">
        <Button component={Link} to="/portal/claims" variant="default" leftSection={<IconArrowLeft size={16} aria-hidden="true" className="directional-arrow" />}>
          {t('receipt.back')}
        </Button>
        <Button color="indemnity" onClick={() => window.print()} leftSection={<IconPrinter size={17} aria-hidden="true" />}>
          {t('receipt.printButton')}
        </Button>
      </div>

      <article className="receipt-sheet" aria-label={t('receipt.title')}>
        <header className="receipt-header">
          <div className="receipt-brand">
            <svg viewBox="0 0 24 24" className="receipt-logo" aria-hidden="true">
              <path d="M12 2.4 21.2 12 12 21.6 2.8 12 12 2.4Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 7.1 16.7 12 12 16.9 7.3 12 12 7.1Z" fill="currentColor" />
            </svg>
            <div>
              <div className="receipt-brand-name">Indemnity</div>
              <div className="receipt-brand-sub">{t('receipt.subtitle')}</div>
            </div>
          </div>
          {qr ? <img src={qr} alt={`QR ${claim.claimCode}`} className="receipt-qr" width="104" height="104" /> : null}
        </header>

        <div className="receipt-title-row">
          <div>
            <span className="receipt-kicker">{t('receipt.receiptNo')}</span>
            <h1>{t('receipt.title')}</h1>
          </div>
          <div className="receipt-code-block">
            <span>{t('receipt.claimCode')}</span>
            <strong className="mono tnum">{claim.claimCode}</strong>
          </div>
        </div>

        <div className="receipt-status-row">
          <span className="receipt-label">{t('receipt.status')}</span>
          <span className={`receipt-status receipt-status-${claim.status}`}>{t(`status.${claim.status}`)}</span>
        </div>

        <div className="receipt-grid">
          <div>
            <span className="receipt-label">{t('receipt.citizen')}</span>
            <strong>{claim.citizen?.firstName} {claim.citizen?.lastName}</strong>
          </div>
          <div>
            <span className="receipt-label">{t('receipt.location')}</span>
            <strong>{localizedName(claim.wilaya, language)} · {localizedName(claim.commune, language)}</strong>
          </div>
          <div>
            <span className="receipt-label">{t('receipt.category')}</span>
            <strong>{t(`categories.${claim.category}`)}</strong>
          </div>
          <div>
            <span className="receipt-label">{t('receipt.submitted')}</span>
            <strong className="tnum">{formatDate(claim.createdAt, language)}</strong>
          </div>
        </div>

        <section className="receipt-section">
          <span className="receipt-label">{t('receipt.description')}</span>
          <p>{claim.description}</p>
        </section>

        <section className="receipt-amounts">
          <div>
            <span className="receipt-label">{t('receipt.requested')}</span>
            <strong className="tnum">{formatDzd(claim.requestedAmount, language, dzdLabel)}</strong>
          </div>
          {claim.status === 'resolved' && claim.approvedAmount ? (
            <div>
              <span className="receipt-label">{t('receipt.approved')}</span>
              <strong className="tnum">{formatDzd(claim.approvedAmount, language, dzdLabel)}</strong>
            </div>
          ) : null}
        </section>

        {claim.status === 'refused' && claim.refusalReason ? (
          <section className="receipt-refusal">
            <span className="receipt-label">{t('receipt.refused')}</span>
            <p>{claim.refusalReason}</p>
          </section>
        ) : null}

        <section className="receipt-photos-line">
          <span className="receipt-label">{t('receipt.photos')}</span>
          <strong className="tnum">{claim.photos.length}</strong>
        </section>

        <footer className="receipt-footer">
          <div>
            <span className="receipt-label">{t('receipt.verifyHint')}</span>
            <strong className="mono receipt-url">{verifyLink}</strong>
            <p className="receipt-note">{t('receipt.pageNote')}</p>
          </div>
          <div className="receipt-issued">
            <span>{t('receipt.verifiedBy')}</span>
            <span className="tnum">{formatDate(new Date().toISOString(), language)}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
