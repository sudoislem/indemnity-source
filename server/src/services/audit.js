import { db, FieldValue } from '../firebase.js';

export async function writeAudit({ actor, action, targetType, targetId, targetLabel, metadata, ip, userAgent }) {
  const entry = {
    actorUid: actor?.uid || 'system',
    actorEmail: actor?.email || 'system',
    actorRole: actor?.role || 'system',
    action,
    targetType: targetType || '',
    targetId: targetId || '',
    targetLabel: targetLabel || '',
    metadata: metadata || {},
    ip: ip || '',
    userAgent: userAgent || '',
    createdAt: FieldValue.serverTimestamp()
  };
  try {
    await db.collection('auditLogs').add(entry);
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      msg: 'audit_write_failed',
      action,
      error: error.message
    }));
  }
}

export function actorFromRequest(req) {
  return {
    uid: req.user?.uid || 'guest',
    email: req.user?.email || 'guest',
    role: req.user?.role || 'guest'
  };
}

export function requestMeta(req) {
  return {
    ip: req.ip || '',
    userAgent: req.get('user-agent') || ''
  };
}
