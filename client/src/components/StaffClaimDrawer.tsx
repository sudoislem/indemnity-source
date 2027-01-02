import { useEffect, useState } from 'react';
import { Alert, Button, Drawer, Modal, SegmentedControl, Skeleton, Textarea } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCheck,
  IconPhoto,
  IconSend,
  IconX
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import StatusBadge from './StatusBadge';
import SecureImage from './SecureImage';
import EmptyState from './EmptyState';
import { api, errorMessageKey } from '../lib/api';
import { formatCoordinates, formatCurrency, formatDate, formatDateTime, formatNumber, formatRelativeTime, localizedName } from '../lib/format';

const HISTORY_KEYS = {
  submitted: 'historySubmitted',
  edited: 'historyEdited',
  appealed: 'historyAppealed',
  resolved: 'historyResolved',
  refused: 'historyRefused'
};

function reasonLabel(reason, t) {
  if (reason === 'proximity') return t('staff.reasonProximity');
  if (reason === 'similarity') return t('staff.reasonSimilarity');
  if (reason === 'duplicate') return t('staff.reasonDuplicate');
  return reason;
}

export default function StaffClaimDrawer({ claimId, opened, onClose, onChanged, onOpenClaim }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const isMobile = useMediaQuery('(max-width: 48em)');
  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [refuseOpen, setRefuseOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [noteVisibility, setNoteVisibility] = useState('internal');

  useEffect(() => {
    if (!opened || !claimId) {
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    setActionError('');
    setLightboxPhoto(null);
    api.get(`/api/staff/claims/${claimId}`)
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
  }, [opened, claimId, reloadKey, t]);

  useEffect(() => {
    setResolveOpen(false);
    setRefuseOpen(false);
    setReason('');
    setActionError('');
    setNoteText('');
    setNoteVisibility('internal');
    setBusy('');
  }, [claimId]);

  const currencyLabel = t('common.currency');

  const refreshAfterAction = (updatedClaim) => {
    if (updatedClaim) {
      setClaim(updatedClaim);
    }
    onChanged?.();
  };

  const resolveClaim = async () => {
    if (!claim || busy) {
      return;
    }
    setBusy('resolve');
    setActionError('');
    try {
      const data = await api.post(`/api/staff/claims/${claim.id}/resolve`, { note: '' });
      setResolveOpen(false);
      notifications.show({ color: 'indemnity', message: t('staff.resolvedDone'), autoClose: 5000 });
      refreshAfterAction(data.claim);
    } catch (err) {
      setActionError(t(errorMessageKey(err)));
      setResolveOpen(false);
    } finally {
      setBusy('');
    }
  };

  const refuseClaim = async () => {
    if (!claim || busy) {
      return;
    }
    if (reason.trim().length < 8) {
      setActionError(t('errors.fields.reason'));
      return;
    }
    setBusy('refuse');
    setActionError('');
    try {
      const data = await api.post(`/api/staff/claims/${claim.id}/refuse`, { reason: reason.trim() });
      setRefuseOpen(false);
      setReason('');
      notifications.show({ color: 'orange', message: t('staff.refusedDone'), autoClose: 5000 });
      refreshAfterAction(data.claim);
    } catch (err) {
      setActionError(t(errorMessageKey(err)));
      if (err.code !== 'VALIDATION_ERROR') {
        setRefuseOpen(false);
      }
    } finally {
      setBusy('');
    }
  };

  const addNote = async () => {
    if (!claim || busy) {
      return;
    }
    if (!noteText.trim()) {
      setActionError(t('errors.fields.text'));
      return;
    }
    setBusy('note');
    setActionError('');
    try {
      const data = await api.post(`/api/staff/claims/${claim.id}/notes`, {
        text: noteText.trim(),
        visibility: noteVisibility
      });
      setNoteText('');
      notifications.show({ color: 'indemnity', message: t('staff.noteAdded'), autoClose: 3500 });
      refreshAfterAction(data.claim);
    } catch (err) {
      setActionError(t(errorMessageKey(err)));
    } finally {
      setBusy('');
    }
  };

  const timelineLabel = (action) => {
    const key = HISTORY_KEYS[action];
    return key ? t(`portal.${key}`) : action;
  };

  return (
    <>
      <Drawer
        opened={opened}
        onClose={onClose}
        position={i18n.dir() === 'rtl' ? 'left' : 'right'}
        size={isMobile ? '100%' : 'xl'}
        title={(
          <div className="drawer-title">
            <span>{t('staff.drawerTitle')}</span>
            {claim ? <span className="mono tnum drawer-title-code">{claim.claimCode}</span> : null}
          </div>
        )}
      >
        {loading || !claim ? (
          <div className="stack-md" aria-busy="true">
            <Skeleton height={28} width="40%" />
            <Skeleton height={64} />
            <Skeleton height={120} />
            <Skeleton height={200} />
          </div>
        ) : (
          <div className="drawer-body">
            {error ? (
              <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                {error}
                <Button size="xs" variant="subtle" color="orange" ml="sm" onClick={() => setReloadKey((value) => value + 1)}>
                  {t('common.retry')}
                </Button>
              </Alert>
            ) : null}

            {actionError ? (
              <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
                {actionError}
              </Alert>
            ) : null}

            <div className="claim-detail-top">
              <div>
                <span className="detail-label">{t('portal.requested')}</span>
                <div className="detail-amount tnum">{formatCurrency(claim.requestedAmount, language, currencyLabel)}</div>
                {claim.status === 'resolved' && claim.approvedAmount ? (
                  <span className="detail-approved tnum">
                    {t('portal.approved')}: {formatCurrency(claim.approvedAmount, language, currencyLabel)}
                  </span>
                ) : null}
              </div>
              <StatusBadge status={claim.status} size="lg" />
            </div>

            {claim.status === 'refused' ? (
              <div className="refusal-box" role="alert">
                <strong>{t('portal.refusalReason')}</strong>
                <p>{claim.refusalReason}</p>
              </div>
            ) : null}

            {claim.appealCount > 0 && claim.appealMessage ? (
              <div className="appeal-history-box">
                <strong>{t('portal.appealMessage')} ({claim.appealCount})</strong>
                <p>{claim.appealMessage}</p>
              </div>
            ) : null}

            {claim.status === 'queued' ? (
              <div className="staff-decision-bar">
                <Button
                  color="indemnity"
                  leftSection={<IconCheck size={17} aria-hidden="true" />}
                  onClick={() => {
                    setActionError('');
                    setResolveOpen(true);
                  }}
                >
                  {t('staff.resolveButton')}
                </Button>
                <Button
                  color="orange"
                  variant="light"
                  leftSection={<IconX size={17} aria-hidden="true" />}
                  onClick={() => {
                    setActionError('');
                    setRefuseOpen(true);
                  }}
                >
                  {t('staff.refuseButton')}
                </Button>
              </div>
            ) : null}

            <section className="drawer-section">
              <div className="staff-info-grid">
                <div>
                  <span className="detail-label">{t('staff.citizen')}</span>
                  <span>{claim.citizen?.firstName} {claim.citizen?.lastName}</span>
                </div>
                <div>
                  <span className="detail-label">{t('staff.contact')}</span>
                  <span className="claim-contact">
                    <a href={`mailto:${claim.citizen?.email || ''}`}>{claim.citizen?.email}</a>
                    <a href={`tel:${claim.citizen?.phone || ''}`} className="mono tnum">{claim.citizen?.phone}</a>
                  </span>
                </div>
                <div>
                  <span className="detail-label">{t('receipt.category')}</span>
                  <span>{t(`categories.${claim.category}`)}</span>
                </div>
                <div>
                  <span className="detail-label">{t('staff.location')}</span>
                  <span>{localizedName(claim.wilaya, language)} · {localizedName(claim.commune, language)}</span>
                </div>
                <div>
                  <span className="detail-label">{t('claim.coordinates')}</span>
                  <span className="mono tnum">{claim.location ? formatCoordinates(claim.location) : '—'}</span>
                </div>
                <div>
                  <span className="detail-label">{t('portal.submitted')}</span>
                  <span className="tnum">{formatDateTime(claim.createdAt, language)}</span>
                  <span className="detail-relative tnum">{formatRelativeTime(claim.createdAt, language)}</span>
                </div>
                <div>
                  <span className="detail-label">{t('verify.decided')}</span>
                  <span className="tnum">{claim.decidedAt || claim.resolvedAt ? formatDate(claim.decidedAt || claim.resolvedAt, language) : '—'}</span>
                </div>
                <div>
                  <span className="detail-label">{t('portal.appealCount')}</span>
                  <span className="tnum">{claim.appealCount}</span>
                </div>
              </div>
            </section>

            <section className="drawer-section">
              <h3>{t('staff.description')}</h3>
              <p className="detail-description">{claim.description}</p>
            </section>

            <section className="drawer-section cluster-section">
              <h3>{t('staff.clusterTitle')}</h3>
              <p className="muted-text">
                {claim.clusterWarnings.length > 0
                  ? t('staff.clusterReviewed')
                  : t('staff.clusterEmpty')}
              </p>
              {claim.clusterWarnings.length > 0 ? (
                <div className="cluster-list">
                  {claim.clusterWarnings.map((warning) => (
                    <button
                      type="button"
                      className="cluster-card"
                      key={warning.claimId}
                      onClick={() => onOpenClaim?.(warning.claimId)}
                    >
                      <span className="cluster-card-head">
                        <span className="mono tnum">{warning.claimCode}</span>
                        <StatusBadge status={warning.status} size="sm" />
                      </span>
                      <span className="cluster-tags">
                        {warning.reasons.map((item) => (
                          <span className={`cluster-tag tag-${item}`} key={item}>{reasonLabel(item, t)}</span>
                        ))}
                      </span>
                      <span className="cluster-meta mono tnum">
                        {warning.distanceKm !== null ? t('staff.distanceKm', { value: warning.distanceKm }) : ''}
                        {warning.distanceKm !== null ? ' · ' : ''}
                        {t('staff.hoursApart', { value: warning.hoursApart })}
                        {' · '}
                        {t('staff.similarityLabel', { value: warning.similarity })}
                      </span>
                      <span className="cluster-open">{t('staff.openClaim')}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="drawer-section">
              <h3>{t('staff.photos')}</h3>
              {claim.photos.length === 0 ? (
                <p className="muted-text">{t('staff.noPhotos')}</p>
              ) : (
                <div className="detail-photo-grid">
                  {claim.photos.map((photo) => (
                    <SecureImage
                      key={photo.id}
                      path={photo.url}
                      alt={t('staff.photos')}
                      className="detail-photo detail-photo-clickable"
                      onClick={() => setLightboxPhoto(photo)}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="drawer-section">
              <h3>{t('staff.notes')}</h3>
              {claim.notes.length === 0 ? (
                <p className="muted-text">{t('staff.noNotes')}</p>
              ) : (
                <div className="note-list">
                  {claim.notes.map((note) => (
                    <div className="note-card" key={note.id}>
                      <span className={`note-visibility ${note.visibility === 'citizen' ? 'is-citizen' : 'is-internal'}`}>
                        {note.visibility === 'citizen' ? t('staff.visibleNotes') : t('staff.internalNotes')}
                      </span>
                      <p>{note.text}</p>
                      <span className="note-meta">{note.authorName} · {formatDateTime(note.createdAt, language)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="note-form">
                <Textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.currentTarget.value)}
                  placeholder={t('staff.notePlaceholder')}
                  minRows={3}
                  maxLength={1000}
                  label={t('staff.addNote')}
                  aria-label={t('staff.addNote')}
                />
                <div className="note-form-row">
                  <div>
                    <span className="detail-label">{t('staff.noteVisibility')}</span>
                    <SegmentedControl
                      value={noteVisibility}
                      onChange={setNoteVisibility}
                      color="indemnity"
                      data={[
                        { value: 'internal', label: t('staff.noteInternal') },
                        { value: 'citizen', label: t('staff.noteCitizen') }
                      ]}
                    />
                  </div>
                  <Button
                    color="indemnity"
                    onClick={addNote}
                    loading={busy === 'note'}
                    leftSection={<IconSend size={16} aria-hidden="true" />}
                  >
                    {t('staff.addNoteButton')}
                  </Button>
                </div>
              </div>
            </section>

            <section className="drawer-section">
              <h3>{t('staff.timeline')}</h3>
              <ol className="timeline">
                {claim.history.map((entry) => (
                  <li className="timeline-item" key={entry.id}>
                    <span className={`timeline-dot dot-${entry.status || 'queued'}`} aria-hidden="true" />
                    <div className="timeline-content">
                      <div className="timeline-head">
                        <strong>{timelineLabel(entry.action)}</strong>
                        <span className="timeline-date mono tnum">{formatDateTime(entry.at, language)}</span>
                      </div>
                      {entry.note ? <p>{entry.note}</p> : null}
                      {entry.reason ? <p>{entry.reason}</p> : null}
                      {entry.actorName ? (
                        <span className="timeline-actor">
                          {t('portal.by')} {entry.actorName} · {t(`roles.${entry.actorRole}`) || entry.actorRole}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </Drawer>

      <Modal opened={resolveOpen} onClose={() => setResolveOpen(false)} title={t('staff.resolveConfirmTitle')} size="md">
        <div className="modal-body-stack">
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-accent" aria-hidden="true"><IconCheck size={24} stroke={1.6} /></span>
            <p>{t('staff.resolveConfirmText', { amount: formatNumber(claim?.requestedAmount || 0, language) })}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={() => setResolveOpen(false)}>{t('common.cancel')}</Button>
            <Button color="indemnity" onClick={resolveClaim} loading={busy === 'resolve'}>{t('staff.resolveConfirm')}</Button>
          </div>
        </div>
      </Modal>

      <Modal opened={refuseOpen} onClose={() => setRefuseOpen(false)} title={t('staff.refuseTitle')} size="md">
        <div className="modal-body-stack">
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-red" aria-hidden="true"><IconX size={24} stroke={1.6} /></span>
            <p>{t('staff.refuseText')}</p>
          </div>
          <Textarea
            label={t('staff.reasonLabel')}
            placeholder={t('staff.reasonPlaceholder')}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            minRows={4}
            maxLength={1000}
            error={actionError || null}
            required
          />
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={() => setRefuseOpen(false)}>{t('common.cancel')}</Button>
            <Button color="orange" onClick={refuseClaim} loading={busy === 'refuse'}>{t('staff.refuseConfirm')}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        opened={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title={t('staff.photos')}
        size="xl"
        centered
      >
        {lightboxPhoto ? (
          <div className="lightbox-body">
            <SecureImage path={lightboxPhoto.url} alt={t('staff.photos')} className="lightbox-image" />
            <div className="lightbox-meta mono tnum">
              <IconPhoto size={15} aria-hidden="true" />
              {lightboxPhoto.width} × {lightboxPhoto.height}
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
