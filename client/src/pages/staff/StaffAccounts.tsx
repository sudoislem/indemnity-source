import { useEffect, useMemo, useState } from 'react';
import type { FieldErrors } from '../../types';
import {
  Alert,
  Autocomplete,
  Button,
  CopyButton,
  Modal,
  Pagination,
  PasswordInput,
  Select,
  Skeleton,
  Table,
  TextInput
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconKey,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUserCheck,
  IconUserOff,
  IconUsers
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/EmptyState';
import { api, errorMessageKey } from '../../lib/api';
import { autocompleteFilter } from '../../lib/search';
import { formatDate, localizedName } from '../../lib/format';
import { normalizePhone, validateAccountForm, isStrongPassword } from '../../lib/validators';
import { communeOptions, wilayaOptions } from '../../data/wilayas';

const EMPTY_CREATE = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  wilayaCode: '',
  communeCode: '',
  username: '',
  password: ''
};

function maxBirthDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
}

export default function StaffAccounts({ mode = 'citizens' }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const isCitizens = mode === 'citizens';
  const basePath = isCitizens ? '/api/staff/citizens' : '/api/super-admin/employees';

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 8, total: 0, pages: 1 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [accountSuggestions, setAccountSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [rowBusy, setRowBusy] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [createErrors, setCreateErrors] = useState<FieldErrors>({});
  const [createBanner, setCreateBanner] = useState('');
  const [createBusy, setCreateBusy] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ displayName: '', username: '' });
  const [editErrors, setEditErrors] = useState<FieldErrors>({});
  const [editBanner, setEditBanner] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [resetInfo, setResetInfo] = useState(null);
  const [resetAccount, setResetAccount] = useState(null);
  const [resetMode, setResetMode] = useState('password');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetErrors, setResetErrors] = useState<FieldErrors>({});
  const [resetBanner, setResetBanner] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const maxDate = useMemo(() => maxBirthDate(), []);
  const wilayaData = useMemo(() => wilayaOptions(language), [language]);
  const communeData = useMemo(() => communeOptions(createForm.wilayaCode, language), [createForm.wilayaCode, language]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    api.get(`${basePath}?page=1&pageSize=50`)
      .then((data) => {
        if (!active) {
          return;
        }
        const values: string[] = [];
        (data.items || []).forEach((account) => {
          [account.displayName, account.email, account.username, account.phone].forEach((value) => {
            if (value && !values.includes(String(value))) {
              values.push(String(value));
            }
          });
        });
        setAccountSuggestions(values);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [basePath, reloadKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('pageSize', '8');
    if (search) params.set('search', search);
    api.get(`${basePath}?${params.toString()}`)
      .then((data) => {
        if (!active) {
          return;
        }
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, pageSize: 8, total: 0, pages: 1 });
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
  }, [basePath, page, search, reloadKey, t]);

  const reload = () => setReloadKey((value) => value + 1);

  const openCreate = () => {
    setCreateForm(EMPTY_CREATE);
    setCreateErrors({});
    setCreateBanner('');
    setCreateOpen(true);
  };

  const updateCreate = (field, value) => {
    setCreateForm((current) => ({ ...current, [field]: value }));
    setCreateErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleCreateWilaya = (value) => {
    setCreateForm((current) => ({ ...current, wilayaCode: value || '', communeCode: '' }));
    setCreateErrors((current) => {
      const next = { ...current };
      delete next.wilayaCode;
      delete next.communeCode;
      return next;
    });
  };

  const createAccount = async (event) => {
    event.preventDefault();
    if (createBusy) {
      return;
    }
    const errors = validateAccountForm(createForm, { requirePassword: true });
    setCreateErrors(errors);
    if (Object.keys(errors).length > 0) {
      setCreateBanner(t('claim.requiredFields'));
      return;
    }
    setCreateBusy(true);
    setCreateBanner('');
    try {
      const payload: Record<string, unknown> = {
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        email: createForm.email.trim().toLowerCase(),
        phone: normalizePhone(createForm.phone),
        dateOfBirth: createForm.dateOfBirth,
        wilayaCode: createForm.wilayaCode,
        communeCode: createForm.communeCode,
        password: createForm.password
      };
      if (createForm.username.trim()) {
        payload.username = createForm.username.trim().toLowerCase();
      }
      await api.post(basePath, payload);
      setCreateOpen(false);
      notifications.show({ color: 'indemnity', message: t('staff.created'), autoClose: 4000 });
      reload();
    } catch (err) {
      setCreateBanner(t(errorMessageKey(err)));
      if (err.code === 'VALIDATION_ERROR' && err.details) {
        setCreateErrors((current) => ({ ...current, ...err.details }));
      }
      if (err.code === 'USERNAME_TAKEN') {
        setCreateErrors((current) => ({ ...current, username: 'username' }));
      }
      if (err.code === 'EMAIL_IN_USE') {
        setCreateErrors((current) => ({ ...current, email: 'email' }));
      }
      if (err.code === 'UNDERAGE') {
        setCreateErrors((current) => ({ ...current, dateOfBirth: 'dateOfBirth' }));
      }
    } finally {
      setCreateBusy(false);
    }
  };

  const openEdit = (account) => {
    setEditTarget(account);
    setEditForm({ displayName: account.displayName || '', username: account.username || '' });
    setEditErrors({});
    setEditBanner('');
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (editBusy || !editTarget) {
      return;
    }
    const errors: FieldErrors = {};
    if (editForm.displayName.trim().length < 2) errors.displayName = 'displayName';
    if (!/^[a-z0-9._]{3,24}$/.test(editForm.username.trim().toLowerCase())) errors.username = 'username';
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setEditBusy(true);
    setEditBanner('');
    try {
      const data = await api.patch(`${basePath}/${editTarget.uid}`, {
        displayName: editForm.displayName.trim(),
        username: editForm.username.trim().toLowerCase()
      });
      setItems((current) => current.map((item) => (item.uid === editTarget.uid ? data.account : item)));
      setEditTarget(null);
      notifications.show({ color: 'indemnity', message: t('staff.updated'), autoClose: 4000 });
    } catch (err) {
      setEditBanner(t(errorMessageKey(err)));
      if (err.code === 'VALIDATION_ERROR' && err.details) {
        setEditErrors((current) => ({ ...current, ...err.details }));
      }
      if (err.code === 'USERNAME_TAKEN') {
        setEditErrors((current) => ({ ...current, username: 'username' }));
      }
    } finally {
      setEditBusy(false);
    }
  };

  const toggleDisabled = async (account) => {
    if (rowBusy) {
      return;
    }
    setRowBusy(account.uid);
    try {
      const action = account.disabled ? 'enable' : 'disable';
      const data = await api.post(`${basePath}/${account.uid}/${action}`, {});
      setItems((current) => current.map((item) => (item.uid === account.uid ? data.account : item)));
      notifications.show({
        color: account.disabled ? 'indemnity' : 'orange',
        message: account.disabled ? t('staff.enabledDone') : t('staff.disabledDone'),
        autoClose: 4000
      });
    } catch (err) {
      notifications.show({ color: 'orange', message: t(errorMessageKey(err)), autoClose: 5000 });
    } finally {
      setRowBusy('');
    }
  };

  const openReset = (account) => {
    setResetAccount(account);
    setResetMode('password');
    setResetPassword('');
    setResetConfirm('');
    setResetErrors({});
    setResetBanner('');
    setResetInfo(null);
  };

  const submitSetPassword = async (event) => {
    event.preventDefault();
    if (!resetAccount || resetBusy) {
      return;
    }
    const errors: FieldErrors = {};
    if (!isStrongPassword(resetPassword)) {
      errors.password = 'newPassword';
    }
    if (resetPassword !== resetConfirm) {
      errors.confirm = 'confirmPassword';
    }
    setResetErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setResetBusy(true);
    setResetBanner('');
    try {
      await api.post(`${basePath}/${resetAccount.uid}/set-password`, { password: resetPassword });
      notifications.show({ color: 'indemnity', message: t('staff.passwordUpdated'), autoClose: 4000 });
      setResetBusy(false);
      setTimeout(() => setResetAccount(null), 0);
      reload();
    } catch (err) {
      setResetBanner(t(errorMessageKey(err)));
    } finally {
      setResetBusy(false);
    }
  };

  const sendReset = async () => {
    if (!resetAccount || resetBusy) {
      return;
    }
    setResetBusy(true);
    setResetBanner('');
    try {
      const data = await api.post(`${basePath}/${resetAccount.uid}/reset-password`, {});
      setResetMode('link');
      setResetInfo({ email: resetAccount.email, emailSent: data.emailSent, resetLink: data.resetLink });
    } catch (err) {
      setResetBanner(t(errorMessageKey(err)));
    } finally {
      setResetBusy(false);
    }
  };

  const deleteAccount = async () => {
    if (!deleteTarget || deleteBusy) {
      return;
    }
    setDeleteBusy(true);
    try {
      await api.delete(`${basePath}/${deleteTarget.uid}`);
      setDeleteTarget(null);
      notifications.show({ color: 'indemnity', message: t('staff.deletedDone'), autoClose: 4000 });
      if (items.length === 1 && page > 1) {
        setPage((value) => value - 1);
      } else {
        reload();
      }
    } catch (err) {
      notifications.show({ color: 'orange', message: t(errorMessageKey(err)), autoClose: 5000 });
    } finally {
      setDeleteBusy(false);
    }
  };

  const title = isCitizens ? t('staff.citizensTitle') : t('staff.employeesTitle');
  const subtitle = isCitizens ? t('staff.citizensSubtitle') : t('staff.employeesSubtitle');
  const addLabel = isCitizens ? t('staff.addCitizen') : t('staff.addEmployee');

  return (
    <div>
      <header className="page-head page-head-row">
        <div>
          <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.staff')}</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <Button color="indemnity" leftSection={<IconPlus size={18} aria-hidden="true" />} onClick={openCreate} className="page-head-action">
          {addLabel}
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
          data={accountSuggestions}
          filter={autocompleteFilter}
          maxDropdownHeight={280}
          placeholder={t('staff.searchPlaceholder')}
          aria-label={t('staff.searchPlaceholder')}
          leftSection={<IconSearch size={17} stroke={1.6} aria-hidden="true" />}
          className="toolbar-search"
        />
        <span className="list-summary tnum">{pagination.total}</span>
      </div>

      {error ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert" mb="lg">
          {error}
          <Button size="xs" variant="subtle" color="orange" ml="sm" onClick={reload}>{t('common.retry')}</Button>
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
          icon={IconUsers}
          title={t('common.noResults')}
          text={search ? t('portal.emptyFilteredText') : subtitle}
          action={<Button color="indemnity" leftSection={<IconPlus size={17} aria-hidden="true" />} onClick={openCreate}>{addLabel}</Button>}
        />
      ) : null}

      {!loading && items.length > 0 ? (
        <>
          <div className="table-wrap">
            <Table className="data-table" miw={1040}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('staff.account')}</Table.Th>
                  <Table.Th>{t('auth.email')}</Table.Th>
                  <Table.Th>{t('auth.phone')}</Table.Th>
                  <Table.Th>{t('auth.wilaya')}</Table.Th>
                  <Table.Th>{t('staff.statusLabel')}</Table.Th>
                  <Table.Th>{t('staff.joined')}</Table.Th>
                  <Table.Th aria-label={t('common.actions')} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((account) => (
                  <Table.Tr key={account.uid}>
                    <Table.Td>
                      <div className="table-person">
                        <span>{account.displayName}</span>
                        <span className="muted-text mono">@{account.username}</span>
                      </div>
                    </Table.Td>
                    <Table.Td>{account.email}</Table.Td>
                    <Table.Td><span className="mono tnum">{account.phone}</span></Table.Td>
                    <Table.Td>
                      <div className="table-person">
                        <span>{localizedName(account.wilaya, language)}</span>
                        <span className="muted-text">{localizedName(account.commune, language)}</span>
                      </div>
                    </Table.Td>
                    <Table.Td>
                      <span className={`account-status ${account.disabled ? 'is-disabled' : 'is-enabled'}`}>
                        {account.disabled ? t('common.disabled') : t('common.enabled')}
                      </span>
                    </Table.Td>
                    <Table.Td><span className="tnum">{formatDate(account.createdAt, language)}</span></Table.Td>
                    <Table.Td>
                      <div className="row-actions">
                        <Button size="compact-xs" variant="default" leftSection={<IconPencil size={13} aria-hidden="true" />} onClick={() => openEdit(account)}>
                          {t('common.edit')}
                        </Button>
                        <Button
                          size="compact-xs"
                          variant="default"
                          leftSection={<IconKey size={13} aria-hidden="true" />}
                          loading={rowBusy === account.uid}
                          onClick={() => openReset(account)}
                        >
                          {t('staff.resetPassword')}
                        </Button>
                        <Button
                          size="compact-xs"
                          variant="default"
                          color={account.disabled ? 'indemnity' : 'orange'}
                          leftSection={account.disabled ? <IconUserCheck size={13} aria-hidden="true" /> : <IconUserOff size={13} aria-hidden="true" />}
                          loading={rowBusy === account.uid}
                          onClick={() => toggleDisabled(account)}
                        >
                          {account.disabled ? t('staff.enable') : t('staff.disable')}
                        </Button>
                        <Button
                          size="compact-xs"
                          variant="subtle"
                          color="orange"
                          leftSection={<IconTrash size={13} aria-hidden="true" />}
                          onClick={() => setDeleteTarget(account)}
                        >
                          {t('staff.delete')}
                        </Button>
                      </div>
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

      <Modal opened={createOpen} onClose={() => setCreateOpen(false)} title={addLabel} size="lg">
        <form onSubmit={createAccount} noValidate className="form-stack">
          {createBanner ? (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
              {createBanner}
            </Alert>
          ) : null}
          <div className="form-grid-2">
            <TextInput
              label={t('auth.firstName')}
              placeholder={t('auth.firstNamePlaceholder')}
              value={createForm.firstName}
              onChange={(event) => updateCreate('firstName', event.currentTarget.value)}
              error={createErrors.firstName ? t(`errors.fields.${createErrors.firstName}`) : null}
              required
            />
            <TextInput
              label={t('auth.lastName')}
              placeholder={t('auth.lastNamePlaceholder')}
              value={createForm.lastName}
              onChange={(event) => updateCreate('lastName', event.currentTarget.value)}
              error={createErrors.lastName ? t(`errors.fields.${createErrors.lastName}`) : null}
              required
            />
          </div>
          <div className="form-grid-2">
            <TextInput
              label={t('auth.email')}
              placeholder={t('auth.emailPlaceholder')}
              type="email"
              value={createForm.email}
              onChange={(event) => updateCreate('email', event.currentTarget.value)}
              error={createErrors.email ? t(`errors.fields.${createErrors.email}`) : null}
              required
            />
            <TextInput
              label={t('auth.phone')}
              placeholder={t('auth.phonePlaceholder')}
              value={createForm.phone}
              onChange={(event) => updateCreate('phone', event.currentTarget.value)}
              error={createErrors.phone ? t(`errors.fields.${createErrors.phone}`) : null}
              required
            />
          </div>
          <div className="form-grid-2">
            <TextInput
              label={t('auth.dateOfBirth')}
              type="date"
              placeholder={t('auth.dateOfBirthPlaceholder')}
              max={maxDate}
              value={createForm.dateOfBirth}
              onChange={(event) => updateCreate('dateOfBirth', event.currentTarget.value)}
              error={createErrors.dateOfBirth ? t(`errors.fields.${createErrors.dateOfBirth}`) : null}
              classNames={{ input: createForm.dateOfBirth ? 'date-input has-value' : 'date-input' }}
              required
            />
            <TextInput
              label={`${t('staff.username')} (${t('common.optional')})`}
              value={createForm.username}
              onChange={(event) => updateCreate('username', event.currentTarget.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
              error={createErrors.username ? t(`errors.fields.${createErrors.username}`) : null}
              placeholder={t('staff.usernamePlaceholder')}
            />
          </div>
          <div className="form-grid-2">
            <Select
              label={t('auth.wilaya')}
              placeholder={t('auth.wilayaPlaceholder')}
              data={wilayaData}
              value={createForm.wilayaCode || null}
              onChange={handleCreateWilaya}
              searchable
              error={createErrors.wilayaCode ? t(`errors.fields.${createErrors.wilayaCode}`) : null}
              nothingFoundMessage={t('common.noResults')}
              required
            />
            <Select
              label={t('auth.commune')}
              placeholder={createForm.wilayaCode ? t('auth.communePlaceholder') : t('auth.chooseWilayaFirst')}
              data={communeData}
              value={createForm.communeCode || null}
              onChange={(value) => updateCreate('communeCode', value || '')}
              searchable
              disabled={!createForm.wilayaCode}
              error={createErrors.communeCode ? t(`errors.fields.${createErrors.communeCode}`) : null}
              nothingFoundMessage={t('common.noResults')}
              required
            />
          </div>
          <PasswordInput
            label={t('staff.tempPassword')}
            placeholder={t('staff.newPasswordPlaceholder')}
            value={createForm.password}
            onChange={(event) => updateCreate('password', event.currentTarget.value)}
            error={createErrors.password ? t(`errors.fields.${createErrors.password}`) : null}
            description={t('staff.tempPasswordHint')}
            autoComplete="new-password"
            required
          />
          <div className="modal-actions">
            <Button type="button" variant="subtle" color="gray" onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" color="indemnity" loading={createBusy}>{t('staff.createButton')}</Button>
          </div>
        </form>
      </Modal>

      <Modal opened={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={t('staff.editAccount')} size="md">
        <form onSubmit={saveEdit} noValidate className="form-stack">
          {editBanner ? (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
              {editBanner}
            </Alert>
          ) : null}
          <TextInput
            label={t('staff.displayName')}
            placeholder={t('staff.displayNamePlaceholder')}
            value={editForm.displayName}
            onChange={(event) => setEditForm((current) => ({ ...current, displayName: event.currentTarget.value }))}
            error={editErrors.displayName ? t(`errors.fields.${editErrors.displayName}`) : null}
            required
          />
          <TextInput
            label={t('staff.username')}
            placeholder={t('staff.usernamePlaceholder')}
            value={editForm.username}
            onChange={(event) => setEditForm((current) => ({ ...current, username: event.currentTarget.value.toLowerCase().replace(/[^a-z0-9._]/g, '') }))}
            error={editErrors.username ? t(`errors.fields.${editErrors.username}`) : null}
            required
          />
          <div className="modal-actions">
            <Button type="button" variant="subtle" color="gray" onClick={() => setEditTarget(null)}>{t('common.cancel')}</Button>
            <Button type="submit" color="indemnity" loading={editBusy}>{t('staff.editButton')}</Button>
          </div>
        </form>
      </Modal>

      <Modal opened={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title={t('staff.deleteTitle')} size="md">
        <div className="modal-body-stack">
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-red" aria-hidden="true"><IconTrash size={22} stroke={1.6} /></span>
            <p>{t('staff.deleteConfirmText', { email: deleteTarget?.email || '' })}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={() => setDeleteTarget(null)}>{t('common.cancel')}</Button>
            <Button color="orange" loading={deleteBusy} onClick={deleteAccount}>{t('staff.delete')}</Button>
          </div>
        </div>
      </Modal>

      <Modal opened={Boolean(resetAccount)} onClose={() => { if (!resetBusy) { setResetAccount(null); } }} title={t('staff.resetTitle')} size="md" keepMounted>
        {resetAccount ? (
          <form onSubmit={submitSetPassword} noValidate className="form-stack">
            {resetBanner ? (
              <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                {resetBanner}
              </Alert>
            ) : null}
            {resetMode === 'password' ? (
              <>
                <p className="muted-text">
                  {t('staff.resetPrompt', { email: resetAccount.email })}
                </p>
                <PasswordInput
                  label={t('staff.newPassword')}
                  placeholder={t('staff.newPasswordPlaceholder')}
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.currentTarget.value)}
                  error={resetErrors.password ? t(`errors.fields.${resetErrors.password}`) : null}
                  autoComplete="new-password"
                  required
                />
                <PasswordInput
                  label={t('settings.confirmPassword')}
                  placeholder={t('staff.confirmPasswordPlaceholder')}
                  value={resetConfirm}
                  onChange={(event) => setResetConfirm(event.currentTarget.value)}
                  error={resetErrors.confirm ? t(`errors.fields.${resetErrors.confirm}`) : null}
                  autoComplete="new-password"
                  required
                />
                <div className="modal-actions">
                  <Button type="button" variant="subtle" color="gray" onClick={sendReset} loading={resetBusy} disabled={resetBusy}>
                    {t('staff.sendResetLink')}
                  </Button>
                  <Button type="submit" color="indemnity" loading={resetBusy}>
                    {t('staff.setPassword')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="modal-icon-row">
                  <span className="modal-icon modal-icon-accent" aria-hidden="true"><IconCheck size={22} stroke={1.6} /></span>
                  <p>{t('staff.resetSent', { email: resetInfo?.email || resetAccount.email })}</p>
                </div>
                {resetInfo?.resetLink ? (
                  <div className="reset-link-box">
                    <span className="detail-label">{t('staff.resetLink')}</span>
                    <code className="mono">{resetInfo.resetLink}</code>
                    <CopyButton value={resetInfo.resetLink} timeout={1600}>
                      {({ copied, copy }) => (
                        <Button
                          size="xs"
                          variant="light"
                          color="indemnity"
                          onClick={copy}
                          leftSection={copied ? <IconCheck size={14} aria-hidden="true" /> : <IconCopy size={14} aria-hidden="true" />}
                        >
                          {copied ? t('common.copied') : t('common.copy')}
                        </Button>
                      )}
                    </CopyButton>
                  </div>
                ) : null}
                <div className="modal-actions">
                  <Button type="button" variant="subtle" color="gray" onClick={() => { setResetMode('password'); setResetInfo(null); }} disabled={resetBusy}>
                    {t('staff.setPasswordInstead')}
                  </Button>
                  <Button color="indemnity" onClick={() => setResetAccount(null)}>{t('common.close')}</Button>
                </div>
              </>
            )}
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
