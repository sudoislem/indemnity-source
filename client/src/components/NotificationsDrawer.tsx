import { useCallback, useEffect, useState } from 'react';
import { ActionIcon, Alert, Button, Drawer, Indicator, Modal, Skeleton, Tooltip } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconBell, IconBellOff, IconCheck, IconFileDescription, IconMail, IconMessageCircle, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api, errorMessageKey } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatDateTime } from '../lib/format';
import EmptyState from './EmptyState';

function notificationText(notification, t, language) {
  const data = notification.data || {};
  if (notification.type === 'status_changed') {
    if (data.status === 'resolved') {
      return t('notifications.statusResolved', {
        code: data.claimCode,
        amount: formatNumber(data.amount, language)
      });
    }
    if (data.status === 'refused') {
      return t('notifications.statusRefused', { code: data.claimCode, reason: data.reason || '' });
    }
    return t('notifications.statusQueued', { code: data.claimCode });
  }
  if (notification.type === 'claim_note') {
    return t('notifications.claimNote', { code: data.claimCode, note: data.note || '' });
  }
  if (notification.type === 'contact_message') {
    return t('notifications.contactMessage', {
      name: data.name || data.email || '',
      subject: data.subject || '',
      message: data.message || ''
    });
  }
  return t('notifications.fallback', { code: data.claimCode || '' });
}

