import { auth, db } from '../firebase.js';
import { ROLES } from '../schemas.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function authenticate(options = {}) {
  const { allowUnverified = false } = options;
  return asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    }
    const token = header.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    }
    let decoded;
    try {
      decoded = await auth.verifyIdToken(token, true);
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Your session expired. Sign in again.');
    }
    const snap = await db.collection('users').doc(decoded.uid).get();
    if (!snap.exists) {
      throw new AppError(403, 'PROFILE_NOT_FOUND', 'No profile is linked to this account');
    }
    const profile = { uid: snap.id, ...snap.data() };
    if (profile.disabled === true) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
    }
    const databaseRole = profile.role;
    const claimRole = decoded.role;
    if (!ROLES.includes(databaseRole)) {
      throw new AppError(403, 'ROLE_MISMATCH', 'Account role is not valid');
    }
    if (databaseRole === 'citizen') {
      if (claimRole && claimRole !== 'citizen') {
        throw new AppError(403, 'ROLE_MISMATCH', 'Account role does not match');
      }
    } else if (claimRole !== databaseRole) {
      throw new AppError(403, 'ROLE_MISMATCH', 'Account role does not match');
    }
    if (!allowUnverified && decoded.email_verified !== true) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email address first');
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email || profile.email || '',
      role: databaseRole,
      profile,
      token: decoded
    };
    return next();
  });
}

export const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return next();
  }
  const token = header.slice(7).trim();
  if (!token) {
    return next();
  }
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Your session expired. Sign in again.');
  }
  const snap = await db.collection('users').doc(decoded.uid).get();
  if (!snap.exists) {
    return next();
  }
  const profile = { uid: snap.id, ...snap.data() };
  if (profile.disabled === true) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
  }
  req.user = {
    uid: decoded.uid,
    email: decoded.email || profile.email || '',
    role: profile.role,
    profile,
    token: decoded
  };
  return next();
});

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have access to this action'));
    }
    return next();
  };
}

export const requireStaff = [authenticate(), requireRole('employee', 'super_admin')];
export const requireSuperAdmin = [authenticate(), requireRole('super_admin')];
