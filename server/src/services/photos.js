import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { bucket, db, Timestamp } from '../firebase.js';
import { AppError } from '../utils/errors.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);
const MAX_INPUT_BYTES = 2 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const MAX_INPUT_DIMENSION = 6000;
const MAX_OUTPUT_DIMENSION = 1600;
const FIRESTORE_PREFIX = 'firestore:';
const CHUNK_SIZE = 550000;

let bucketAvailable = null;

async function hasBucket() {
  if (bucketAvailable !== null) {
    return bucketAvailable;
  }
  try {
    const [exists] = await bucket.exists();
    bucketAvailable = Boolean(exists);
  } catch {
    bucketAvailable = false;
  }
  return bucketAvailable;
}

async function uploadToFirestore(item, uid, claimId) {
  const encoded = item.buffer.toString('base64');
  const chunks = [];
  for (let offset = 0; offset < encoded.length; offset += CHUNK_SIZE) {
    chunks.push(encoded.slice(offset, offset + CHUNK_SIZE));
  }
  const batch = db.batch();
  const collection = db.collection('claimPhotoChunks');
  for (let index = 0; index < chunks.length; index += 1) {
    batch.set(collection.doc(`${item.id}_${index}`), {
      claimId,
      ownerUid: uid,
      photoId: item.id,
      index,
      data: chunks[index],
      createdAt: Timestamp.now()
    });
  }
  await batch.commit();
  return chunks.length;
}

async function deleteFirestoreChunks(photoId, chunkCount) {
  const collection = db.collection('claimPhotoChunks');
  let total = Number.parseInt(chunkCount, 10);
  if (!Number.isFinite(total) || total < 1) {
    const snap = await collection.where('photoId', '==', photoId).get();
    await Promise.allSettled(snap.docs.map((doc) => doc.ref.delete()));
    return;
  }
  const batch = db.batch();
  for (let index = 0; index < total; index += 1) {
    batch.delete(collection.doc(`${photoId}_${index}`));
  }
  await batch.commit();
}

export async function processPhotos(files, uid, claimId) {
  if (!files || files.length === 0) {
    return [];
  }
  if (files.length > 4) {
    throw new AppError(400, 'TOO_MANY_PHOTOS', 'Add up to 4 photos');
  }
  const prepared = [];
  for (const file of files) {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new AppError(400, 'PHOTO_TYPE_INVALID', 'Photos must be JPEG, PNG, or WebP');
    }
    if (file.size > MAX_INPUT_BYTES) {
      throw new AppError(400, 'PHOTO_TOO_LARGE', 'Each photo must be 2 MB or smaller');
    }
    let metadata;
    try {
      metadata = await sharp(file.buffer).metadata();
    } catch {
      throw new AppError(400, 'PHOTO_INVALID', 'A photo file is not a valid image');
    }
    if (!ALLOWED_FORMATS.has(metadata.format)) {
      throw new AppError(400, 'PHOTO_TYPE_INVALID', 'Photos must be JPEG, PNG, or WebP');
    }
    if ((metadata.width || 0) > MAX_INPUT_DIMENSION || (metadata.height || 0) > MAX_INPUT_DIMENSION) {
      throw new AppError(400, 'PHOTO_DIMENSIONS_INVALID', 'Photo dimensions are too large');
    }
    const output = await sharp(file.buffer)
      .rotate()
      .resize({
        width: MAX_OUTPUT_DIMENSION,
        height: MAX_OUTPUT_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true
      })
      .webp({ quality: 72 })
      .toBuffer({ resolveWithObject: true });
    if (output.data.length > MAX_OUTPUT_BYTES) {
      throw new AppError(400, 'PHOTO_TOO_LARGE', 'Each photo must be 1 MB or smaller after processing');
    }
    prepared.push({
      id: randomUUID(),
      buffer: output.data,
      width: output.info.width,
      height: output.info.height
    });
  }
  const useBucket = await hasBucket();
  const uploaded = [];
  try {
    for (const item of prepared) {
      if (useBucket) {
        const path = `claims/${uid}/${claimId}/${item.id}.webp`;
        await bucket.file(path).save(item.buffer, {
          resumable: false,
          metadata: {
            contentType: 'image/webp',
            metadata: { claimId, ownerUid: uid }
          }
        });
        uploaded.push({
          id: item.id,
          path,
          contentType: 'image/webp',
          size: item.buffer.length,
          width: item.width,
          height: item.height,
          uploadedAt: Timestamp.now()
        });
      } else {
        const chunkCount = await uploadToFirestore(item, uid, claimId);
        uploaded.push({
          id: item.id,
          path: `${FIRESTORE_PREFIX}${item.id}`,
          storage: 'firestore',
          chunkCount,
          contentType: 'image/webp',
          size: item.buffer.length,
          width: item.width,
          height: item.height,
          uploadedAt: Timestamp.now()
        });
      }
    }
  } catch (error) {
    await deletePhotoObjects(uploaded);
    throw error;
  }
  return uploaded;
}

export async function downloadPhotoBuffer(photo) {
  const path = String(photo?.path || '');
  if (path.startsWith(FIRESTORE_PREFIX)) {
    const photoId = path.slice(FIRESTORE_PREFIX.length);
    const chunkCount = Number.parseInt(photo.chunkCount, 10);
    if (!Number.isFinite(chunkCount) || chunkCount < 1) {
      throw new Error('Invalid photo metadata');
    }
    const parts = [];
    for (let index = 0; index < chunkCount; index += 1) {
      const snap = await db.collection('claimPhotoChunks').doc(`${photoId}_${index}`).get();
      if (!snap.exists) {
        throw new Error('Photo chunk not found');
      }
      parts.push(String(snap.data().data || ''));
    }
    return Buffer.from(parts.join(''), 'base64');
  }
  const [buffer] = await bucket.file(path).download();
  return buffer;
}

export async function deletePhotoObjects(photos) {
  await Promise.allSettled((photos || []).map(async (photo) => {
    if (!photo?.path) {
      return;
    }
    if (String(photo.path).startsWith(FIRESTORE_PREFIX)) {
      const photoId = String(photo.path).slice(FIRESTORE_PREFIX.length);
      await deleteFirestoreChunks(photoId, photo.chunkCount);
      return;
    }
    await bucket.file(photo.path).delete({ ignoreNotFound: true });
  }));
}
