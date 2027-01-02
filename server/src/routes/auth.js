import { Router } from 'express';
import { config } from '../config.js';
import { auth, db, FieldValue } from '../firebase.js';
import { signInSchema, signUpSchema } from '../schemas.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { authLimiter, signUpLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { getPlaceNames } from '../data/wilayas.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { isAtLeast18 } from '../utils/time.js';
import { actorFromRequest, requestMeta, writeAudit } from '../services/audit.js';
import { verifyCaptcha } from '../services/captcha.js';
import { generateUniqueUsername, reserveUsername, sanitizeProfile } from '../services/staffAccounts.js';
import {
  identitySignIn,
  identitySignUp,
  isCredentialError,
  sendVerificationEmail
} from '../services/identity.js';

const router = Router();

router.post('/sign-up', signUpLimiter, validate(signUpSchema), asyncHandler(async (req, res) => {
  const input = req.body;
  await verifyCaptcha(input.captchaToken);
  if (!isAtLeast18(input.dateOfBirth)) {
    throw new AppError(403, 'UNDERAGE', 'You must be 18 or older to use this platform', {
      dateOfBirth: 'You must be 18 or older'
    });
  }
  const place = getPlaceNames(input.wilayaCode, input.communeCode);
  if (!place) {
    throw new AppError(400, 'INVALID_PLACE', 'Choose a valid wilaya and commune', {
      wilayaCode: 'Choose a valid wilaya and commune'
    });
  }
  const created = await identitySignUp(input.email, input.password);
  if (!created.ok) {
    const code = created.errorCode || '';
    if (code === 'EMAIL_EXISTS') {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account already uses this email', {
        email: 'An account already uses this email'
      });
    }
    if (code === 'OPERATION_NOT_ALLOWED' || code === 'PASSWORD_LOGIN_DISABLED') {
      throw new AppError(503, 'AUTH_PROVIDER_DISABLED', 'Email sign-up is not enabled on the server');
    }
    if (code === 'WEAK_PASSWORD') {
      throw new AppError(400, 'WEAK_PASSWORD', 'Choose a stronger password', {
        password: 'Choose a stronger password'
      });
    }
    throw new AppError(400, 'SIGN_UP_FAILED', 'Could not create the account');
  }
  const uid = created.data.localId;
  let verificationEmailSent = false;
  let devVerificationLink = '';
  if (config.firebase.useEmulators) {
    try {
      devVerificationLink = await auth.generateEmailVerificationLink(input.email, {
        url: `${config.clientOrigins[0] || 'http://127.0.0.1:5173'}/verify-email`
      });
      verificationEmailSent = true;
    } catch {
      verificationEmailSent = false;
    }
  } else {
    let idToken = created.data.idToken || '';
    if (!idToken) {
      const signed = await identitySignIn(input.email, input.password);
      if (signed.ok) {
        idToken = signed.data.idToken || '';
      }
    }
    if (idToken) {
      const mail = await sendVerificationEmail(idToken);
      verificationEmailSent = mail.ok;
    }
  }
  try {
    const username = await generateUniqueUsername(uid, input.email);
    await reserveUsername(uid, username, '');
    await auth.setCustomUserClaims(uid, { role: 'citizen' });
    const fullName = `${input.firstName} ${input.lastName}`.trim();
    await auth.updateUser(uid, { displayName: fullName });
    const profile = {
      uid,
      role: 'citizen',
      firstName: input.firstName,
      lastName: input.lastName,
      displayName: fullName,
      username,
      email: input.email,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      wilayaCode: input.wilayaCode,
      communeCode: input.communeCode,
      wilaya: place.wilaya,
      commune: place.commune,
      disabled: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    };
    await db.collection('users').doc(uid).set(profile);
    await writeAudit({
      actor: { uid, email: input.email, role: 'citizen' },
      action: 'auth.signed_up',
      targetType: 'user',
      targetId: uid,
      targetLabel: input.email,
      metadata: { username, wilayaCode: input.wilayaCode },
      ...requestMeta(req)
    });
    const customToken = await auth.createCustomToken(uid, { role: 'citizen' });
    res.status(201).json({ customToken, verificationEmailSent, email: input.email, devVerificationLink });
  } catch (error) {
    await Promise.allSettled([
      auth.deleteUser(uid),
      db.collection('users').doc(uid).delete()
    ]);
    throw error;
  }
}));

