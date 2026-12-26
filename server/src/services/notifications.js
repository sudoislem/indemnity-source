import { db, FieldValue } from '../firebase.js';
import { AppError } from '../utils/errors.js';
import { toIso } from '../utils/time.js';
import { writeAudit } from './audit.js';

function serializeNotification(id, data) {
  return {
    id,
    type: data.type,
    data: data.data || {},
    read: data.read === true,
    createdAt: toIso(data.createdAt)
  };
}

export async function listNotifications(user) {
  const snap = await db.collection('notifications').where('userId', '==', user.uid).limit(100).get();
  const items = snap.docs
    .map((doc) => serializeNotification(doc.id, doc.data()))
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  return {
    items,
    unreadCount: items.filter((item) => !item.read).length
  };
}

export async function markNotificationRead(user, notificationId) {
  const ref = db.collection('notifications').doc(notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  }
  if (snap.data().userId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot change this notification');
  }
  await ref.update({ read: true, readAt: FieldValue.serverTimestamp() });
  return { id: notificationId, read: true };
}

export async function markAllNotificationsRead(user) {
  const snap = await db.collection('notifications').where('userId', '==', user.uid).limit(100).get();
  const batch = db.batch();
  let changed = 0;
  snap.forEach((doc) => {
    if (doc.data().read !== true) {
      batch.update(doc.ref, { read: true, readAt: FieldValue.serverTimestamp() });
      changed += 1;
    }
  });
  if (changed > 0) {
    await batch.commit();
  }
  return { changed };
}

export async function clearContactNotification(user, notificationId, req = null) {
  if (!['employee', 'super_admin'].includes(user.role)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this action');
  }
  const ref = db.collection('notifications').doc(notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  }
  const notification = snap.data();
  if (notification.userId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot change this notification');
  }
  if (notification.type !== 'contact_message') {
    throw new AppError(400, 'INVALID_NOTIFICATION', 'Only contact message notifications can be cleared');
  }

  const data = notification.data || {};
  const contactId = typeof data.contactId === 'string' ? data.contactId : '';
  let contact = null;
  if (contactId) {
    const contactSnap = await db.collection('contactMessages').doc(contactId).get();
    if (contactSnap.exists) {
      contact = contactSnap.data();
    }
  }

  const targets = [ref];
  if (contactId) {
    const related = await db.collection('notifications').where('data.contactId', '==', contactId).get();
    const seen = new Set([ref.id]);
    related.forEach((doc) => {
      if (doc.data().type === 'contact_message' && !seen.has(doc.id)) {
        seen.add(doc.id);
        targets.push(doc.ref);
      }
    });
  }

  const details = {
    contactId,
    name: contact?.name || data.name || '',
    email: contact?.email || data.email || '',
    subject: contact?.subject || data.subject || '',
    message: contact?.message || data.message || '',
    notificationId,
    clearedNotifications: targets.length
  };

  await writeAudit({
    actor: { uid: user.uid, email: user.email, role: user.role },
    action: 'contact.responded',
    targetType: 'contact',
    targetId: contactId,
    targetLabel: details.subject || details.email || 'Contact message',
    metadata: details,
    ip: req?.ip || '',
    userAgent: req?.get?.('user-agent') || ''
  });

  const batch = db.batch();
  targets.forEach((targetRef) => batch.delete(targetRef));
  if (contactId) {
    batch.delete(db.collection('contactMessages').doc(contactId));
  }
  await batch.commit();

  return { success: true, cleared: targets.length, contactId };
}
