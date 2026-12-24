import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Skeleton } from '@mantine/core';
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import ClaimForm from '../../components/ClaimForm';
import StatusBadge from '../../components/StatusBadge';
import { api, errorMessageKey } from '../../lib/api';

export default function EditClaim() {
  const { t } = useTranslation();
  const { claimId } = useParams();
  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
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

  if (loading) {
    return (
      <div className="page-narrow" aria-busy="true">
        <Skeleton height={20} width={130} mb="md" />
        <Skeleton height={44} width="55%" mb="sm" />
        <Skeleton height={16} width="40%" mb="xl" />
        <Skeleton height={380} radius="lg" />
      </div>
    );
  }

  if (error || !claim) {
    return (
      <div className="page-narrow">
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
          {error || t('errors.NOT_FOUND')}
        </Alert>
        <Button component={Link} to="/portal/claims" variant="default" mt="md" leftSection={<IconArrowLeft size={17} aria-hidden="true" className="directional-arrow" />}>
          {t('claim.backToClaims')}
        </Button>
      </div>
    );
  }

  if (claim.status !== 'queued') {
    return (
      <div className="page-narrow">
        <div className="notice-panel">
          <span className="eyebrow-pill"><StatusBadge status={claim.status} /></span>
          <h1>{t('claim.editNotAllowedTitle')}</h1>
          <p>{t('claim.editNotAllowedText')}</p>
          {claim.status === 'refused' && claim.refusalReason ? (
            <div className="refusal-box">
              <strong>{t('portal.refusalReason')}</strong>
              <p>{claim.refusalReason}</p>
            </div>
          ) : null}
          <Button component={Link} to="/portal/claims" color="indemnity" leftSection={<IconArrowLeft size={17} aria-hidden="true" className="directional-arrow" />}>
            {t('claim.backToClaims')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-narrow">
      <header className="page-head">
        <span className="eyebrow-pill"><span className="mono tnum">{claim.claimCode}</span></span>
        <h1>{t('claim.editTitle')}</h1>
        <p>{t('claim.editSubtitle')}</p>
      </header>
      <ClaimForm mode="edit" claim={claim} />
    </div>
  );
}
