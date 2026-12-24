import 'dotenv/config';

const env = process.env;
const useEmulators = env.USE_FIREBASE_EMULATORS === 'true';

if (useEmulators) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199';
} else {
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  delete process.env.FIRESTORE_EMULATOR_HOST;
  delete process.env.FIREBASE_STORAGE_EMULATOR_HOST;
}

export const config = {
  port: Number.parseInt(env.PORT, 10) > 0 ? Number.parseInt(env.PORT, 10) : 5050,
  nodeEnv: env.NODE_ENV || 'development',
  isProduction: env.NODE_ENV === 'production',
  clientOrigins: (env.CLIENT_ORIGIN || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  firebase: {
    projectId: env.FIREBASE_PROJECT_ID || 'indemnity-2ab82',
    apiKey: env.FIREBASE_API_KEY || '',
    storageBucket: env.FIREBASE_STORAGE_BUCKET || 'indemnity-2ab82.firebasestorage.app',
    serviceAccount: env.FIREBASE_SERVICE_ACCOUNT || '',
    useEmulators,
    authEmulatorHost: env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
    firestoreEmulatorHost: env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080',
    storageEmulatorHost: env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199'
  },
  captchaSecret: env.CAPTCHA_SECRET || env.TURNSTILE_SECRET_KEY || env.FIREBASE_API_KEY || 'indemnity-local-captcha',
  cluster: {
    radiusKm: Number(env.CLUSTER_RADIUS_KM || 25),
    windowDays: Number(env.CLUSTER_WINDOW_DAYS || 14)
  }
};
