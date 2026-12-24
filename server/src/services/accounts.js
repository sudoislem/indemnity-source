import { randomInt } from 'node:crypto';
import { auth, db, FieldValue } from '../firebase.js';
import { getPlaceNames } from '../data/wilayas.js';
import { AppError, paginate } from '../utils/errors.js';
import { isAtLeast18, toIso } from '../utils/time.js';
import { actorFromRequest, requestMeta, writeAudit } from './audit.js';
import { sendPasswordResetEmail } from './identity.js';

export function sanitizeProfile(uid, data) {
  return {
    uid,
    role: data.role,
    firstName: data.firstName || '',
    lastName: data.lastName || '',
    displayName: data.displayName || `${data.firstName || ''} ${data.lastName || ''}`.trim(),
    username: data.username || '',
    email: data.email || '',
    phone: data.phone || '',
    dateOfBirth: data.dateOfBirth || '',
    wilayaCode: data.wilayaCode || '',
    communeCode: data.communeCode || '',
    wilaya: data.wilaya || null,
    commune: data.commune || null,
    disabled: data.disabled === true,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt)
  };
}

function assertPlace(wilayaCode, communeCode) {
  const place = getPlaceNames(wilayaCode, communeCode);
  if (!place) {
    throw new AppError(400, 'INVALID_PLACE', 'Choose a valid wilaya and commune', {
      wilayaCode: 'Choose a valid wilaya and commune'
    });
  }
  return place;
}

function assertAdult(dateOfBirth) {
  if (!isAtLeast18(dateOfBirth)) {
    throw new AppError(403, 'UNDERAGE', 'You must be 18 or older to use this platform', {
      dateOfBirth: 'You must be 18 or older'
    });
  }
}

function usernameCandidate(email) {
  const base = String(email || 'citizen')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 16) || 'citizen';
  return `${base}${randomInt(1000, 9999)}`.slice(0, 24);
}

export async function reserveUsername(uid, username, previousUsername) {
  const next = String(username || '').trim().toLowerCase();
  const ref = db.collection('usernames').doc(next);
  const previousRef = previousUsername && previousUsername !== next
    ? db.collection('usernames').doc(previousUsername)
    : null;
  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    if (snap.exists && snap.data().uid !== uid) {
      throw new AppError(409, 'USERNAME_TAKEN', 'This username is already in use', {
        username: 'This username is already in use'
      });
    }
    if (previousRef) {
      const previousSnap = await transaction.get(previousRef);
      if (previousSnap.exists && previousSnap.data().uid === uid) {
        transaction.delete(previousRef);
      }
    }
    transaction.set(ref, { uid, updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function generateUniqueUsername(uid, email) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = usernameCandidate(email);
    try {
      await reserveUsername(uid, candidate, '');
      return candidate;
    } catch (error) {
      if (!(error instanceof AppError) || error.code !== 'USERNAME_TAKEN') {
        throw error;
      }
    }
  }
  throw new AppError(500, 'USERNAME_FAILED', 'Could not create a username');
}

export async function ensureUsernameAvailable(username) {
  const snap = await db.collection('usernames').doc(username).get();
  if (snap.exists) {
    throw new AppError(409, 'USERNAME_TAKEN', 'This username is already in use', {
      username: 'This username is already in use'
    });
  }
}

function mapAuthCreateError(error) {
  const code = error?.code || '';
  if (code === 'auth/email-already-exists') {
    return new AppError(409, 'EMAIL_IN_USE', 'An account already uses this email', {
      email: 'An account already uses this email'
    });
  }
  if (code === 'auth/invalid-password' || code === 'auth/invalid-email') {
    return new AppError(400, 'VALIDATION_ERROR', 'Check the account details');
  }
  return error;
}

export async function createAccount({ req, input, role }) {
  if (!['citizen', 'employee'].includes(role)) {
    throw new AppError(400, 'INVALID_ROLE', 'Role is not valid');
  }
  const place = assertPlace(input.wilayaCode, input.communeCode);
  assertAdult(input.dateOfBirth);
  const email = input.email.toLowerCase();
  if (input.username) {
    await ensureUsernameAvailable(input.username);
  }
  const fullName = `${input.firstName} ${input.lastName}`.trim();
  let createdUser;
  try {
    createdUser = await auth.createUser({
      email,
      password: input.password,
      emailVerified: true,
      displayName: fullName
    });
  } catch (error) {
    throw mapAuthCreateError(error);
  }
  try {
    const username = input.username || await generateUniqueUsername(createdUser.uid, email);
    if (input.username) {
      await reserveUsername(createdUser.uid, username, '');
    }
    await auth.setCustomUserClaims(createdUser.uid, { role });
    const profile = {
      uid: createdUser.uid,
      role,
      firstName: input.firstName,
      lastName: input.lastName,
      displayName: fullName,
      username,
      email,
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
    await db.collection('users').doc(createdUser.uid).set(profile);
    const action = role === 'citizen' ? 'citizen.created' : 'employee.created';
    await writeAudit({
      actor: actorFromRequest(req),
      action,
      targetType: 'user',
      targetId: createdUser.uid,
      targetLabel: email,
      metadata: { role, username, wilayaCode: input.wilayaCode },
      ...requestMeta(req)
    });
    const snap = await db.collection('users').doc(createdUser.uid).get();
    return sanitizeProfile(createdUser.uid, snap.data());
  } catch (error) {
    await Promise.allSettled([
      auth.deleteUser(createdUser.uid),
      db.collection('users').doc(createdUser.uid).delete()
    ]);
    throw error;
  }
}

export async function listAccounts(role, query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 10));
  const snap = await db.collection('users').where('role', '==', role).limit(500).get();
  let items = snap.docs.map((doc) => sanitizeProfile(doc.id, doc.data()));
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  if (search) {
    items = items.filter((item) => [
      item.firstName,
      item.lastName,
      item.displayName,
      item.username,
      item.email,
      item.phone,
      item.wilaya?.en,
      item.wilaya?.fr,
      item.wilaya?.ar
    ].filter(Boolean).join(' ').toLowerCase().includes(search));
  }
  items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const result = paginate(items, page, pageSize);
  return { ...result, pagination: { ...result.pagination, pageSize } };
}

