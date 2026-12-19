import { useState } from 'react';
import { PageHeader } from '@/shared/components';
import { ADMIN_ROOT_CRUMB } from '@/admin/constants/navigation';
import FormOptionsTab from './FormOptionsTab';
import PreferenceQuestionsTab from './PreferenceQuestionsTab';

type Tab = 'options' | 'questions';

/**
 * /admin/trip-preferences — tuỳ chọn trên form "Lập kế hoạch" (nhịp độ, phong cách ăn uống...)
 * và các câu hỏi cá nhân hóa sở thích (mục đích, phong cách, trải nghiệm, kỷ niệm), từng
 * hardcode ở frontend/backend, nay admin tự chỉnh được không cần redeploy.
 */
export default function TripPreferencesPage() {
  const [tab, setTab] = useState<Tab>('options');

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="border-b border-surface-container-high/60 pb-6">
        <PageHeader
          breadcrumbs={[ADMIN_ROOT_CRUMB, { label: 'Sở thích chuyến đi', icon: 'tune' }]}
          title="Sở thích chuyến đi"
          description="Quản lý các tuỳ chọn mà du khách điền khi lập kế hoạch và sở thích cá nhân hóa."
        />
      </div>

      <div className="flex gap-2 border-b border-surface-container-high/60">
        {(
          [
            ['options', 'Tuỳ chọn form'],
            ['questions', 'Câu hỏi cá nhân hóa'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`-mb-px border-b-2 px-3 pb-2.5 font-label-lg text-label-lg font-semibold ${
              tab === value
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'options' ? <FormOptionsTab /> : <PreferenceQuestionsTab />}
    </div>
  );
}
