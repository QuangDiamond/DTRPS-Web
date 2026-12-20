import { useClientI18n } from '@/client/i18n/clientI18nContext';
import LegalLinks from '@/shared/components/LegalLinks';

export default function ClientLegalLinks() {
  const { lang } = useClientI18n();

  return <LegalLinks language={lang} />;
}
