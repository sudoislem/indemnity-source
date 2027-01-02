import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { db, FieldValue, GeoPoint, Timestamp } from '../firebase.js';
import { CATEGORIES, STATUSES } from '../schemas.js';
import { getPlaceNames, wilayaByCode } from '../data/wilayas.js';
import { AppError, paginate } from '../utils/errors.js';
import { haversineKm, isInsideAlgeria } from '../utils/geo.js';
import { startOfMonthKey, toIso } from '../utils/time.js';
import { actorFromRequest, requestMeta, writeAudit } from './audit.js';
import { deletePhotoObjects, downloadPhotoBuffer, processPhotos } from './photos.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'was', 'were', 'have', 'has', 'are', 'not',
  'les', 'des', 'une', 'dans', 'pour', 'avec', 'sur', 'par', 'est', 'sont', 'qui', 'que', 'pas',
  'في', 'من', 'على', 'عن', 'هذا', 'هذه', 'التي', 'الذي', 'كان', 'مع'
]);

let publicStatsCache = { at: 0, data: null };

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function statusIsValid(status) {
  return STATUSES.includes(status);
}

export function validateClaimLocation(input) {
  const place = getPlaceNames(input.wilayaCode, input.communeCode);
  if (!place) {
    throw new AppError(400, 'INVALID_PLACE', 'Choose a valid wilaya and commune');
  }
  if (!isInsideAlgeria(input.lat, input.lng)) {
    throw new AppError(400, 'OUTSIDE_ALGERIA', 'Put the marker inside Algeria');
  }
  return place;
}

function randomCodeChunk() {
  const bytes = randomBytes(6);
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return result;
}

export async function generateClaimCode() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = `IND-${year}-${randomCodeChunk()}`;
    const ref = db.collection('claimCodes').doc(code);
    const reserved = await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(ref);
      if (snap.exists) {
        return false;
      }
      transaction.set(ref, { claimCode: code, createdAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (reserved) {
      return code;
    }
  }
  throw new AppError(500, 'CLAIM_CODE_FAILED', 'Could not create a claim code');
}

function buildSearchText(data) {
  return [
    data.claimCode,
    data.citizen?.firstName,
    data.citizen?.lastName,
    data.citizen?.email,
    data.commune?.en,
    data.commune?.fr,
    data.commune?.ar,
    data.wilaya?.en,
    data.wilaya?.fr,
    data.wilaya?.ar,
    data.category
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function serializeClaim(id, data) {
  return {
    id,
    claimCode: data.claimCode,
    uid: data.uid,
    citizen: data.citizen || {},
    category: data.category,
    description: data.description,
    wilayaCode: data.wilayaCode,
    communeCode: data.communeCode,
    wilaya: data.wilaya,
    commune: data.commune,
    location: data.location
      ? { lat: data.location.latitude, lng: data.location.longitude }
      : null,
    requestedAmount: data.requestedAmount,
    approvedAmount: data.approvedAmount ?? null,
    status: data.status,
    refusalReason: data.refusalReason || '',
    appealMessage: data.appealMessage || '',
    appealCount: data.appealCount || 0,
    photos: (data.photos || []).map((photo) => ({
      id: photo.id,
      contentType: photo.contentType,
      size: photo.size,
      width: photo.width,
      height: photo.height,
      uploadedAt: toIso(photo.uploadedAt),
      url: `/api/claims/${id}/photos/${photo.id}`
    })),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    editedAt: toIso(data.editedAt),
    resolvedAt: toIso(data.resolvedAt),
    decidedAt: toIso(data.decidedAt)
  };
}

function serializeHistory(id, data) {
  return {
    id,
    action: data.action,
    status: data.status || null,
    actorRole: data.actorRole || '',
    actorName: data.actorName || '',
    note: data.note || '',
    reason: data.reason || '',
    at: toIso(data.at)
  };
}

function serializeNote(id, data) {
  return {
    id,
    text: data.text,
    visibility: data.visibility,
    authorUid: data.authorUid,
    authorName: data.authorName,
    createdAt: toIso(data.createdAt)
  };
}

function tokenSet(text) {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, ' ');
  return new Set(normalized.split(/\s+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word)));
}

function jaccard(left, right) {
  if (left.size === 0 || right.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) {
      intersection += 1;
    }
  }
  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

