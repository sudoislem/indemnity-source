import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, FileButton, Select, TextInput, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCamera,
  IconCheck,
  IconDeviceFloppy,
  IconPhoto,
  IconTrash,
  IconX
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import AlgeriaMarkerMap from './AlgeriaMarkerMap';
import SecureImage from './SecureImage';
import { api, errorMessageKey } from '../lib/api';
import { compressImage, isAllowedPhoto } from '../lib/image';
import {
  digitsOnly,
  formatAmountInput,
  formatCoordinates,
  formatDateTime,
  formatCurrency
} from '../lib/format';
import { isInsideAlgeria } from '../lib/geo';
import { validateClaim } from '../lib/validators';
import { communeOptions, wilayaOptions } from '../data/wilayas';
import { useUnsavedWarning } from '../hooks/useUnsavedWarning';
import type { FieldErrors } from '../types';

const CATEGORY_VALUES = ['orchards_crops', 'livestock', 'structures', 'equipment', 'vehicles', 'other'];

function readDraft(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const hasContent = Boolean(
      parsed.category
      || parsed.description
      || parsed.requestedAmount
      || parsed.location
      || (Array.isArray(parsed.removedPhotoIds) && parsed.removedPhotoIds.length > 0)
    );
    return hasContent ? parsed : null;
  } catch {
    return null;
  }
}

function removeDraft(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    return;
  }
}

