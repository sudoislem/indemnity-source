import { useEffect, useState } from 'react';
import { Alert, Autocomplete, Button, Pagination, Select, Skeleton, Table, TextInput } from '@mantine/core';
import { IconAlertTriangle, IconArrowRight, IconFileDescription, IconSearch } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import StaffClaimDrawer from '../../components/StaffClaimDrawer';
import { api, errorMessageKey } from '../../lib/api';
import { autocompleteFilter } from '../../lib/search';
import { formatDate, formatCurrency, formatRelativeTime, localizedName } from '../../lib/format';
import { wilayas } from '../../data/wilayas';

const CATEGORY_VALUES = ['orchards_crops', 'livestock', 'structures', 'equipment', 'vehicles', 'other'];

export default function StaffClaims() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, pages: 1 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [codeSuggestions, setCodeSuggestions] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [wilayaCode, setWilayaCode] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [activeClaimId, setActiveClaimId] = useState('');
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
    api.get('/api/staff/claims?page=1&pageSize=50')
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
    params.set('pageSize', '10');
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    if (category) params.set('category', category);
    if (wilayaCode) params.set('wilayaCode', wilayaCode);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    api.get(`/api/staff/claims?${params.toString()}`)
      .then((data) => {
        if (!active) {
          return;
        }
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, pageSize: 10, total: 0, pages: 1 });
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
  }, [page, search, status, category, wilayaCode, dateFrom, dateTo, reloadKey, t]);

  const openClaim = (claimId) => {
    setActiveClaimId(claimId);
    setDrawerOpened(true);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setCategory('');
    setWilayaCode('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasFilters = Boolean(search || status || category || wilayaCode || dateFrom || dateTo);
  const currencyLabel = t('common.currency');

  const statusData = [
    { value: 'queued', label: t('status.queued') },
    { value: 'resolved', label: t('status.resolved') },
    { value: 'refused', label: t('status.refused') }
  ];
  const categoryData = CATEGORY_VALUES.map((value) => ({ value, label: t(`categories.${value}`) }));
  const wilayaData = wilayas.map((wilaya) => ({
    value: wilaya.code,
    label: `${wilaya.code} — ${localizedName(wilaya.name, language)}`
  }));

  return (
    <div>
      <header className="page-head">
        <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.staff')}</span>
        <h1>{t('staff.claimsTitle')}</h1>
        <p>{t('staff.claimsSubtitle')}</p>
      </header>

      <div className="filters-panel">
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
          placeholder={t('staff.searchPlaceholder')}
          aria-label={t('staff.searchPlaceholder')}
          leftSection={<IconSearch size={17} stroke={1.6} aria-hidden="true" />}
          className="filter-search"
        />
        <Select
          value={status || null}
          onChange={(value) => {
            setStatus(value || '');
            setPage(1);
          }}
          data={statusData}
          placeholder={t('status.all')}
          aria-label={t('portal.filterStatus')}
          clearable
        />
        <Select
          value={category || null}
          onChange={(value) => {
            setCategory(value || '');
            setPage(1);
          }}
          data={categoryData}
          placeholder={t('categories.all')}
          aria-label={t('categories.all')}
          clearable
          searchable
        />
        <Select
          value={wilayaCode || null}
          onChange={(value) => {
            setWilayaCode(value || '');
            setPage(1);
          }}
          data={wilayaData}
          placeholder={t('staff.allWilayas')}
          aria-label={t('staff.allWilayas')}
          clearable
          searchable
        />
        <TextInput
          type="date"
          value={dateFrom}
          onChange={(event) => {
            setDateFrom(event.currentTarget.value);
            setPage(1);
          }}
          aria-label={t('staff.dateFrom')}
          placeholder={t('staff.dateFrom')}
          className="tnum filter-date"
          classNames={{ input: dateFrom ? 'date-input has-value' : 'date-input' }}
        />
        <TextInput
          type="date"
          value={dateTo}
          onChange={(event) => {
            setDateTo(event.currentTarget.value);
            setPage(1);
          }}
          aria-label={t('staff.dateTo')}
          placeholder={t('staff.dateTo')}
          className="tnum filter-date"
          classNames={{ input: dateTo ? 'date-input has-value' : 'date-input' }}
        />
        <Button variant="default" onClick={resetFilters} disabled={!hasFilters}>
          {t('common.clear')}
        </Button>
      </div>

      <div className="list-summary-row">
        <span className="list-summary tnum">{t('staff.resultsCount', { total: pagination.total })}</span>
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
        <div className="table-skeleton" aria-busy="true">
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} height={46} radius="sm" />
          ))}
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={IconFileDescription}
          title={t('common.noResults')}
          text={hasFilters ? t('portal.emptyFilteredText') : t('staff.claimsSubtitle')}
          action={hasFilters ? <Button variant="default" onClick={resetFilters}>{t('common.clear')}</Button> : null}
        />
      ) : null}

      {!loading && items.length > 0 ? (
        <>
          <div className="table-wrap">
            <Table className="data-table" miw={940}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('portal.code')}</Table.Th>
                  <Table.Th>{t('staff.citizen')}</Table.Th>
                  <Table.Th>{t('staff.location')}</Table.Th>
                  <Table.Th>{t('receipt.category')}</Table.Th>
                  <Table.Th>{t('portal.requested')}</Table.Th>
                  <Table.Th>{t('verify.status')}</Table.Th>
                  <Table.Th>{t('portal.submitted')}</Table.Th>
                  <Table.Th aria-label={t('common.actions')} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((claim) => (
                  <Table.Tr key={claim.id}>
                    <Table.Td><span className="mono tnum table-code">{claim.claimCode}</span></Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span>{claim.citizen?.firstName} {claim.citizen?.lastName}</span>
                        <span className="muted-text">{claim.citizen?.email}</span>
                      </div>
                    </Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span>{localizedName(claim.wilaya, language)}</span>
                        <span className="muted-text">{localizedName(claim.commune, language)}</span>
                      </div>
                    </Table.Td>
                    <Table.Td>{t(`categories.${claim.category}`)}</Table.Td>
                    <Table.Td><span className="tnum">{formatCurrency(claim.requestedAmount, language, currencyLabel)}</span></Table.Td>
                    <Table.Td><StatusBadge status={claim.status} size="sm" /></Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span className="tnum">{formatDate(claim.createdAt, language)}</span>
                        <span className="muted-text tnum">{formatRelativeTime(claim.createdAt, language)}</span>
                      </div>
                    </Table.Td>
                    <Table.Td>
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() => openClaim(claim.id)}
                        rightSection={<IconArrowRight size={14} aria-hidden="true" className="directional-arrow" />}
                        aria-label={`${t('common.viewDetails')} ${claim.claimCode}`}
                      >
                        {t('common.viewDetails')}
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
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

      <StaffClaimDrawer
        claimId={activeClaimId}
        opened={drawerOpened}
        onClose={() => setDrawerOpened(false)}
        onChanged={() => setReloadKey((value) => value + 1)}
        onOpenClaim={(claimId) => setActiveClaimId(claimId)}
      />
    </div>
  );
}