router.post('/sign-in', authLimiter, validate(signInSchema), asyncHandler(async (req, res) => {
  const { email, password, captchaToken } = req.body;
  await verifyCaptcha(captchaToken);
  const result = await identitySignIn(email, password);
  if (!result.ok) {
    const code = result.errorCode || '';
    if (code === 'USER_DISABLED') {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
    }
    if (isCredentialError(code)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is not correct');
    }
    if (code === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again later.');
    }
    if (code === 'CONFIGURATION_NOT_FOUND' || code === 'API_KEY_INVALID' || code === 'NETWORK_ERROR') {
      throw new AppError(503, 'AUTH_UNAVAILABLE', 'The sign-in service is not available');
    }
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is not correct');
  }
  const uid = result.data.localId;
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new AppError(403, 'PROFILE_NOT_FOUND', 'No profile is linked to this account');
  }
  const profile = snap.data();
  if (profile.disabled === true) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
  }
  if (!['citizen', 'employee', 'super_admin'].includes(profile.role)) {
    throw new AppError(403, 'ROLE_MISMATCH', 'Account role is not valid');
  }
  const customToken = await auth.createCustomToken(uid, { role: profile.role });
  res.json({ customToken });
}));

router.get('/me', authenticate({ allowUnverified: true }), asyncHandler(async (req, res) => {
  res.json({
    profile: sanitizeProfile(req.user.uid, req.user.profile),
    emailVerified: req.user.token.email_verified === true
  });
}));

router.get('/verification-link', authenticate({ allowUnverified: true }), asyncHandler(async (req, res) => {
  if (!config.firebase.useEmulators || req.user.token.email_verified === true) {
    res.json({ devLink: '', alreadyVerified: req.user.token.email_verified === true });
    return;
  }
  const email = req.user.email || req.user.profile.email;
  const devLink = await auth.generateEmailVerificationLink(email, {
    url: `${config.clientOrigins[0] || 'http://127.0.0.1:5173'}/verify-email`
  });
  res.json({ devLink, alreadyVerified: false });
}));

router.post('/resend-verification', authLimiter, authenticate({ allowUnverified: true }), asyncHandler(async (req, res) => {
  if (req.user.token.email_verified === true) {
    res.json({ sent: false, alreadyVerified: true, devLink: '' });
    return;
  }
  const email = req.user.email || req.user.profile.email;
  let devLink = '';
  if (config.firebase.useEmulators) {
    try {
      devLink = await auth.generateEmailVerificationLink(email, {
        url: `${config.clientOrigins[0] || 'http://127.0.0.1:5173'}/verify-email`
      });
    } catch {
      throw new AppError(503, 'AUTH_UNAVAILABLE', 'The verification service is not available');
    }
  } else {
    const idToken = (req.headers.authorization || '').slice(7).trim();
    const mail = await sendVerificationEmail(idToken);
    if (!mail.ok) {
      if (mail.errorCode === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
        throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again later.');
      }
      if (mail.errorCode === 'OPERATION_NOT_ALLOWED' || mail.errorCode === 'PASSWORD_LOGIN_DISABLED') {
        throw new AppError(503, 'AUTH_PROVIDER_DISABLED', 'Email delivery is not enabled on the server');
      }
      throw new AppError(503, 'AUTH_UNAVAILABLE', 'The verification service is not available');
    }
  }
  await writeAudit({
    actor: actorFromRequest(req),
    action: 'auth.verification_resent',
    targetType: 'user',
    targetId: req.user.uid,
    targetLabel: email,
    metadata: { channel: config.firebase.useEmulators ? 'emulator' : 'email' },
    ...requestMeta(req)
  });
  res.json({ sent: true, alreadyVerified: false, devLink });
}));

router.get('/citizen-only-check', authenticate(), requireRole('citizen'), (req, res) => {
  res.json({ ok: true });
});

export default router;