export default function NotificationBell() {
  const { t, i18n } = useTranslation();
  const { user, role } = useAuth();
  const isMobile = useMediaQuery('(max-width: 48em)');
  const [opened, setOpened] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [respondTarget, setRespondTarget] = useState(null);
  const [respondStep, setRespondStep] = useState(0);
  const [respondBusy, setRespondBusy] = useState(false);
  const [respondError, setRespondError] = useState('');
  const language = i18n.language || 'en';
  const canRespond = role === 'employee' || role === 'super_admin';

  const load = useCallback(async (showLoader = false) => {
    if (!user) {
      return;
    }
    if (showLoader) {
      setLoading(true);
    }
    try {
      const data = await api.get('/api/notifications');
      setItems(data.items || []);
      setUnread(data.unreadCount || 0);
    } catch {
      return;
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      setRespondTarget(null);
      setRespondStep(0);
      setRespondError('');
      return undefined;
    }
    load(false);
    const timer = window.setInterval(() => load(false), 60000);
    return () => window.clearInterval(timer);
  }, [user, load]);

  useEffect(() => {
    if (opened) {
      load(true);
    }
  }, [opened, load]);

  const markRead = async (notification) => {
    if (notification.read) {
      return;
    }
    setItems((current) => current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)));
    setUnread((current) => Math.max(0, current - 1));
    try {
      await api.patch(`/api/notifications/${notification.id}/read`, {});
    } catch {
      load(false);
    }
  };

  const markAll = async () => {
    try {
      await api.post('/api/notifications/read-all', {});
      setItems((current) => current.map((item) => ({ ...item, read: true })));
      setUnread(0);
    } catch {
      return;
    }
  };

  const openRespond = (notification) => {
    setRespondTarget(notification);
    setRespondStep(1);
    setRespondError('');
  };

  const closeRespond = () => {
    if (respondBusy) {
      return;
    }
    setRespondTarget(null);
    setRespondStep(0);
    setRespondError('');
  };

  const confirmRespond = async () => {
    if (!respondTarget || respondBusy) {
      return;
    }
    setRespondBusy(true);
    setRespondError('');
    try {
      await api.post(`/api/notifications/${respondTarget.id}/responded`, {});
      const contactId = respondTarget.data?.contactId;
      const matches = (item) => item.id === respondTarget.id || (contactId && item.data?.contactId === contactId);
      const removed = items.filter(matches);
      setItems((current) => current.filter((item) => !matches(item)));
      setUnread((current) => Math.max(0, current - removed.filter((item) => !item.read).length));
      setRespondBusy(false);
      setRespondTarget(null);
      setRespondStep(0);
      notifications.show({ color: 'indemnity', message: t('notifications.respondedDone'), autoClose: 4000 });
      load(false);
    } catch (error) {
      setRespondError(t(errorMessageKey(error)));
      setRespondBusy(false);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <>
      <Indicator disabled={unread === 0} label={unread > 99 ? '99+' : unread} size={16} color="indemnity" offset={4} withBorder>
        <Tooltip label={t('nav.notifications')} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            onClick={() => setOpened(true)}
            aria-label={t('nav.notifications')}
            className="header-icon-button"
          >
            <IconBell size={20} stroke={1.6} aria-hidden="true" />
          </ActionIcon>
        </Tooltip>
      </Indicator>
      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        position={i18n.dir() === 'rtl' ? 'left' : 'right'}
        size={isMobile ? '100%' : 'md'}
        title={t('notifications.title')}
      >
        <div className="notifications-toolbar">
          <span className="muted-text tnum">{unread} {t('notifications.unread')}</span>
          <Button
            size="xs"
            variant="subtle"
            color="indemnity"
            leftSection={<IconCheck size={15} aria-hidden="true" />}
            onClick={markAll}
            disabled={unread === 0}
          >
            {t('notifications.markAll')}
          </Button>
        </div>
        {loading && items.length === 0 ? (
          <div className="stack-md">
            {[0, 1, 2].map((item) => (
              <div key={item} className="notification-card">
                <Skeleton height={12} width="35%" mb={10} />
                <Skeleton height={10} width="90%" />
              </div>
            ))}
          </div>
        ) : null}
        {!loading && items.length === 0 ? (
          <EmptyState icon={IconBellOff} title={t('notifications.empty')} compact />
        ) : null}
        <div className="notification-list">
          {items.map((notification) => (
            <div
              key={notification.id}
              role="button"
              tabIndex={0}
              className={`notification-card ${notification.read ? '' : 'is-unread'}`}
              onClick={() => markRead(notification)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) {
                  return;
                }
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  markRead(notification);
                }
              }}
              aria-label={`${notificationText(notification, t, language)} ${notification.read ? '' : t('notifications.markRead')}`}
            >
              <span className="notification-icon" aria-hidden="true">
                {notification.type === 'contact_message'
                  ? <IconMail size={18} stroke={1.6} />
                  : notification.type === 'claim_note'
                    ? <IconMessageCircle size={18} stroke={1.6} />
                    : <IconFileDescription size={18} stroke={1.6} />}
              </span>
              <span className="notification-body">
                <span className="notification-text">
                  {notificationText(notification, t, language)}
                </span>
                <span className="notification-time mono tnum">{formatDateTime(notification.createdAt, language)}</span>
                {canRespond && notification.type === 'contact_message' ? (
                  <Button
                    size="compact-xs"
                    variant="light"
                    color="indemnity"
                    leftSection={<IconCheck size={13} aria-hidden="true" />}
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      openRespond(notification);
                    }}
                  >
                    {t('notifications.responded')}
                  </Button>
                ) : null}
              </span>
              {!notification.read ? <span className="unread-dot" aria-hidden="true" /> : null}
            </div>
          ))}
        </div>
      </Drawer>

      <Modal
        opened={Boolean(respondTarget) && respondStep === 1}
        onClose={closeRespond}
        title={t('notifications.respondedConfirm1Title')}
        size="md"
      >
        <div className="modal-body-stack">
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-accent" aria-hidden="true"><IconCheck size={22} stroke={1.6} /></span>
            <p>{t('notifications.respondedConfirm1Text')}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={closeRespond}>{t('common.cancel')}</Button>
            <Button color="indemnity" onClick={() => setRespondStep(2)}>{t('common.confirm')}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        opened={Boolean(respondTarget) && respondStep === 2}
        onClose={closeRespond}
        title={t('notifications.respondedConfirm2Title')}
        size="md"
      >
        <div className="modal-body-stack">
          {respondError ? (
            <Alert color="orange" variant="light" role="alert">{respondError}</Alert>
          ) : null}
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-red" aria-hidden="true"><IconTrash size={22} stroke={1.6} /></span>
            <p>{t('notifications.respondedConfirm2Text')}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={closeRespond} disabled={respondBusy}>{t('common.cancel')}</Button>
            <Button color="orange" onClick={confirmRespond} loading={respondBusy}>{t('notifications.respondedConfirm')}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