async function findClusterWarnings(claim) {
  const snap = await db.collection('claims').orderBy('createdAt', 'desc').limit(1000).get();
  const sourceTokens = tokenSet(claim.description);
  const sourceDate = claim.createdAt?.toDate ? claim.createdAt.toDate() : new Date(claim.createdAt);
  const windowHours = config.cluster.windowDays * 24;
  const warnings = [];
  snap.forEach((doc) => {
    if (doc.id === claim.id) {
      return;
    }
    const other = doc.data();
    const otherDate = other.createdAt?.toDate ? other.createdAt.toDate() : new Date(other.createdAt);
    const hoursApart = Math.abs(sourceDate.getTime() - otherDate.getTime()) / 3600000;
    if (hoursApart > windowHours) {
      return;
    }
    const otherLocation = other.location
      ? { lat: other.location.latitude, lng: other.location.longitude }
      : null;
    const sourceLocation = claim.location
      ? { lat: claim.location.latitude, lng: claim.location.longitude }
      : null;
    const distanceKm = otherLocation && sourceLocation ? haversineKm(sourceLocation, otherLocation) : null;
    const baseSimilarity = jaccard(sourceTokens, tokenSet(other.description));
    const similarity = Math.min(1, baseSimilarity
      + (other.category === claim.category ? 0.15 : 0)
      + (other.communeCode === claim.communeCode ? 0.1 : 0));
    const reasons = [];
    if (distanceKm !== null && distanceKm <= config.cluster.radiusKm) {
      reasons.push('proximity');
    }
    if (similarity >= 0.3) {
      reasons.push('similarity');
    }
    if (similarity >= 0.75) {
      reasons.push('duplicate');
    }
    if (reasons.length === 0) {
      return;
    }
    warnings.push({
      claimId: doc.id,
      claimCode: other.claimCode,
      status: other.status,
      category: other.category,
      distanceKm: distanceKm === null ? null : round(distanceKm, 1),
      hoursApart: round(hoursApart, 1),
      similarity: round(similarity, 2),
      reasons,
      score: reasons.length * 10 + similarity - (distanceKm ?? 100) / 100
    });
  });
  return warnings
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ score, ...rest }) => rest);
}

async function getClaimDocument(claimId) {
  const snap = await db.collection('claims').doc(claimId).get();
  if (!snap.exists) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }
  return { id: snap.id, data: snap.data() };
}

function canAccessClaim(user, claim) {
  return user.role === 'employee' || user.role === 'super_admin' || claim.uid === user.uid;
}

export async function getClaimDetail(claimId, user) {
  const { id, data } = await getClaimDocument(claimId);
  if (!canAccessClaim(user, data)) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot open this claim');
  }
  const isStaff = user.role !== 'citizen';
  const [historySnap, notesSnap] = await Promise.all([
    db.collection('claims').doc(id).collection('history').orderBy('at', 'asc').get(),
    db.collection('claims').doc(id).collection('notes').orderBy('createdAt', 'asc').get()
  ]);
  const history = historySnap.docs.map((doc) => serializeHistory(doc.id, doc.data()));
  const notes = notesSnap.docs
    .map((doc) => serializeNote(doc.id, doc.data()))
    .filter((note) => isStaff || note.visibility === 'citizen');
  const clusterWarnings = isStaff ? await findClusterWarnings({ id, ...data }) : [];
  return {
    ...serializeClaim(id, data),
    history,
    notes,
    clusterWarnings
  };
}

