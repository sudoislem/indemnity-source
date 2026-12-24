import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  signInWithCustomToken as firebaseSignInWithCustomToken,
  signOut as firebaseSignOut
} from 'firebase/auth';
import type { UserCredential } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  const url = import.meta.env.VITE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
  connectAuthEmulator(auth, url, { disableWarnings: true });
}

export function signInWithCustomToken(token: string): Promise<UserCredential> {
  return firebaseSignInWithCustomToken(auth, token);
}

export function sendPasswordResetEmail(email: string): Promise<void> {
  return firebaseSendPasswordResetEmail(auth, email);
}

export { sendEmailVerification };

export function signOut(): Promise<void> {
  return firebaseSignOut(auth);
}
