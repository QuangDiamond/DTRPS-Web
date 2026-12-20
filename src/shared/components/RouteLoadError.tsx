import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function RouteLoadError() {
  const error = useRouteError();
  const { i18n } = useTranslation();
  const english = i18n.language?.startsWith('en') ?? false;

  useEffect(() => {
    console.error('SmartTravel route failed to load', error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-slate-900">
      <section className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm" role="alert">
        <h1 className="text-xl font-bold">{english ? 'Unable to load this page' : 'Không tải được trang'}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {english
            ? 'Check your connection and reload to load the latest version.'
            : 'Kiểm tra kết nối và tải lại để mở phiên bản mới nhất.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          {english ? 'Reload page' : 'Tải lại trang'}
        </button>
      </section>
    </main>
  );
}
