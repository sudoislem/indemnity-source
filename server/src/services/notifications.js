import { db, FieldValue } from '../firebase.js';
import { AppError } from '../utils/errors.js';
import { toIso } from '../utils/time.js';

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
