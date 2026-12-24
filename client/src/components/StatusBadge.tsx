import { useTranslation } from 'react-i18next';

export default function StatusBadge({ status, size = 'md' }) {
  const { t } = useTranslation();
  return (
    <span className={`status-badge status-${status} status-${size}`}>
      <span className="status-dot" aria-hidden="true" />
      {t(`status.${status}`)}
    </span>
  );
}
