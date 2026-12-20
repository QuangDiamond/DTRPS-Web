import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useClientI18n } from '@/client/i18n/clientI18nContext';
import { CLIENT_ROUTES } from '@/client/routePaths';
import LegalLinks from '@/client/ui/LegalLinks';
import BrandMark from '@/shared/components/BrandMark';

export const LEGAL_EMAIL = 'smarttravel.dtrps@gmail.com';

export interface LegalSection {
  title: string;
  body: ReactNode;
}

export default function LegalPageLayout({ title, sections }: { title: string; sections: LegalSection[] }) {
  const { lang, setLang } = useClientI18n();
  useEffect(() => {
    document.title = `${title} · SmartTravel`;
  }, [title]);

  return (
    <div lang={lang} className="min-h-screen bg-client-bg text-client-ink">
      <header className="border-b border-primary/15 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link to={CLIENT_ROUTES.HOME} aria-label="SmartTravel">
            <BrandMark subtitle="VIETNAM TRAVEL PLANNER" />
          </Link>
          <div role="group" aria-label={lang === 'vi' ? 'Ngôn ngữ' : 'Language'} className="flex rounded-full border border-primary/20 p-1">
            {(['vi', 'en'] as const).map((language) => (
              <button
                key={language}
                type="button"
                aria-pressed={lang === language}
                onClick={() => setLang(language)}
                className={`rounded-full px-3 py-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${lang === language ? 'bg-primary text-on-primary' : 'text-primary hover:bg-primary/10'}`}
              >
                {language.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10">
        <Link to={CLIENT_ROUTES.HOME} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/20 bg-white px-4 text-sm font-semibold text-primary hover:bg-primary/5">
          <span aria-hidden="true">←</span>
          {lang === 'vi' ? 'Về trang chủ' : 'Back to Home'}
        </Link>
        <article className="mt-5 rounded-3xl border border-primary/15 bg-white p-5 shadow-sm sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">{title}</h1>
          <div className="mt-7 divide-y divide-primary/10">
            {sections.map(({ title: heading, body }) => (
              <section key={heading} className="py-5 first:pt-0 last:pb-0">
                <h2 className="text-lg font-bold sm:text-xl">{heading}</h2>
                <div className="mt-2 break-words text-base leading-relaxed text-client-ink/85 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
                  {body}
                </div>
              </section>
            ))}
          </div>
        </article>
        <footer className="mt-6"><LegalLinks /></footer>
      </main>
    </div>
  );
}
