import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Modal } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { api, errorMessageKey } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

interface ResetEverythingDialogProps {
  opened: boolean;
  onClose: () => void;
}

export default function ResetEverythingDialog({ opened, onClose }: ResetEverythingDialogProps) {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (opened) {
      setStep(1);
      setBusy(false);
      setError('');
    }
  }, [opened]);

  const close = () => {
    if (busy) {
      return;
    }
    onClose();
  };

  const confirmReset = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/api/super-admin/reset-everything', { confirm: true });
      notifications.show({ color: 'indemnity', message: t('resetEverything.done'), autoClose: 5000 });
      await refreshProfile(true);
      onClose();
      navigate('/staff/dashboard', { replace: true });
    } catch (err) {
      setError(t(errorMessageKey(err)));
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        opened={opened && step === 1}
        onClose={close}
        title={t('resetEverything.step1Title')}
        size="md"
      >
        <div className="modal-body-stack">
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-accent" aria-hidden="true">
              <IconAlertTriangle size={22} stroke={1.6} />
            </span>
            <p>{t('resetEverything.step1Text')}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={close}>{t('common.cancel')}</Button>
            <Button color="orange" onClick={() => setStep(2)}>{t('resetEverything.continue')}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        opened={opened && step === 2}
        onClose={close}
        title={t('resetEverything.step2Title')}
        size="md"
      >
        <div className="modal-body-stack">
          {error ? (
            <Alert color="orange" variant="light" role="alert">{error}</Alert>
          ) : null}
          <div className="modal-icon-row">
            <span className="modal-icon modal-icon-red" aria-hidden="true">
              <IconTrash size={22} stroke={1.6} />
            </span>
            <p>{t('resetEverything.step2Text')}</p>
          </div>
          <div className="modal-actions">
            <Button variant="subtle" color="gray" onClick={close} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button
              color="orange"
              leftSection={<IconTrash size={16} aria-hidden="true" />}
              loading={busy}
              onClick={confirmReset}
            >
              {t('resetEverything.confirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
