import { useTranslation } from 'react-i18next';
import ClaimForm from '../../components/ClaimForm';

export default function NewClaim() {
  const { t } = useTranslation();
  return (
    <div className="page-narrow">
      <header className="page-head">
        <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.newClaim')}</span>
        <h1>{t('claim.newTitle')}</h1>
        <p>{t('claim.newSubtitle')}</p>
      </header>
      <ClaimForm mode="new" />
    </div>
  );
}
