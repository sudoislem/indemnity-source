import { config } from '../config.js';

function identityUrl(path) {
  const { useEmulators, authEmulatorHost, apiKey } = config.firebase;
  const base = useEmulators
    ? `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`
    : 'https://identitytoolkit.googleapis.com/v1';
  return `${base}/${path}?key=${encodeURIComponent(apiKey)}`;
}

async function callIdentity(path, body) {
  let response;
  try {
    response = await fetch(identityUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    return { ok: false, errorCode: 'NETWORK_ERROR' };
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    return { ok: false, errorCode: data?.error?.message || 'UNKNOWN_ERROR' };
  }
  return { ok: true, data };
}

export function identitySignUp(email, password) {
  return callIdentity('accounts:signUp', { email, password, returnSecureToken: true });
}

export function identitySignIn(email, password) {
  return callIdentity('accounts:signInWithPassword', {
    email,
    password,
    returnSecureToken: true
  });
}

export function identitySignInWithCustomToken(customToken) {
  return callIdentity('accounts:signInWithCustomToken', { token: customToken, returnSecureToken: true });
}

export function sendVerificationEmail(idToken) {
  return callIdentity('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken });
}

export function sendPasswordResetEmail(email) {
  return callIdentity('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email });
}

export function isCredentialError(errorCode) {
  return [
    'EMAIL_NOT_FOUND',
    'INVALID_PASSWORD',
    'INVALID_LOGIN_CREDENTIALS',
    'INVALID_EMAIL',
    'MISSING_PASSWORD'
  ].includes(errorCode);
}