export async function createClaim({ user, input, files, req }) {
  const place = validateClaimLocation(input);
  const claimRef = db.collection('claims').doc();
  const claimId = claimRef.id;
  const photos = await processPhotos(files, user.uid, claimId);
  let claimCode;
  const now = Timestamp.now();
  const profile = user.profile;
  try {
    claimCode = await generateClaimCode();
    const data = {
      claimCode,
      uid: user.uid,
      citizen: {
        firstName: profile.firstName || '',
        lastName: profile.lastName || '',
        email: profile.email || user.email,
        phone: profile.phone || ''
      },
      category: input.category,
      description: input.description,
      wilayaCode: input.wilayaCode,
      communeCode: input.communeCode,
      wilaya: place.wilaya,
      commune: place.commune,
      location: new GeoPoint(input.lat, input.lng),
      requestedAmount: input.requestedAmount,
      approvedAmount: null,
      status: 'queued',
      refusalReason: '',
      appealMessage: '',
      appealCount: 0,
      photos,
      searchText: '',
      createdAt: now,
      updatedAt: now
    };
    data.searchText = buildSearchText(data);
    const historyRef = claimRef.collection('history').doc();
    const batch = db.batch();
    batch.set(claimRef, data);
    batch.set(historyRef, {
      action: 'submitted',
      status: 'queued',
      actorUid: user.uid,
      actorRole: 'citizen',
      actorName: `${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
      at: now
    });
    await batch.commit();
  } catch (error) {
    await deletePhotoObjects(photos);
    throw error;
  }
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.submitted',
    targetType: 'claim',
    targetId: claimId,
    targetLabel: claimCode,
    metadata: {
      category: input.category,
      wilayaCode: input.wilayaCode,
      requestedAmount: input.requestedAmount,
      photoCount: photos.length
    },
    ...requestMeta(req)
  });
  return getClaimDetail(claimId, user);
}

export async function listMyClaims(user, query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(20, Math.max(1, Number.parseInt(query.pageSize, 10) || 6));
  const snap = await db.collection('claims').where('uid', '==', user.uid).limit(500).get();
  let items = snap.docs.map((doc) => serializeClaim(doc.id, doc.data()));
  const status = typeof query.status === 'string' ? query.status : '';
  if (statusIsValid(status)) {
    items = items.filter((item) => item.status === status);
  } else if (status === 'all' || status === '') {
    items = items;
  } else {
    items = items.filter((item) => item.status === status);
  }
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  if (search) {
    items = items.filter((item) => {
      const haystack = [
        item.claimCode,
        item.description,
        item.wilaya?.en,
        item.wilaya?.fr,
        item.wilaya?.ar,
        item.commune?.en,
        item.commune?.fr,
        item.commune?.ar
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(search);
    });
  }
  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const result = paginate(items, page, pageSize);
  return { ...result, pagination: { ...result.pagination, pageSize } };
}

export async function updateClaim({ claimId, user, input, files, req }) {
  const { id, data } = await getClaimDocument(claimId);
  if (data.uid !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot edit this claim');
  }
  if (data.status !== 'queued') {
    throw new AppError(409, 'CLAIM_NOT_EDITABLE', 'Only queued claims can be edited');
  }
  const place = validateClaimLocation(input);
  const existingPhotos = data.photos || [];
  const removeIds = new Set(input.removePhotoIds || []);
  const keptPhotos = existingPhotos.filter((photo) => !removeIds.has(photo.id));
  const removedPhotos = existingPhotos.filter((photo) => removeIds.has(photo.id));
  const newPhotos = await processPhotos(files, user.uid, id);
  if (keptPhotos.length + newPhotos.length > 4) {
    await deletePhotoObjects(newPhotos);
    throw new AppError(400, 'TOO_MANY_PHOTOS', 'Add up to 4 photos');
  }
  const now = Timestamp.now();
  const update = {
    category: input.category,
    description: input.description,
    wilayaCode: input.wilayaCode,
    communeCode: input.communeCode,
    wilaya: place.wilaya,
    commune: place.commune,
    location: new GeoPoint(input.lat, input.lng),
    requestedAmount: input.requestedAmount,
    photos: [...keptPhotos, ...newPhotos],
    updatedAt: now,
    editedAt: now
  };
  const merged = { ...data, ...update };
  update.searchText = buildSearchText(merged);
  const historyRef = db.collection('claims').doc(id).collection('history').doc();
  const batch = db.batch();
  batch.update(db.collection('claims').doc(id), update);
  batch.set(historyRef, {
    action: 'edited',
    status: 'queued',
    actorUid: user.uid,
    actorRole: 'citizen',
    actorName: `${user.profile.firstName || ''} ${user.profile.lastName || ''}`.trim(),
    at: now
  });
  try {
    await batch.commit();
  } catch (error) {
    await deletePhotoObjects(newPhotos);
    throw error;
  }
  await deletePhotoObjects(removedPhotos);
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.edited',
    targetType: 'claim',
    targetId: id,
    targetLabel: data.claimCode,
    metadata: {
      removedPhotos: removedPhotos.length,
      addedPhotos: newPhotos.length,
      requestedAmount: input.requestedAmount
    },
    ...requestMeta(req)
  });
  return getClaimDetail(id, user);
}

export async function appealClaim({ claimId, user, input, files, req }) {
  const { id, data } = await getClaimDocument(claimId);
  if (data.uid !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot appeal this claim');
  }
  if (data.status !== 'refused') {
    throw new AppError(409, 'CLAIM_NOT_REFUSED', 'Only refused claims can be appealed');
  }
  const existingPhotos = data.photos || [];
  const removeIds = new Set(input.removePhotoIds || []);
  const keptPhotos = existingPhotos.filter((photo) => !removeIds.has(photo.id));
  const removedPhotos = existingPhotos.filter((photo) => removeIds.has(photo.id));
  const newPhotos = await processPhotos(files, user.uid, id);
  if (keptPhotos.length + newPhotos.length > 4) {
    await deletePhotoObjects(newPhotos);
    throw new AppError(400, 'TOO_MANY_PHOTOS', 'Add up to 4 photos');
  }
  const now = Timestamp.now();
  const historyRef = db.collection('claims').doc(id).collection('history').doc();
  const batch = db.batch();
  batch.update(db.collection('claims').doc(id), {
    status: 'queued',
    refusalReason: '',
    appealMessage: input.message,
    appealCount: (data.appealCount || 0) + 1,
    photos: [...keptPhotos, ...newPhotos],
    updatedAt: now
  });
  batch.set(historyRef, {
    action: 'appealed',
    status: 'queued',
    actorUid: user.uid,
    actorRole: 'citizen',
    actorName: `${user.profile.firstName || ''} ${user.profile.lastName || ''}`.trim(),
    note: input.message,
    at: now
  });
  try {
    await batch.commit();
  } catch (error) {
    await deletePhotoObjects(newPhotos);
    throw error;
  }
  await deletePhotoObjects(removedPhotos);
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.appealed',
    targetType: 'claim',
    targetId: id,
    targetLabel: data.claimCode,
    metadata: {
      appealCount: (data.appealCount || 0) + 1,
      addedPhotos: newPhotos.length,
      removedPhotos: removedPhotos.length
    },
    ...requestMeta(req)
  });
  return getClaimDetail(id, user);
}

async function addNotification(userId, type, data) {
  await db.collection('notifications').add({
    userId,
    type,
    data,
    read: false,
    createdAt: FieldValue.serverTimestamp()
  });
}

export async function resolveClaim({ claimId, user, input, req }) {
  const { id, data } = await getClaimDocument(claimId);
  if (data.status !== 'queued') {
    throw new AppError(409, 'CLAIM_NOT_QUEUED', 'Only queued claims can be resolved');
  }
  const now = Timestamp.now();
  const approvedAmount = data.requestedAmount;
  const historyRef = db.collection('claims').doc(id).collection('history').doc();
  const batch = db.batch();
  batch.update(db.collection('claims').doc(id), {
    status: 'resolved',
    approvedAmount,
    refusalReason: '',
    resolvedAt: now,
    decidedAt: now,
    resolvedBy: user.uid,
    updatedAt: now
  });
  batch.set(historyRef, {
    action: 'resolved',
    status: 'resolved',
    actorUid: user.uid,
    actorRole: user.role,
    actorName: `${user.profile.firstName || ''} ${user.profile.lastName || ''}`.trim(),
    note: input.note || '',
    at: now
  });
  await batch.commit();
  await addNotification(data.uid, 'status_changed', {
    claimCode: data.claimCode,
    status: 'resolved',
    amount: approvedAmount
  });
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.resolved',
    targetType: 'claim',
    targetId: id,
    targetLabel: data.claimCode,
    metadata: { approvedAmount },
    ...requestMeta(req)
  });
  return getClaimDetail(id, user);
}

export async function refuseClaim({ claimId, user, input, req }) {
  const { id, data } = await getClaimDocument(claimId);
  if (data.status !== 'queued') {
    throw new AppError(409, 'CLAIM_NOT_QUEUED', 'Only queued claims can be refused');
  }
  const now = Timestamp.now();
  const historyRef = db.collection('claims').doc(id).collection('history').doc();
  const batch = db.batch();
  batch.update(db.collection('claims').doc(id), {
    status: 'refused',
    refusalReason: input.reason,
    approvedAmount: null,
    decidedAt: now,
    resolvedAt: null,
    resolvedBy: user.uid,
    updatedAt: now
  });
  batch.set(historyRef, {
    action: 'refused',
    status: 'refused',
    actorUid: user.uid,
    actorRole: user.role,
    actorName: `${user.profile.firstName || ''} ${user.profile.lastName || ''}`.trim(),
    reason: input.reason,
    at: now
  });
  await batch.commit();
  await addNotification(data.uid, 'status_changed', {
    claimCode: data.claimCode,
    status: 'refused',
    reason: input.reason
  });
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.refused',
    targetType: 'claim',
    targetId: id,
    targetLabel: data.claimCode,
    metadata: { reason: input.reason },
    ...requestMeta(req)
  });
  return getClaimDetail(id, user);
}

export async function addClaimNote({ claimId, user, input, req }) {
  const { id, data } = await getClaimDocument(claimId);
  const now = Timestamp.now();
  const noteRef = db.collection('claims').doc(id).collection('notes').doc();
  await noteRef.set({
    text: input.text,
    visibility: input.visibility,
    authorUid: user.uid,
    authorName: `${user.profile.firstName || ''} ${user.profile.lastName || ''}`.trim(),
    createdAt: now
  });
  await db.collection('claims').doc(id).update({ updatedAt: now });
  if (input.visibility === 'citizen') {
    await addNotification(data.uid, 'claim_note', {
      claimCode: data.claimCode,
      note: input.text
    });
  }
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'claim.note_added',
    targetType: 'claim',
    targetId: id,
    targetLabel: data.claimCode,
    metadata: { visibility: input.visibility },
    ...requestMeta(req)
  });
  return getClaimDetail(id, user);
}

export async function listStaffClaims(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 10));
  const snap = await db.collection('claims').orderBy('createdAt', 'desc').limit(1000).get();
  let items = snap.docs.map((doc) => serializeClaim(doc.id, doc.data()));
  const filters = {
    search: typeof query.search === 'string' ? query.search.trim().toLowerCase() : '',
    status: statusIsValid(query.status) ? query.status : '',
    category: CATEGORIES.includes(query.category) ? query.category : '',
    wilayaCode: typeof query.wilayaCode === 'string' && /^\d{2}$/.test(query.wilayaCode) ? query.wilayaCode : '',
    dateFrom: typeof query.dateFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom) ? query.dateFrom : '',
    dateTo: typeof query.dateTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo) ? query.dateTo : ''
  };
  if (filters.status) {
    items = items.filter((item) => item.status === filters.status);
  }
  if (filters.category) {
    items = items.filter((item) => item.category === filters.category);
  }
  if (filters.wilayaCode) {
    items = items.filter((item) => item.wilayaCode === filters.wilayaCode);
  }
  if (filters.dateFrom) {
    const from = new Date(`${filters.dateFrom}T00:00:00.000Z`).getTime();
    items = items.filter((item) => new Date(item.createdAt).getTime() >= from);
  }
  if (filters.dateTo) {
    const to = new Date(`${filters.dateTo}T23:59:59.999Z`).getTime();
    items = items.filter((item) => new Date(item.createdAt).getTime() <= to);
  }
  if (filters.search) {
    items = items.filter((item) => {
      const haystack = [
        item.claimCode,
        item.citizen?.firstName,
        item.citizen?.lastName,
        item.citizen?.email,
        item.commune?.en,
        item.commune?.fr,
        item.commune?.ar,
        item.wilaya?.en,
        item.wilaya?.fr,
        item.wilaya?.ar,
        item.description,
        item.category
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(filters.search);
    });
  }
  const result = paginate(items, page, pageSize);
  return { ...result, pagination: { ...result.pagination, pageSize }, filters };
}

export async function getClaimClusters(claimId, user) {
  const { id, data } = await getClaimDocument(claimId);
  if (!canAccessClaim(user, data)) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot open this claim');
  }
  return {
    claimId: id,
    radiusKm: config.cluster.radiusKm,
    windowDays: config.cluster.windowDays,
    warnings: await findClusterWarnings({ id, ...data })
  };
}

export async function getMapGeoJson() {
  const snap = await db.collection('claims').orderBy('createdAt', 'desc').limit(3000).get();
  const features = [];
  snap.forEach((doc) => {
    const data = doc.data();
    if (!data.location) {
      return;
    }
    features.push({
      type: 'Feature',
      id: doc.id,
      geometry: {
        type: 'Point',
        coordinates: [data.location.longitude, data.location.latitude]
      },
      properties: {
        id: doc.id,
        claimCode: data.claimCode,
        status: data.status,
        category: data.category,
        wilayaCode: data.wilayaCode,
        wilayaEn: data.wilaya?.en || '',
        wilayaFr: data.wilaya?.fr || '',
        wilayaAr: data.wilaya?.ar || '',
        communeEn: data.commune?.en || '',
        communeFr: data.commune?.fr || '',
        communeAr: data.commune?.ar || '',
        summary: String(data.description || '').slice(0, 160),
        requestedAmount: data.requestedAmount || 0,
        createdAt: toIso(data.createdAt)
      }
    });
  });
  return { type: 'FeatureCollection', features };
}

export async function getClaimPhoto(claimId, photoId, user) {
  const { id, data } = await getClaimDocument(claimId);
  if (!canAccessClaim(user, data)) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot open this photo');
  }
  const photo = (data.photos || []).find((item) => item.id === photoId);
  if (!photo) {
    throw new AppError(404, 'PHOTO_NOT_FOUND', 'Photo not found');
  }
  try {
    const buffer = await downloadPhotoBuffer(photo);
    return { buffer, contentType: photo.contentType || 'image/webp' };
  } catch {
    throw new AppError(404, 'PHOTO_NOT_FOUND', 'Photo not found');
  }
}

export async function getDashboard() {
  const snap = await db.collection('claims').orderBy('createdAt', 'desc').limit(5000).get();
  const claims = snap.docs.map((doc) => doc.data());
  const citizensSnap = await db.collection('users')
    .where('role', '==', 'citizen')
    .select('createdAt', 'wilayaCode', 'wilaya')
    .limit(5000)
    .get();
  const byStatus = {
    queued: { status: 'queued', count: 0, requestedAmount: 0, disbursedAmount: 0 },
    resolved: { status: 'resolved', count: 0, requestedAmount: 0, disbursedAmount: 0 },
    refused: { status: 'refused', count: 0, requestedAmount: 0, disbursedAmount: 0 }
  };
  const categoryMap = new Map(CATEGORIES.map((category) => [category, {
    category, count: 0, requestedAmount: 0, disbursedAmount: 0
  }]));
  const wilayaMap = new Map();
  const trendMap = new Map();
  const now = new Date();
  const months = [];
  for (let i = 7; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = startOfMonthKey(date);
    months.push(key);
    trendMap.set(key, { month: key, count: 0, requestedAmount: 0, disbursedAmount: 0 });
  }
  const citizenTrendMap = new Map();
  for (const month of months) {
    citizenTrendMap.set(month, { month, count: 0 });
  }
  const citizenWilayaMap = new Map();
  let totalCitizens = 0;
  for (const doc of citizensSnap.docs) {
    const citizen = doc.data();
    totalCitizens += 1;
    const joined = citizen.createdAt?.toDate ? citizen.createdAt.toDate() : new Date(citizen.createdAt);
    const citizenTrendEntry = citizenTrendMap.get(startOfMonthKey(joined));
    if (citizenTrendEntry) {
      citizenTrendEntry.count += 1;
    }
    const wilayaCode = String(citizen.wilayaCode || '');
    if (wilayaCode) {
      const citizenWilayaEntry = citizenWilayaMap.get(wilayaCode) || {
        wilayaCode,
        wilaya: citizen.wilaya || wilayaByCode.get(wilayaCode)?.name || null,
        count: 0
      };
      citizenWilayaEntry.count += 1;
      citizenWilayaMap.set(wilayaCode, citizenWilayaEntry);
    }
  }
  const compensated = new Set();
  let totalRequested = 0;
  let totalDisbursed = 0;
  for (const claim of claims) {
    const requested = Number(claim.requestedAmount) || 0;
    const disbursed = claim.status === 'resolved' ? Number(claim.approvedAmount ?? claim.requestedAmount) || 0 : 0;
    totalRequested += requested;
    totalDisbursed += disbursed;
    if (claim.status === 'resolved') {
      compensated.add(claim.uid);
    }
    if (byStatus[claim.status]) {
      byStatus[claim.status].count += 1;
      byStatus[claim.status].requestedAmount += requested;
      byStatus[claim.status].disbursedAmount += disbursed;
    }
    const categoryEntry = categoryMap.get(claim.category) || categoryMap.get('other');
    categoryEntry.count += 1;
    categoryEntry.requestedAmount += requested;
    categoryEntry.disbursedAmount += disbursed;
    const wilayaEntry = wilayaMap.get(claim.wilayaCode) || {
      wilayaCode: claim.wilayaCode,
      wilaya: claim.wilaya,
      count: 0,
      requestedAmount: 0,
      disbursedAmount: 0
    };
    wilayaEntry.count += 1;
    wilayaEntry.requestedAmount += requested;
    wilayaEntry.disbursedAmount += disbursed;
    wilayaMap.set(claim.wilayaCode, wilayaEntry);
    const date = claim.createdAt?.toDate ? claim.createdAt.toDate() : new Date(claim.createdAt);
    const trendEntry = trendMap.get(startOfMonthKey(date));
    if (trendEntry) {
      trendEntry.count += 1;
      trendEntry.requestedAmount += requested;
      trendEntry.disbursedAmount += disbursed;
    }
  }
  return {
    kpis: {
      totalClaims: claims.length,
      totalRequested,
      totalDisbursed,
      peopleCompensated: compensated.size,
      totalCitizens,
      queuedCount: byStatus.queued.count,
      resolvedCount: byStatus.resolved.count,
      refusedCount: byStatus.refused.count,
      approvalRate: claims.length ? round((byStatus.resolved.count / claims.length) * 100, 1) : 0
    },
    byStatus: Object.values(byStatus),
    byCategory: [...categoryMap.values()],
    byWilaya: [...wilayaMap.values()].sort((a, b) => b.count - a.count),
    trend: months.map((month) => trendMap.get(month)),
    citizenTrend: months.map((month) => citizenTrendMap.get(month)),
    citizensByWilaya: [...citizenWilayaMap.values()].sort((a, b) => b.count - a.count || a.wilayaCode.localeCompare(b.wilayaCode))
  };
}

export async function getPublicStats() {
  const now = Date.now();
  if (publicStatsCache.data && now - publicStatsCache.at < 30000) {
    return publicStatsCache.data;
  }
  const snap = await db.collection('claims').select(
    'status',
    'requestedAmount',
    'approvedAmount',
    'uid'
  ).limit(5000).get();
  const membersSnap = await db.collection('users').where('role', '==', 'citizen').select('role').get();
  let totalRequested = 0;
  let totalDisbursed = 0;
  let ongoingClaims = 0;
  const compensated = new Set();
  snap.forEach((doc) => {
    const data = doc.data();
    totalRequested += Number(data.requestedAmount) || 0;
    if (data.status === 'queued') {
      ongoingClaims += 1;
    }
    if (data.status === 'resolved') {
      totalDisbursed += Number(data.approvedAmount ?? data.requestedAmount) || 0;
      compensated.add(data.uid);
    }
  });
  const data = {
    totalClaims: snap.size,
    totalRequestedAmount: totalRequested,
    peopleCompensated: compensated.size,
    totalDisbursedAmount: totalDisbursed,
    ongoingClaims,
    members: membersSnap.size,
    currency: 'DA'
  };
  publicStatsCache = { at: now, data };
  return data;
}

function maskAmount(amount) {
  const formatted = new Intl.NumberFormat('en-US').format(Number(amount) || 0);
  return `${formatted.replace(/\d/g, '•')} DA`;
}

function maskCode(code) {
  const prefix = code.slice(0, 9);
  const suffix = code.slice(-2);
  return `${prefix}••••${suffix}`;
}

export async function getPublicVerification(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  const snap = await db.collection('claims').where('claimCode', '==', code).limit(1).get();
  if (snap.empty) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'No claim matches this code');
  }
  const data = snap.docs[0].data();
  return {
    valid: true,
    claimCodeMasked: maskCode(code),
    status: data.status,
    wilaya: data.wilaya,
    commune: data.commune,
    submittedAt: toIso(data.createdAt),
    decidedAt: toIso(data.decidedAt || data.resolvedAt),
    requestedAmountMasked: maskAmount(data.requestedAmount),
    currency: 'DA'
  };
}
