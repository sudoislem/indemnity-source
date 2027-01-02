import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Autocomplete, Button, Pagination, Select, Skeleton } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconEdit,
  IconFileDescription,
  IconPlus,
  IconPrinter,
  IconQrcode,
  IconSearch,
  IconSend
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import QrModal from '../../components/QrModal';
import CitizenClaimDrawer from '../../components/CitizenClaimDrawer';
import { api, errorMessageKey } from '../../lib/api';
import { autocompleteFilter } from '../../lib/search';
import { formatCoordinates, formatCurrency, formatDate, formatRelativeTime, localizedName } from '../../lib/format';

export default function MyClaims() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 6, total: 0, pages: 1 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [codeSuggestions, setCodeSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [qrCode, setQrCode] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [drawerOpened, setDrawerOpened] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    api.get('/api/claims/mine?page=1&pageSize=20')
      .then((data) => {
        if (!active) {
          return;
        }
        const codes = (data.items || []).map((claim) => claim.claimCode).filter(Boolean);
        setCodeSuggestions((current) => [...new Set([...current, ...codes])]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('pageSize', '6');
    if (statusFilter) params.set('status', statusFilter);
    if (search) params.set('search', search);
    api.get(`/api/claims/mine?${params.toString()}`)
      .then((data) => {
        if (!active) {
          return;
        }
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, pageSize: 6, total: 0, pages: 1 });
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
  }, [page, statusFilter, search, reloadKey, t]);

  const openDrawer = (claimId) => {
    setSelectedId(claimId);
    setDetail(null);
    setDetailLoading(true);
    setDrawerOpened(true);
    api.get(`/api/claims/${claimId}`)
      .then((data) => {
        setDetail(data.claim);
      })
      .catch((err) => {
        setError(t(errorMessageKey(err)));
      })
      .finally(() => {
        setDetailLoading(false);
      });
  };

  const handleAppealUpdated = (updatedClaim) => {
    setDetail(updatedClaim);
    setReloadKey((value) => value + 1);
  };

  const statusData = [
    { value: '', label: t('status.all') },
    { value: 'queued', label: t('status.queued') },
    { value: 'resolved', label: t('status.resolved') },
    { value: 'refused', label: t('status.refused') }
  ];
  const hasFilters = Boolean(statusFilter || search);
  const currencyLabel = t('common.currency');

  const clearFilters = () => {
    setStatusFilter('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="page-narrow">
      <header className="page-head page-head-row">
        <div>
          <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.portal')}</span>
          <h1>{t('portal.title')}</h1>
          <p>{t('portal.subtitle')}</p>
        </div>
        <Button
          component={Link}
          to="/portal/new"
          color="indemnity"
          size="md"
          leftSection={<IconPlus size={18} aria-hidden="true" />}
          className="page-head-action"
        >
          {t('claim.newClaim')}
        </Button>
      </header>

      <div className="list-toolbar">
        <Autocomplete
          value={searchInput}
          onChange={setSearchInput}
          onOptionSubmit={(value) => {
            setSearchInput(value);
            setSearch(value.trim());
            setPage(1);
          }}
          data={codeSuggestions}
          filter={autocompleteFilter}
          maxDropdownHeight={280}
          placeholder={t('portal.searchPlaceholder')}
          aria-label={t('portal.searchPlaceholder')}
          leftSection={<IconSearch size={17} stroke={1.6} aria-hidden="true" />}
          className="toolbar-search"
        />
        <Select
          value={statusFilter}
          onChange={(value) => {
            setStatusFilter(value || '');
            setPage(1);
          }}
          data={statusData}
          placeholder={t('portal.filterStatus')}
          aria-label={t('portal.filterStatus')}
          className="toolbar-select"
          allowDeselect={false}
        />
      </div>

      {error ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert" mb="lg">
          {error}
          <Button size="xs" variant="subtle" color="orange" ml="sm" onClick={() => setReloadKey((value) => value + 1)}>
            {t('common.retry')}
          </Button>
        </Alert>
      ) : null}

      {loading ? (
        <div className="claim-list" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div className="claim-card" key={item}>
              <Skeleton height={22} width="30%" mb="md" />
              <Skeleton height={40} width="45%" mb="md" />
              <Skeleton height={14} width="70%" mb="xs" />
              <Skeleton height={14} width="50%" />
            </div>
          ))}
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={IconSearch}
            title={t('portal.emptyFilteredTitle')}
            text={t('portal.emptyFilteredText')}
            action={<Button variant="default" onClick={clearFilters}>{t('common.clear')}</Button>}
          />
        ) : (
          <EmptyState
            icon={IconFileDescription}
            title={t('portal.emptyTitle')}
            text={t('portal.emptyText')}
            action={(
              <Button component={Link} to="/portal/new" color="indemnity" leftSection={<IconPlus size={17} aria-hidden="true" />}>
                {t('claim.newClaim')}
              </Button>
            )}
          />
        )
      ) : null}

      {!loading && items.length > 0 ? (
        <>
          <div className="claim-list">
            {items.map((claim) => (
              <article className="claim-card" key={claim.id}>
                <div className="claim-card-top">
                  <div className="claim-code-wrap">
                    <span className="detail-label">{t('portal.code')}</span>
                    <span className="claim-code mono tnum">{claim.claimCode}</span>
                  </div>
                  <StatusBadge status={claim.status} />
                </div>
                <div className="claim-card-main">
                  <div className="claim-amount-block">
                    <span className="detail-label">{t('portal.requested')}</span>
                    <div className="claim-amount tnum">{formatCurrency(claim.requestedAmount, language, currencyLabel)}</div>
                    {claim.status === 'resolved' && claim.approvedAmount ? (
                      <span className="detail-approved tnum">
                        {t('portal.approved')}: {formatCurrency(claim.approvedAmount, language, currencyLabel)}
                      </span>
                    ) : null}
                  </div>
                  <div className="claim-meta">
                    <span>{t(`categories.${claim.category}`)}</span>
                    <span>{localizedName(claim.wilaya, language)} · {localizedName(claim.commune, language)}</span>
                    <span className="tnum">
                      {t('portal.submitted')} {formatDate(claim.createdAt, language)}
                      {claim.createdAt ? <span className="claim-relative"> · {formatRelativeTime(claim.createdAt, language)}</span> : null}
                    </span>
                    {claim.location ? <span className="mono tnum claim-coords">{formatCoordinates(claim.location)}</span> : null}
                  </div>
                </div>
                {claim.status === 'refused' && claim.refusalReason ? (
                  <div className="refusal-box claim-refusal">
                    <strong>{t('portal.refusalReason')}</strong>
                    <p>{claim.refusalReason}</p>
                  </div>
                ) : null}
                <div className="claim-card-actions">
                  <Button
                    size="xs"
                    variant="subtle"
                    color="indemnity"
                    onClick={() => openDrawer(claim.id)}
                    leftSection={<IconArrowRight size={15} aria-hidden="true" className="directional-arrow" />}
                  >
                    {t('portal.viewDetails')}
                  </Button>
                  {claim.status === 'queued' ? (
                    <Button
                      component={Link}
                      to={`/portal/claims/${claim.id}/edit`}
                      size="xs"
                      variant="default"
                      leftSection={<IconEdit size={15} aria-hidden="true" />}
                    >
                      {t('portal.edit')}
                    </Button>
                  ) : null}
                  {claim.status === 'refused' ? (
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => openDrawer(claim.id)}
                      leftSection={<IconSend size={15} aria-hidden="true" />}
                    >
                      {t('portal.appeal')}
                    </Button>
                  ) : null}
                  <span className="claim-actions-spacer" />
                  <Button
                    size="xs"
                    variant="default"
                    onClick={() => setQrCode(claim.claimCode)}
                    leftSection={<IconQrcode size={15} aria-hidden="true" />}
                  >
                    {t('portal.qr')}
                  </Button>
                  <Button
                    component={Link}
                    to={`/portal/claims/${claim.id}/receipt`}
                    target="_blank"
                    size="xs"
                    variant="default"
                    leftSection={<IconPrinter size={15} aria-hidden="true" />}
                  >
                    {t('portal.receipt')}
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {pagination.pages > 1 ? (
            <div className="pagination-row">
              <Pagination total={pagination.pages} value={pagination.page} onChange={setPage} color="indemnity" />
              <span className="pagination-info tnum">
                {t('common.page')} {pagination.page} {t('common.of')} {pagination.pages}
              </span>
            </div>
          ) : null}
        </>
      ) : null}

      <QrModal opened={Boolean(qrCode)} onClose={() => setQrCode('')} claimCode={qrCode} />
      <CitizenClaimDrawer
        opened={drawerOpened}
        onClose={() => setDrawerOpened(false)}
        claim={detail}
        loading={detailLoading}
        onUpdated={handleAppealUpdated}
        onQr={(code) => setQrCode(code)}
      />
    </div>
  );
}
