import { useEffect, useState } from 'react';
import { Alert, Button, Loader } from '@mantine/core';
import { IconAlertTriangle, IconMap2 } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import StaffClaimsMap from '../../components/StaffClaimsMap';
import ClaimDetailDrawer from '../../components/ClaimDetailDrawer';
import EmptyState from '../../components/EmptyState';
import { api, errorMessageKey } from '../../lib/api';

export default function StaffMap() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const [data, setData] = useState({ type: 'FeatureCollection', features: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [activeClaimId, setActiveClaimId] = useState('');
  const [drawerOpened, setDrawerOpened] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/api/staff/map')
      .then((geojson) => {
        if (active) {
          setData(geojson || { type: 'FeatureCollection', features: [] });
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
  }, [reloadKey, t]);

  const features = data.features || [];

  return (
    <div>
      <header className="page-head">
        <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.map')}</span>
        <h1>{t('staff.mapTitle')}</h1>
        <p>{t('staff.mapSubtitle')}</p>
      </header>

      {error ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert" mb="lg">
          {error}
          <Button size="xs" variant="subtle" color="orange" ml="sm" onClick={() => setReloadKey((value) => value + 1)}>
            {t('common.retry')}
          </Button>
        </Alert>
      ) : null}

      <div className="map-legend" aria-label={t('staff.mapTitle')}>
        <span><i className="legend-dot dot-queued" aria-hidden="true" />{t('staff.mapLegendQueued')}</span>
        <span><i className="legend-dot dot-resolved" aria-hidden="true" />{t('staff.mapLegendResolved')}</span>
        <span><i className="legend-dot dot-refused" aria-hidden="true" />{t('staff.mapLegendRefused')}</span>
        <span className="map-count mono tnum">{features.length}</span>
      </div>

      <div className="staff-map-wrap">
        <StaffClaimsMap
          data={data}
          language={language}
          onSelect={(claimId) => {
            setActiveClaimId(claimId);
            setDrawerOpened(true);
          }}
        />
        {loading ? (
          <div className="map-overlay" role="status">
            <Loader color="indemnity" size="sm" />
            <span>{t('staff.mapLoading')}</span>
          </div>
        ) : null}
        {!loading && !error && features.length === 0 ? (
          <div className="map-overlay map-overlay-solid">
            <EmptyState icon={IconMap2} title={t('staff.mapEmptyTitle')} text={t('staff.mapEmptyText')} compact />
          </div>
        ) : null}
      </div>

      <ClaimDetailDrawer
        claimId={activeClaimId}
        opened={drawerOpened}
        onClose={() => setDrawerOpened(false)}
        onChanged={() => setReloadKey((value) => value + 1)}
        onOpenClaim={(claimId) => setActiveClaimId(claimId)}
      />
    </div>
  );
}
