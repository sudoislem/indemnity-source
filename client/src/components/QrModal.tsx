import { useEffect, useState } from 'react';
import { Button, CopyButton, Modal, Skeleton } from '@mantine/core';
import { IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';

export function verificationUrl(claimCode) {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}/verify/${claimCode}`;
}

export default function QrModal({ opened, onClose, claimCode }) {
  const { t } = useTranslation();
  const [dataUrl, setDataUrl] = useState('');
  const url = claimCode ? verificationUrl(claimCode) : '';

  useEffect(() => {
    let active = true;
    if (!opened || !url) {
      return undefined;
    }
    setDataUrl('');
    QRCode.toDataURL(url, {
      width: 420,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' }
    })
      .then((value) => {
        if (active) {
          setDataUrl(value);
        }
      })
      .catch(() => {
        if (active) {
          setDataUrl('');
        }
      });
    return () => {
      active = false;
    };
  }, [opened, url]);

  return (
    <Modal opened={opened} onClose={onClose} title={t('portal.qrTitle')} size="md">
      <div className="qr-modal-body">
        <div className="qr-panel">
          {dataUrl ? (
            <img src={dataUrl} alt={`${t('portal.qrTitle')} ${claimCode}`} width="260" height="260" />
          ) : (
            <Skeleton height={260} width={260} radius="sm" />
          )}
        </div>
        <div className="qr-code mono tnum">{claimCode}</div>
        <p className="muted-text qr-hint">{t('portal.qrHint')}</p>
        <div className="qr-link-row">
          <span className="qr-link mono" title={url}>{url}</span>
          <CopyButton value={url} timeout={1600}>
            {({ copied, copy }) => (
              <Button
                size="xs"
                variant="light"
                color="indemnity"
                onClick={copy}
                leftSection={copied ? <IconCheck size={14} aria-hidden="true" /> : <IconCopy size={14} aria-hidden="true" />}
                aria-label={t('portal.copyLink')}
              >
                {copied ? t('common.copied') : t('common.copy')}
              </Button>
            )}
          </CopyButton>
        </div>
        <Button
          component="a"
          href={url}
          target="_blank"
          rel="noreferrer"
          variant="default"
          fullWidth
          leftSection={<IconExternalLink size={16} aria-hidden="true" />}
        >
          {t('verify.check')}
        </Button>
      </div>
    </Modal>
  );
}