async function getTargetAccount(uid, expectedRole) {
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
  }
  const data = snap.data();
  if (data.role !== expectedRole) {
    throw new AppError(403, 'ROLE_GUARD', 'This action is not allowed for this account role');
  }
  return { uid, ...data };
}

function guardSelf(req, uid) {
  if (req.user?.uid === uid) {
    throw new AppError(403, 'SELF_ACTION_FORBIDDEN', 'You cannot change your own account here');
  }
}

export async function updateAccount({ req, uid, input, expectedRole, actionPrefix }) {
  guardSelf(req, uid);
  const target = await getTargetAccount(uid, expectedRole);
  const updates = { updatedAt: FieldValue.serverTimestamp() };
  if (input.username !== undefined && input.username !== target.username) {
    await reserveUsername(uid, input.username, target.username);
    updates.username = input.username;
  }
  if (input.displayName !== undefined && input.displayName !== target.displayName) {
    updates.displayName = input.displayName;
    await auth.updateUser(uid, { displayName: input.displayName });
  }
  if (Object.keys(updates).length === 1) {
    return sanitizeProfile(uid, target);
  }
  await db.collection('users').doc(uid).update(updates);
  const snap = await db.collection('users').doc(uid).get();
  await writeAudit({
    actor: actorFromRequest(req),
    action: `${actionPrefix}.updated`,
    targetType: 'user',
    targetId: uid,
    targetLabel: target.email,
    metadata: {
      displayName: updates.displayName ?? target.displayName,
      username: updates.username ?? target.username
    },
    ...requestMeta(req)
  });
  return sanitizeProfile(uid, snap.data());
}

export async function setAccountDisabled({ req, uid, disabled, expectedRole, actionPrefix }) {
  guardSelf(req, uid);
  const target = await getTargetAccount(uid, expectedRole);
  await auth.updateUser(uid, { disabled });
  if (disabled) {
    await auth.revokeRefreshTokens(uid);
  }
  await db.collection('users').doc(uid).update({
    disabled,
    disabledAt: disabled ? FieldValue.serverTimestamp() : null,
    updatedAt: FieldValue.serverTimestamp()
  });
  const snap = await db.collection('users').doc(uid).get();
  await writeAudit({
    actor: actorFromRequest(req),
    action: `${actionPrefix}.${disabled ? 'disabled' : 'enabled'}`,
    targetType: 'user',
    targetId: uid,
    targetLabel: target.email,
    metadata: { disabled },
    ...requestMeta(req)
  });
  return sanitizeProfile(uid, snap.data());
}

