import { Link } from 'react-router-dom';
import { legalLabels, legalPaths } from '@/shared/legal';

export default function LegalLinks({ language }: { language: 'vi' | 'en' }) {
  const labels = legalLabels[language];
  const linkClass = 'font-medium text-primary underline underline-offset-4 hover:text-client-primary-strong';

  return (
    <nav aria-label={labels.nav} className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
      <Link className={linkClass} to={legalPaths.privacy}>{labels.privacy}</Link>
      <Link className={linkClass} to={legalPaths.terms}>{labels.terms}</Link>
    </nav>
  );
}
