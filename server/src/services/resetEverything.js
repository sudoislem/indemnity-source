import { auth, bucket, db } from '../firebase.js';
import { actorFromRequest, requestMeta, writeAudit } from './audit.js';

const BATCH_LIMIT = 400;
const CLAIM_BATCH_LIMIT = 40;
const CLAIM_SUBCOLLECTIONS = ['history', 'notes'];
const CLEARED_COLLECTIONS = [
  'notifications',
  'claimPhotoChunks',
  'claimCodes',
  'contactMessages',
  'usernames',
  'users'
];

async function deleteCollection(collectionRef) {
  let removed = 0;
  let rounds = 0;
  while (rounds < 100) {
    rounds += 1;
    const snap = await collectionRef.limit(BATCH_LIMIT).get();
    if (snap.empty) {
      return removed;
    }
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snap.size;
  }
  return removed;
}

async function deleteClaimChildren(claimRef) {
  for (const name of CLAIM_SUBCOLLECTIONS) {
    const snap = await claimRef.collection(name).limit(BATCH_LIMIT).get();
    if (snap.empty) {
      continue;
    }
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

async function deleteClaims() {
  let removed = 0;
  let rounds = 0;
  while (rounds < 100) {
    rounds += 1;
    const snap = await db.collection('claims').limit(CLAIM_BATCH_LIMIT).get();
    if (snap.empty) {
      return removed;
    }
    for (const doc of snap.docs) {
      await deleteClaimChildren(doc.ref);
    }
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snap.size;
  }
  return removed;
}

async function deleteAuthAccounts() {
  const uids = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    page.users.forEach((user) => uids.push(user.uid));
    pageToken = page.pageToken;
  } while (pageToken);

  let removed = 0;
  for (let index = 0; index < uids.length; index += 1000) {
    const chunk = uids.slice(index, index + 1000);
    const result = await auth.deleteUsers(chunk);
    removed += result.successCount;
  }
  return removed;
}

async function deleteStoredPhotos() {
  try {
    const [exists] = await bucket.exists();
    if (exists) {
      await bucket.deleteFiles({ prefix: 'claims/', force: true });
    }
  } catch {
    return;
  }
}

export async function resetEverything({ req }) {
  const deletedClaims = await deleteClaims();
  const cleared = {};
  for (const name of CLEARED_COLLECTIONS) {
    cleared[name] = await deleteCollection(db.collection(name));
  }
  const deletedAccounts = await deleteAuthAccounts();
  await deleteStoredPhotos();
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'system.reset_everything',
    targetType: 'system',
    targetLabel: 'Reset everything',
    metadata: {
      claims: deletedClaims,
      accounts: deletedAccounts,
      profiles: cleared.users,
      usernames: cleared.usernames,
      notifications: cleared.notifications,
      claimPhotoChunks: cleared.claimPhotoChunks,
      contactMessages: cleared.contactMessages
    },
    ...requestMeta(req)
  });
  return {
    reset: true,
    deletedClaims,
    deletedAccounts
  };
}