export async function deleteAccount({ req, uid, expectedRole, actionPrefix }) {
  guardSelf(req, uid);
  const target = await getTargetAccount(uid, expectedRole);
  await Promise.allSettled([
    target.username ? db.collection('usernames').doc(target.username).delete() : Promise.resolve(),
    db.collection('users').doc(uid).delete()
  ]);
  await auth.deleteUser(uid);
  await writeAudit({
    actor: actorFromRequest(req),
    action: `${actionPrefix}.deleted`,
    targetType: 'user',
    targetId: uid,
    targetLabel: target.email,
    metadata: { role: expectedRole, username: target.username || '' },
    ...requestMeta(req)
  });
  return { uid, deleted: true };
}

export async function triggerAccountPasswordReset({ req, uid, expectedRole, actionPrefix }) {
  guardSelf(req, uid);
  const target = await getTargetAccount(uid, expectedRole);
  const result = await sendPasswordResetEmail(target.email);
  let resetLink;
  if (!result.ok) {
    try {
      resetLink = await auth.generatePasswordResetLink(target.email);
    } catch {
      resetLink = undefined;
    }
  }
  await writeAudit({
    actor: actorFromRequest(req),
    action: `${actionPrefix}.password_reset`,
    targetType: 'user',
    targetId: uid,
    targetLabel: target.email,
    metadata: { emailSent: result.ok },
    ...requestMeta(req)
  });
  return { uid, emailSent: result.ok, resetLink: resetLink || null };
}

export async function setAccountPassword({ req, uid, expectedRole, actionPrefix, password }) {
  guardSelf(req, uid);
  const target = await getTargetAccount(uid, expectedRole);
  await auth.updateUser(uid, { password });
  await db.collection('users').doc(uid).update({ updatedAt: FieldValue.serverTimestamp() });
  await writeAudit({
    actor: actorFromRequest(req),
    action: `${actionPrefix}.password_set`,
    targetType: 'user',
    targetId: uid,
    targetLabel: target.email,
    metadata: { role: expectedRole },
    ...requestMeta(req)
  });
  return { uid, updated: true };
}

export async function listAuditLogs(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 15));
  const snap = await db.collection('auditLogs').orderBy('createdAt', 'desc').limit(1000).get();
  let items = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      actorUid: data.actorUid,
      actorEmail: data.actorEmail,
      actorRole: data.actorRole,
      action: data.action,
      targetType: data.targetType,
      targetId: data.targetId,
      targetLabel: data.targetLabel,
      metadata: data.metadata || {},
      createdAt: toIso(data.createdAt)
    };
  });
  const actor = typeof query.actor === 'string' ? query.actor.trim().toLowerCase() : '';
  const action = typeof query.action === 'string' ? query.action.trim().toLowerCase() : '';
  const dateFrom = typeof query.dateFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom) ? query.dateFrom : '';
  const dateTo = typeof query.dateTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo) ? query.dateTo : '';
  if (actor) {
    items = items.filter((item) => [
      item.actorEmail,
      item.actorUid,
      item.actorRole
    ].filter(Boolean).join(' ').toLowerCase().includes(actor));
  }
  if (action) {
    items = items.filter((item) => item.action.toLowerCase().includes(action));
  }
  if (dateFrom) {
    const from = new Date(`${dateFrom}T00:00:00.000Z`).getTime();
    items = items.filter((item) => new Date(item.createdAt).getTime() >= from);
  }
  if (dateTo) {
    const to = new Date(`${dateTo}T23:59:59.999Z`).getTime();
    items = items.filter((item) => new Date(item.createdAt).getTime() <= to);
  }
  const result = paginate(items, page, pageSize);
  return {
    ...result,
    pagination: { ...result.pagination, pageSize },
    actions: [...new Set(snap.docs.map((doc) => doc.data().action))].sort()
  };
}
