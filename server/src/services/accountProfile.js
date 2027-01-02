import { config } from '../config.js';
import { auth, db, FieldValue } from '../firebase.js';
import { AppError } from '../utils/errors.js';
import { actorFromRequest, requestMeta, writeAudit } from './audit.js';
import { reserveUsername, sanitizeProfile } from './staffAccounts.js';
import { identitySignIn, identitySignInWithCustomToken, sendVerificationEmail } from './identity.js';

function verificationUrl() {
  return `${config.clientOrigins[0] || 'http://127.0.0.1:5173'}/verify-email`;
}

async function loadProfile(uid) {
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
  }
  return { uid, ...snap.data() };
}

export function getOwnAccount(req) {
  return sanitizeProfile(req.user.uid, req.user.profile);
}

export async function updateOwnAccount({ req, input }) {
  const uid = req.user.uid;
  const current = await loadProfile(uid);
  const updates = { updatedAt: FieldValue.serverTimestamp() };
  const authUpdates = {};
  const metadata = {};

  if (input.firstName !== undefined && input.firstName !== current.firstName) {
    updates.firstName = input.firstName;
    metadata.firstName = input.firstName;
  }
  if (input.lastName !== undefined && input.lastName !== current.lastName) {
    updates.lastName = input.lastName;
    metadata.lastName = input.lastName;
  }
  if (updates.firstName !== undefined || updates.lastName !== undefined) {
    const nextDisplay = `${updates.firstName ?? current.firstName ?? ''} ${updates.lastName ?? current.lastName ?? ''}`.trim();
    if (nextDisplay !== current.displayName) {
      updates.displayName = nextDisplay;
      authUpdates.displayName = nextDisplay;
      metadata.displayName = nextDisplay;
    }
  }
  if (input.username !== undefined && input.username !== current.username) {
    await reserveUsername(uid, input.username, current.username);
    updates.username = input.username;
    metadata.username = input.username;
  }
  if (input.phone !== undefined && input.phone !== current.phone) {
    updates.phone = input.phone;
    metadata.phone = input.phone;
  }

  let emailChanged = false;
  let devVerificationLink = '';
  let verificationEmailSent = false;
  let customToken = '';
  const nextEmail = input.email !== undefined ? input.email.toLowerCase() : null;
  if (nextEmail && nextEmail !== String(current.email || '').toLowerCase()) {
    try {
      await auth.updateUser(uid, { email: nextEmail, emailVerified: false });
    } catch (error) {
      if (error?.code === 'auth/email-already-exists') {
        throw new AppError(409, 'EMAIL_IN_USE', 'An account already uses this email', {
          email: 'An account already uses this email'
        });
      }
      if (error?.code === 'auth/invalid-email') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Check the email address', {
          email: 'Enter a valid email address'
        });
      }
      throw error;
    }
    updates.email = nextEmail;
    emailChanged = true;
    metadata.email = nextEmail;
  }

  if (Object.keys(updates).length === 1) {
    return {
      profile: sanitizeProfile(uid, current),
      emailChanged: false,
      devVerificationLink: '',
      verificationEmailSent: false,
      customToken: ''
    };
  }
  if (Object.keys(authUpdates).length > 0) {
    await auth.updateUser(uid, authUpdates);
  }
  await db.collection('users').doc(uid).update(updates);
  if (emailChanged) {
    customToken = await auth.createCustomToken(uid, { role: current.role });
    if (config.firebase.useEmulators) {
      try {
        devVerificationLink = await auth.generateEmailVerificationLink(nextEmail, { url: verificationUrl() });
        verificationEmailSent = true;
      } catch {
        devVerificationLink = '';
        verificationEmailSent = false;
      }
    } else {
      const exchanged = await identitySignInWithCustomToken(customToken);
      if (exchanged.ok) {
        const mail = await sendVerificationEmail(exchanged.data.idToken);
        verificationEmailSent = mail.ok;
      }
    }
  }
  const updated = await loadProfile(uid);
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'account.updated',
    targetType: 'user',
    targetId: uid,
    targetLabel: updated.email || current.email,
    metadata,
    ...requestMeta(req)
  });
  return {
    profile: sanitizeProfile(uid, updated),
    emailChanged,
    devVerificationLink,
    verificationEmailSent,
    customToken
  };
}

export async function changeOwnPassword({ req, input }) {
  const uid = req.user.uid;
  const current = await loadProfile(uid);
  const userRecord = await auth.getUser(uid);
  const email = userRecord.email || req.user.email || current.email;
  const result = await identitySignIn(email, input.currentPassword);
  if (!result.ok) {
    if (result.errorCode === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again later.');
    }
    if (result.errorCode === 'CONFIGURATION_NOT_FOUND' || result.errorCode === 'API_KEY_INVALID' || result.errorCode === 'NETWORK_ERROR') {
      throw new AppError(503, 'AUTH_UNAVAILABLE', 'The authentication service is not available');
    }
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is not correct', {
      currentPassword: 'Current password is not correct'
    });
  }
  await auth.updateUser(uid, { password: input.newPassword });
  await db.collection('users').doc(uid).update({ updatedAt: FieldValue.serverTimestamp() });
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'account.password_changed',
    targetType: 'user',
    targetId: uid,
    targetLabel: email,
    metadata: {},
    ...requestMeta(req)
  });
  return { changed: true };
}

export async function disableOwnAccount({ req }) {
  const uid = req.user.uid;
  const current = await loadProfile(uid);
  const email = req.user.email || current.email;
  await auth.updateUser(uid, { disabled: true });
  await auth.revokeRefreshTokens(uid);
  await db.collection('users').doc(uid).update({
    disabled: true,
    disabledAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'account.disabled',
    targetType: 'user',
    targetId: uid,
    targetLabel: email,
    metadata: { role: current.role },
    ...requestMeta(req)
  });
  return { disabled: true };
}

export async function deleteOwnAccount({ req }) {
  const uid = req.user.uid;
  const current = await loadProfile(uid);
  const email = req.user.email || current.email;
  await Promise.allSettled([
    current.username ? db.collection('usernames').doc(current.username).delete() : Promise.resolve(),
    db.collection('users').doc(uid).delete()
  ]);
  await auth.deleteUser(uid);
  await writeAudit({
    actor: {
      uid,
      email,
      role: current.role
    },
    action: 'account.deleted',
    targetType: 'user',
    targetId: uid,
    targetLabel: email,
    metadata: { role: current.role, username: current.username || '' },
    ...requestMeta(req)
  });
  return { uid, deleted: true };
}
