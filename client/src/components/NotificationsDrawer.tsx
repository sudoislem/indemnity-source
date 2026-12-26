import { useCallback, useEffect, useState } from 'react';
import { ActionIcon, Button, Drawer, Indicator, Skeleton, Tooltip } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconBell, IconBellOff, IconCheck, IconFileDescription, IconMail, IconMessageCircle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDzd, formatDateTime } from '../lib/format';
import EmptyState from './EmptyState';

function notificationText(notification, t, language, dzdLabel) {
  const data = notification.data || {};
  if (notification.type === 'status_changed') {
    if (data.status === 'resolved') {
      return t('notifications.statusResolved', {
        code: data.claimCode,
        amount: formatDzd(data.amount, language, dzdLabel)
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
  const { user } = useAuth();
  const isMobile = useMediaQuery('(max-width: 48em)');
  const [opened, setOpened] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const language = i18n.language || 'en';
  const dzdLabel = t('common.dzd');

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
            <button
              key={notification.id}
              type="button"
              className={`notification-card ${notification.read ? '' : 'is-unread'}`}
              onClick={() => markRead(notification)}
              aria-label={`${notificationText(notification, t, language, dzdLabel)} ${notification.read ? '' : t('notifications.markRead')}`}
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
                  {notificationText(notification, t, language, dzdLabel)}
                </span>
                <span className="notification-time mono tnum">{formatDateTime(notification.createdAt, language)}</span>
              </span>
              {!notification.read ? <span className="unread-dot" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      </Drawer>
    </>
  );
}