export default function ClaimForm({ mode = 'new', claim = null }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const navigate = useNavigate();
  const isEdit = mode === 'edit' && Boolean(claim);
  const draftKey = isEdit ? `indemnity-draft:edit:${claim.id}` : 'indemnity-draft:new';

  const initialForm = useMemo(() => ({
    category: claim?.category || '',
    description: claim?.description || '',
    wilayaCode: claim?.wilayaCode || '',
    communeCode: claim?.communeCode || '',
    location: claim?.location ? { lat: claim.location.lat, lng: claim.location.lng } : null,
    requestedAmount: claim?.requestedAmount ? String(claim.requestedAmount) : ''
  }), [claim]);

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState('');
  const [existingPhotos, setExistingPhotos] = useState(claim?.photos || []);
  const [removedPhotoIds, setRemovedPhotoIds] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [outsideWarning, setOutsideWarning] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftInfo, setDraftInfo] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const previewUrls = useRef<Set<string>>(new Set());
  const submittingRef = useRef(false);

  useUnsavedWarning(dirty && !submittingRef.current);

  useEffect(() => {
    setDraftInfo(readDraft(draftKey));
  }, [draftKey]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!dirty || submitting) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const draft = {
        ...form,
        requestedAmount: digitsOnly(form.requestedAmount),
        removedPhotoIds,
        savedAt: new Date().toISOString()
      };
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(draft));
        setSavedAt(draft.savedAt);
      } catch {
        setSavedAt(null);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [form, removedPhotoIds, dirty, submitting, draftKey]);

  const categoryData = useMemo(
    () => CATEGORY_VALUES.map((value) => ({ value, label: t(`categories.${value}`) })),
    [t]
  );
  const wilayaData = useMemo(() => wilayaOptions(language), [language]);
  const communeData = useMemo(() => communeOptions(form.wilayaCode, language), [form.wilayaCode, language]);

  const clearFieldError = (field) => {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    clearFieldError(field);
    setDirty(true);
  };

  const handleWilaya = (value) => {
    const next = value || '';
    setForm((current) => ({ ...current, wilayaCode: next, communeCode: '' }));
    setFieldErrors((current) => {
      const copy = { ...current };
      delete copy.wilayaCode;
      delete copy.communeCode;
      return copy;
    });
    setDirty(true);
  };

  const handleLocation = useCallback((location) => {
    setForm((current) => ({ ...current, location }));
    setFieldErrors((current) => {
      if (!current.lat && !current.lng) {
        return current;
      }
      const next = { ...current };
      delete next.lat;
      delete next.lng;
      return next;
    });
    setOutsideWarning(false);
    setDirty(true);
  }, []);

  const handleOutside = useCallback(() => {
    setOutsideWarning(true);
  }, []);

  const visibleExisting = existingPhotos.filter((photo) => !removedPhotoIds.includes(photo.id));
  const photoCount = visibleExisting.length + newPhotos.length;

  const handleFiles = async (selected) => {
    if (!selected || selected.length === 0) {
      return;
    }
    const available = 4 - photoCount;
    if (available <= 0) {
      setBanner(t('claim.photoLimit'));
      return;
    }
    if (selected.length > available) {
      setBanner(t('claim.photoLimit'));
    } else {
      setBanner('');
    }
    setCompressing(true);
    const accepted = [];
    let errorKey = '';
    for (const file of selected.slice(0, available)) {
      if (!isAllowedPhoto(file)) {
        errorKey = 'photoType';
        continue;
      }
      try {
        const compressed = await compressImage(file);
        const preview = URL.createObjectURL(compressed);
        previewUrls.current.add(preview);
        accepted.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file: compressed,
          preview,
          name: file.name
        });
      } catch (error) {
        const message = (error as Error).message;
        errorKey = message === 'photoSize' ? 'photoSize' : message === 'photoType' ? 'photoType' : 'photoRead';
      }
    }
    if (accepted.length > 0) {
      setNewPhotos((current) => [...current, ...accepted]);
      setFieldErrors((current) => {
        if (!current.photos) {
          return current;
        }
        const next = { ...current };
        delete next.photos;
        return next;
      });
      setDirty(true);
    }
    if (errorKey) {
      const key = errorKey === 'photoSize'
        ? 'claim.photoSizeError'
        : errorKey === 'photoType'
          ? 'claim.photoTypeError'
          : 'errors.PHOTO_INVALID';
      setBanner(t(key));
    }
    setCompressing(false);
  };

  const removeNewPhoto = (photo) => {
    URL.revokeObjectURL(photo.preview);
    previewUrls.current.delete(photo.preview);
    setNewPhotos((current) => current.filter((item) => item.id !== photo.id));
    setDirty(true);
  };

  const removeExistingPhoto = (photoId) => {
    setRemovedPhotoIds((current) => (current.includes(photoId) ? current : [...current, photoId]));
    setDirty(true);
  };

  const restoreDraft = () => {
    if (!draftInfo) {
      return;
    }
    setForm({
      category: draftInfo.category || '',
      description: draftInfo.description || '',
      wilayaCode: draftInfo.wilayaCode || '',
      communeCode: draftInfo.communeCode || '',
      location: draftInfo.location && Number.isFinite(Number(draftInfo.location.lat))
        ? { lat: Number(draftInfo.location.lat), lng: Number(draftInfo.location.lng) }
        : null,
      requestedAmount: digitsOnly(draftInfo.requestedAmount || '')
    });
    setRemovedPhotoIds(Array.isArray(draftInfo.removedPhotoIds) ? draftInfo.removedPhotoIds : []);
    setDraftInfo(null);
    setDirty(true);
    setBanner('');
    setFieldErrors({});
    setOutsideWarning(false);
  };

  const discardDraft = () => {
    removeDraft(draftKey);
    setDraftInfo(null);
    setSavedAt(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || compressing) {
      return;
    }
    const amountNumber = Number(digitsOnly(form.requestedAmount));
    const values = {
      ...form,
      lat: form.location ? form.location.lat : null,
      lng: form.location ? form.location.lng : null,
      requestedAmount: amountNumber
    };
    const errors = validateClaim(values);
    if (form.location && !isInsideAlgeria(form.location.lat, form.location.lng)) {
      errors.lat = 'lat';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBanner(t('claim.requiredFields'));
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setBanner('');
    try {
      const payload = new FormData();
      payload.append('category', form.category);
      payload.append('description', form.description.trim());
      payload.append('wilayaCode', form.wilayaCode);
      payload.append('communeCode', form.communeCode);
      payload.append('lat', String(form.location.lat));
      payload.append('lng', String(form.location.lng));
      payload.append('requestedAmount', String(amountNumber));
      if (isEdit) {
        payload.append('removePhotoIds', JSON.stringify(removedPhotoIds));
      }
      newPhotos.forEach((photo) => {
        payload.append('photos', photo.file, photo.file.name);
      });
      const data = isEdit
        ? await api.putForm(`/api/claims/${claim.id}`, payload)
        : await api.postForm('/api/claims', payload);
      removeDraft(draftKey);
      setSavedAt(null);
      setDirty(false);
      notifications.show({
        color: 'indemnity',
        title: isEdit ? t('claim.updatedTitle') : t('claim.submittedTitle'),
        message: isEdit ? t('claim.updatedText') : t('claim.submittedText', { code: data.claim.claimCode }),
        autoClose: 7000
      });
      window.setTimeout(() => {
        submittingRef.current = false;
        navigate('/portal/claims', { replace: true });
      }, 0);
    } catch (error) {
      submittingRef.current = false;
      setSubmitting(false);
      setBanner(t(errorMessageKey(error)));
      if (error.code === 'OUTSIDE_ALGERIA') {
        setFieldErrors((current) => ({ ...current, lat: 'lat' }));
        setOutsideWarning(true);
      }
      if (error.code === 'VALIDATION_ERROR' && error.details) {
        setFieldErrors((current) => ({ ...current, ...error.details }));
      }
    }
  };

  const cancel = () => {
    navigate('/portal/claims');
  };

  return (
    <form className="claim-form" onSubmit={handleSubmit} noValidate>
      {draftInfo ? (
        <div className="draft-banner" role="status">
          <span className="draft-icon" aria-hidden="true"><IconDeviceFloppy size={19} stroke={1.6} /></span>
          <div className="draft-copy">
            <strong>{t('claim.draftFound')}</strong>
            <span>{t('claim.draftTime', { time: formatDateTime(draftInfo.savedAt, language) })}</span>
          </div>
          <div className="draft-actions">
            <Button size="xs" color="indemnity" onClick={restoreDraft}>{t('claim.restoreDraft')}</Button>
            <Button size="xs" variant="subtle" color="gray" onClick={discardDraft}>{t('claim.discardDraft')}</Button>
          </div>
        </div>
      ) : null}

      {banner ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert">
          {banner}
        </Alert>
      ) : null}

      <section className="form-section">
        <div className="form-section-head">
          <span className="section-kicker mono">01</span>
          <h2>{t('claim.categoryLabel')}</h2>
        </div>
        <div className="form-body">
          <Select
            label={t('claim.categoryLabel')}
            placeholder={t('claim.categoryPlaceholder')}
            data={categoryData}
            value={form.category || null}
            onChange={(value) => updateField('category', value || '')}
            error={fieldErrors.category ? t(`errors.fields.${fieldErrors.category}`) : null}
            nothingFoundMessage={t('common.noResults')}
          />
          <Textarea
            label={t('claim.descriptionLabel')}
            placeholder={t('claim.descriptionPlaceholder')}
            description={t('claim.descriptionHint')}
            value={form.description}
            onChange={(event) => updateField('description', event.currentTarget.value)}
            error={fieldErrors.description ? t(`errors.fields.${fieldErrors.description}`) : null}
            minRows={6}
            maxLength={3000}
            autosize
          />
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-head">
          <span className="section-kicker mono">02</span>
          <h2>{t('claim.locationLabel')}</h2>
          <p>{t('claim.locationHint')}</p>
        </div>
        <div className="form-body">
          <div className="form-grid-2">
            <Select
              label={t('auth.wilaya')}
              placeholder={t('auth.wilayaPlaceholder')}
              data={wilayaData}
              value={form.wilayaCode || null}
              onChange={handleWilaya}
              searchable
              error={fieldErrors.wilayaCode ? t(`errors.fields.${fieldErrors.wilayaCode}`) : null}
              nothingFoundMessage={t('common.noResults')}
            />
            <Select
              label={t('auth.commune')}
              placeholder={form.wilayaCode ? t('auth.communePlaceholder') : t('auth.chooseWilayaFirst')}
              data={communeData}
              value={form.communeCode || null}
              onChange={(value) => updateField('communeCode', value || '')}
              searchable
              disabled={!form.wilayaCode}
              error={fieldErrors.communeCode ? t(`errors.fields.${fieldErrors.communeCode}`) : null}
              nothingFoundMessage={t('common.noResults')}
            />
          </div>
          <div className={`map-wrap ${fieldErrors.lat || outsideWarning ? 'has-error' : ''}`}>
            <AlgeriaMarkerMap
              value={form.location}
              onChange={handleLocation}
              onOutside={handleOutside}
              language={language}
            />
          </div>
          <div className="coords-row">
            <div className="coords-readout">
              <span className="coords-label">{t('claim.coordinates')}</span>
              <span className="coords-value mono tnum">{formatCoordinates(form.location) || '—'}</span>
            </div>
          </div>
          {outsideWarning || fieldErrors.lat ? (
            <div className="field-error" role="alert">
              <IconAlertTriangle size={14} aria-hidden="true" />
              <span>{t('claim.outsideAlgeria')}</span>
            </div>
          ) : null}
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-head">
          <span className="section-kicker mono">03</span>
          <h2>{t('claim.photosLabel')}</h2>
          <p>{t('claim.photosHint')}</p>
        </div>
        <div className="form-body">
          <div className="photo-grid">
            {visibleExisting.map((photo) => (
              <div className="photo-tile" key={photo.id}>
                <SecureImage path={photo.url} alt={t('claim.existingPhoto')} className="photo-thumb" />
                <span className="photo-tag">{t('claim.existingPhoto')}</span>
                <button
                  type="button"
                  className="photo-remove"
                  onClick={() => removeExistingPhoto(photo.id)}
                  aria-label={t('claim.removePhoto')}
                >
                  <IconTrash size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
            {newPhotos.map((photo) => (
              <div className="photo-tile" key={photo.id}>
                <img src={photo.preview} alt={photo.name} className="photo-thumb" />
                <span className="photo-tag">{t('claim.newPhoto')}</span>
                <button
                  type="button"
                  className="photo-remove"
                  onClick={() => removeNewPhoto(photo)}
                  aria-label={t('claim.removePhoto')}
                >
                  <IconX size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
            {photoCount < 4 ? (
              <div className="photo-add-tile">
                <FileButton
                  onChange={handleFiles}
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={compressing}
                >
                  {(props) => (
                    <Button
                      {...props}
                      type="button"
                      variant="default"
                      loading={compressing}
                      leftSection={!compressing ? <IconCamera size={17} aria-hidden="true" /> : null}
                    >
                      {compressing ? t('claim.photoProcessing') : t('claim.addPhotos')}
                    </Button>
                  )}
                </FileButton>
                <span className="photo-count mono tnum">{photoCount}/4</span>
              </div>
            ) : null}
          </div>
          <p className="field-note">
            <IconPhoto size={15} stroke={1.5} aria-hidden="true" />
            {t('claim.photosOptional')} · {t('claim.photosHint')}
          </p>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-head">
          <span className="section-kicker mono">04</span>
          <h2>{t('claim.amountLabel')}</h2>
          <p>{t('claim.amountHint')}</p>
        </div>
        <div className="form-body">
          <TextInput
            label={t('claim.amountLabel')}
            placeholder={t('claim.amountPlaceholder')}
            value={formatAmountInput(form.requestedAmount, language)}
            onChange={(event) => updateField('requestedAmount', digitsOnly(event.currentTarget.value).slice(0, 9))}
            error={fieldErrors.requestedAmount ? t(`errors.fields.${fieldErrors.requestedAmount}`) : null}
            inputMode="numeric"
            autoComplete="off"
            rightSection={<span className="input-suffix">{t('common.currency')}</span>}
            rightSectionWidth={58}
            className="tnum"
          />
          {Number(form.requestedAmount) > 0 ? (
            <div className="amount-preview">
              <span>{t('claim.amountPreview')}</span>
              <strong className="tnum">{formatCurrency(form.requestedAmount, language, t('common.currency'))}</strong>
            </div>
          ) : null}
        </div>
      </section>

      <div className="claim-actions">
        <div className="claim-actions-status" role="status">
          {savedAt && dirty ? (
            <>
              <IconCheck size={15} aria-hidden="true" />
              <span>{t('claim.draftSaved')}</span>
            </>
          ) : null}
        </div>
        <div className="claim-actions-buttons">
          <Button type="button" variant="subtle" color="gray" onClick={cancel}>{t('common.cancel')}</Button>
          <Button
            type="submit"
            color="indemnity"
            size="md"
            loading={submitting}
            disabled={compressing}
          >
            {submitting
              ? (isEdit ? t('claim.savingChanges') : t('claim.submitting'))
              : (isEdit ? t('claim.saveChanges') : t('claim.submit'))}
          </Button>
        </div>
      </div>
    </form>
  );
}
