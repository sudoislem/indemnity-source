import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { config } from './config.js';

function parseServiceAccount(raw) {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }
  const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
  return JSON.parse(decoded);
}

function createApp() {
  if (getApps().length > 0) {
    return getApps()[0];
  }
  const { firebase } = config;
  if (firebase.useEmulators) {
    return initializeApp({
      projectId: firebase.projectId,
      storageBucket: firebase.storageBucket
    });
  }
  const serviceAccount = parseServiceAccount(firebase.serviceAccount);
  return initializeApp({
    credential: serviceAccount ? cert(serviceAccount) : applicationDefault(),
    projectId: firebase.projectId,
    storageBucket: firebase.storageBucket
  });
}

const app = createApp();

export const db = getFirestore(app);
export const auth = getAuth(app);
export const bucket = getStorage(app).bucket(config.firebase.storageBucket);
export { FieldValue, GeoPoint, Timestamp };
