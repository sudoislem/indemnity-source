import { useEffect, useState } from 'react';
import { Alert, Autocomplete, Button, Pagination, Select, Skeleton, Table, TextInput } from '@mantine/core';
import { IconAlertTriangle, IconHistory, IconSearch } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/EmptyState';
import { api, errorMessageKey } from '../../lib/api';
import { autocompleteFilter } from '../../lib/search';
import { formatDateTime } from '../../lib/format';

export default function StaffAudit() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, pages: 1 });
  const [actionOptions, setActionOptions] = useState([]);
  const [page, setPage] = useState(1);
  const [actorInput, setActorInput] = useState('');
  const [actor, setActor] = useState('');
  const [actorSuggestions, setActorSuggestions] = useState<string[]>([]);
  const [action, setAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActor(actorInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [actorInput]);

  useEffect(() => {
    let active = true;
    api.get('/api/super-admin/audit?page=1&pageSize=50')
      .then((data) => {
        if (!active) {
          return;
        }
        const actors = (data.items || []).map((entry) => entry.actorEmail).filter(Boolean);
        setActorSuggestions((current) => [...new Set([...current, ...actors])]);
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
    params.set('pageSize', '15');
    if (actor) params.set('actor', actor);
    if (action) params.set('action', action);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    api.get(`/api/super-admin/audit?${params.toString()}`)
      .then((data) => {
        if (!active) {
          return;
        }
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, pageSize: 15, total: 0, pages: 1 });
        if (Array.isArray(data.actions)) {
          setActionOptions(data.actions);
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
  }, [page, actor, action, dateFrom, dateTo, reloadKey, t]);

  const hasFilters = Boolean(actor || action || dateFrom || dateTo);
  const clearFilters = () => {
    setActorInput('');
    setActor('');
    setAction('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const actionData = actionOptions.map((value) => ({ value, label: value }));

  const metadataText = (metadata) => {
    if (!metadata || typeof metadata !== 'object') {
      return '';
    }
    return Object.entries(metadata)
      .filter(([, value]) => value !== '' && value !== null && value !== undefined)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(' · ');
  };

  return (
    <div>
      <header className="page-head">
        <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.audit')}</span>
        <h1>{t('staff.auditTitle')}</h1>
        <p>{t('staff.auditSubtitle')}</p>
      </header>

      <div className="filters-panel filters-panel-audit">
        <Autocomplete
          value={actorInput}
          onChange={setActorInput}
          onOptionSubmit={(value) => {
            setActorInput(value);
            setActor(value.trim());
            setPage(1);
          }}
          data={actorSuggestions}
          filter={autocompleteFilter}
          maxDropdownHeight={280}
          placeholder={t('staff.actorPlaceholder')}
          aria-label={t('staff.actorPlaceholder')}
          leftSection={<IconSearch size={17} stroke={1.6} aria-hidden="true" />}
          className="filter-search"
        />
        <Select
          value={action || null}
          onChange={(value) => {
            setAction(value || '');
            setPage(1);
          }}
          data={actionData}
          placeholder={t('staff.allActions')}
          aria-label={t('staff.action')}
          clearable
          searchable
        />
        <TextInput
          type="date"
          placeholder={t('staff.dateFrom')}
          value={dateFrom}
          onChange={(event) => {
            setDateFrom(event.currentTarget.value);
            setPage(1);
          }}
          aria-label={t('staff.dateFrom')}
          className="tnum filter-date"
          classNames={{ input: dateFrom ? 'date-input has-value' : 'date-input' }}
        />
        <TextInput
          type="date"
          placeholder={t('staff.dateTo')}
          value={dateTo}
          onChange={(event) => {
            setDateTo(event.currentTarget.value);
            setPage(1);
          }}
          aria-label={t('staff.dateTo')}
          className="tnum filter-date"
          classNames={{ input: dateTo ? 'date-input has-value' : 'date-input' }}
        />
        <Button variant="default" onClick={clearFilters} disabled={!hasFilters}>{t('common.clear')}</Button>
      </div>

      <div className="list-summary-row">
        <span className="list-summary tnum">{pagination.total}</span>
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
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} height={42} radius="sm" />
          ))}
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={IconHistory}
          title={t('common.noResults')}
          text={t('staff.noLogs')}
          action={hasFilters ? <Button variant="default" onClick={clearFilters}>{t('common.clear')}</Button> : null}
        />
      ) : null}

      {!loading && items.length > 0 ? (
        <>
          <div className="table-wrap">
            <Table className="data-table audit-table" miw={980}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('staff.when')}</Table.Th>
                  <Table.Th>{t('staff.actor')}</Table.Th>
                  <Table.Th>{t('staff.action')}</Table.Th>
                  <Table.Th>{t('staff.target')}</Table.Th>
                  <Table.Th>{t('staff.metadata')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((entry) => (
                  <Table.Tr key={entry.id}>
                    <Table.Td><span className="tnum audit-when">{formatDateTime(entry.createdAt, language)}</span></Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span>{entry.actorEmail}</span>
                        <span className="muted-text mono">{entry.actorRole}</span>
                      </div>
                    </Table.Td>
                    <Table.Td><span className="action-badge mono">{entry.action}</span></Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span>{entry.targetLabel || '—'}</span>
                        <span className="muted-text">{entry.targetType}</span>
                      </div>
                    </Table.Td>
                    <Table.Td><span className="audit-meta mono">{metadataText(entry.metadata) || '—'}</span></Table.Td>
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
    </div>
  );
}
