import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Drawer, FileButton, Skeleton, Textarea } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCamera,
  IconEdit,
  IconPrinter,
  IconQrcode,
  IconSend,
  IconX
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import StatusBadge from './StatusBadge';
import SecureImage from './SecureImage';
import { api, errorMessageKey } from '../lib/api';
import { compressImage, isAllowedPhoto } from '../lib/image';
import { formatCoordinates, formatCurrency, formatDate, formatDateTime, formatRelativeTime, localizedName } from '../lib/format';

const HISTORY_KEYS = {
  submitted: 'historySubmitted',
  edited: 'historyEdited',
  appealed: 'historyAppealed',
  resolved: 'historyResolved',
  refused: 'historyRefused'
};

export default function CitizenClaimDrawer({ opened, onClose, claim, loading, onUpdated, onQr }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const isMobile = useMediaQuery('(max-width: 48em)');
  const [message, setMessage] = useState('');
  const [removedIds, setRemovedIds] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const previews = useRef<Set<string>>(new Set());

  useEffect(() => {
    setMessage('');
    setRemovedIds([]);
    setNewPhotos([]);
    setError('');
    setCompressing(false);
    setSubmitting(false);
  }, [claim?.id]);

  useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const currencyLabel = t('common.currency');
  const isCitizenRole = true;
  const visibleExisting = (claim?.photos || []).filter((photo) => !removedIds.includes(photo.id));
  const photoCount = visibleExisting.length + newPhotos.length;

  const handleFiles = async (selected) => {
    if (!selected || selected.length === 0) {
      return;
    }
    const available = 4 - photoCount;
    if (available <= 0) {
      setError(t('claim.photoLimit'));
      return;
    }
    setCompressing(true);
    setError('');
    const accepted = [];
    let failure = '';
    for (const file of selected.slice(0, available)) {
      if (!isAllowedPhoto(file)) {
        failure = t('claim.photoTypeError');
        continue;
      }
      try {
        const compressed = await compressImage(file);
        const preview = URL.createObjectURL(compressed);
        previews.current.add(preview);
        accepted.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file: compressed,
          preview
        });
      } catch (err) {
        failure = err.message === 'photoSize' ? t('claim.photoSizeError') : t('errors.PHOTO_INVALID');
      }
    }
    if (accepted.length > 0) {
      setNewPhotos((current) => [...current, ...accepted]);
    }
    if (selected.length > available) {
      setError(t('claim.photoLimit'));
    } else if (failure) {
      setError(failure);
    }
    setCompressing(false);
  };

  const removeNewPhoto = (photo) => {
    URL.revokeObjectURL(photo.preview);
    previews.current.delete(photo.preview);
    setNewPhotos((current) => current.filter((item) => item.id !== photo.id));
  };

  const submitAppeal = async () => {
    if (!claim || submitting) {
      return;
    }
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setError(t('claim.appealMin'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = new FormData();
      payload.append('message', trimmed);
      payload.append('removePhotoIds', JSON.stringify(removedIds));
      newPhotos.forEach((photo) => payload.append('photos', photo.file, photo.file.name));
      const data = await api.postForm(`/api/claims/${claim.id}/appeal`, payload);
      newPhotos.forEach((photo) => {
        URL.revokeObjectURL(photo.preview);
        previews.current.delete(photo.preview);
      });
      setNewPhotos([]);
      setRemovedIds([]);
      setMessage('');
      notifications.show({ color: 'indemnity', message: t('claim.appealSuccess'), autoClose: 5000 });
      onUpdated?.(data.claim);
    } catch (err) {
      setError(t(errorMessageKey(err)));
      if (err.code === 'VALIDATION_ERROR' && err.details?.message) {
        setError(t('claim.appealMin'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const timelineLabel = (action) => {
    const key = HISTORY_KEYS[action];
    return key ? t(`portal.${key}`) : action;
  };

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position={i18n.dir() === 'rtl' ? 'left' : 'right'}
      size={isMobile ? '100%' : 'lg'}
      title={(
        <div className="drawer-title">
          <span>{t('portal.detailTitle')}</span>
          {claim ? <span className="mono tnum drawer-title-code">{claim.claimCode}</span> : null}
        </div>
      )}
    >
      {loading || !claim ? (
        <div className="stack-md" aria-busy="true">
          <Skeleton height={28} width="45%" />
          <Skeleton height={54} width="65%" />
          <Skeleton height={90} />
          <Skeleton height={160} />
        </div>
      ) : (
        <div className="drawer-body">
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

          <div className="detail-actions">
            {claim.status === 'queued' ? (
              <Button
                component={Link}
                to={`/portal/claims/${claim.id}/edit`}
                variant="default"
                size="xs"
                leftSection={<IconEdit size={15} aria-hidden="true" />}
              >
                {t('portal.edit')}
              </Button>
            ) : null}
            <Button variant="default" size="xs" leftSection={<IconQrcode size={15} aria-hidden="true" />} onClick={() => onQr?.(claim.claimCode)}>
              {t('portal.qr')}
            </Button>
            <Button
              component={Link}
              to={`/portal/claims/${claim.id}/receipt`}
              target="_blank"
              variant="default"
              size="xs"
              leftSection={<IconPrinter size={15} aria-hidden="true" />}
            >
              {t('portal.receipt')}
            </Button>
          </div>

          <section className="drawer-section">
            <h3>{t('portal.description')}</h3>
            <p className="detail-description">{claim.description}</p>
            <div className="detail-meta-grid">
              <div>
                <span className="detail-label">{t('staff.citizen')}</span>
                <span>{claim.citizen?.firstName} {claim.citizen?.lastName}</span>
              </div>
              <div>
                <span className="detail-label">{t('receipt.category')}</span>
                <span>{t(`categories.${claim.category}`)}</span>
              </div>
              <div>
                <span className="detail-label">{t('portal.location')}</span>
                <span>{localizedName(claim.wilaya, language)} · {localizedName(claim.commune, language)}</span>
              </div>
              <div>
                <span className="detail-label">{t('claim.coordinates')}</span>
                <span className="mono tnum">
                  {claim.location ? formatCoordinates(claim.location) : '—'}
                </span>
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
            </div>
          </section>

          {claim.status === 'refused' ? (
            <section className="drawer-section appeal-section">
              <h3>{t('claim.appealTitle')}</h3>
              <p>{t('claim.appealText')}</p>
              {error ? (
                <Alert color="orange" variant="light" icon={<IconAlertTriangle size={17} aria-hidden="true" />} role="alert">
                  {error}
                </Alert>
              ) : null}
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.currentTarget.value)}
                placeholder={t('claim.appealPlaceholder')}
                minRows={4}
                maxLength={2000}
                aria-label={t('claim.appealTitle')}
              />
              <div className="appeal-photos">
                {visibleExisting.map((photo) => (
                  <div className="photo-tile photo-tile-sm" key={photo.id}>
                    <SecureImage path={photo.url} alt={t('claim.existingPhoto')} className="photo-thumb" />
                    <button
                      type="button"
                      className="photo-remove"
                      onClick={() => setRemovedIds((current) => [...current, photo.id])}
                      aria-label={t('claim.removePhoto')}
                    >
                      <IconX size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {newPhotos.map((photo) => (
                  <div className="photo-tile photo-tile-sm" key={photo.id}>
                    <img src={photo.preview} alt={t('claim.newPhoto')} className="photo-thumb" />
                    <button
                      type="button"
                      className="photo-remove"
                      onClick={() => removeNewPhoto(photo)}
                      aria-label={t('claim.removePhoto')}
                    >
                      <IconX size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {photoCount < 4 ? (
                  <FileButton onChange={handleFiles} accept="image/jpeg,image/png,image/webp" multiple disabled={compressing}>
                    {(props) => (
                      <Button
                        {...props}
                        type="button"
                        variant="default"
                        size="xs"
                        loading={compressing}
                        leftSection={!compressing ? <IconCamera size={15} aria-hidden="true" /> : null}
                      >
                        {compressing ? t('claim.photoProcessing') : t('claim.addPhotos')}
                      </Button>
                    )}
                  </FileButton>
                ) : null}
              </div>
              <Button
                color="indemnity"
                onClick={submitAppeal}
                loading={submitting}
                leftSection={<IconSend size={16} aria-hidden="true" />}
              >
                {submitting ? t('claim.appealSubmitting') : t('claim.appealSubmit')}
              </Button>
            </section>
          ) : null}

          <section className="drawer-section">
            <h3>{t('portal.photos')}</h3>
            {claim.photos.length === 0 ? (
              <p className="muted-text">{t('portal.noPhotos')}</p>
            ) : (
              <div className="detail-photo-grid">
                {claim.photos.map((photo) => (
                  <SecureImage
                    key={photo.id}
                    path={photo.url}
                    alt={t('portal.photos')}
                    className="detail-photo"
                  />
                ))}
              </div>
            )}
          </section>

          <section className="drawer-section">
            <h3>{t('portal.timeline')}</h3>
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
                      <span className="timeline-actor">{t('portal.by')} {entry.actorName}</span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="drawer-section">
            <h3>{t('portal.citizenNotes')}</h3>
            {claim.notes.length === 0 ? (
              <p className="muted-text">{t('portal.noNotes')}</p>
            ) : (
              <div className="note-list">
                {claim.notes.map((note) => (
                  <div className="note-card" key={note.id}>
                    <p>{note.text}</p>
                    <span className="note-meta">{note.authorName} · {formatDateTime(note.createdAt, language)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
