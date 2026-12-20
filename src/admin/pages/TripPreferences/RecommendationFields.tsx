import { useEffect, useState } from 'react';
import { placeCatalogService } from '@/admin/services/placeCatalogService';
import { formOptionService } from '@/admin/services/tripPreferencesService';
import type { RecommendationOptionConfig, FormOption } from '@/admin/types';
import { FormField } from '@/admin/pages/PlaceCatalog/components/EditorSection';
import { INPUT_CLASS } from '@/admin/pages/PlaceCatalog/placeEditorUtils';

type Categories = Awaited<ReturnType<typeof placeCatalogService.categories>>;

export default function RecommendationFields({ group, value, onChange }: {
  group: string;
  value: RecommendationOptionConfig;
  onChange: (value: RecommendationOptionConfig) => void;
}) {
  const [categories, setCategories] = useState<Categories | null>(null);
  const [styles, setStyles] = useState<FormOption[]>([]);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const usesCategories = ['DINING_STYLE', 'EXPERIENCE', 'SPECIAL_NEED', 'COMPANION'].includes(group);
  const [keywordsText, setKeywordsText] = useState(() => (value.matchingKeywords ?? []).join('\n'));
  useEffect(() => {
    if (!usesCategories) return;
    let current = true;
    Promise.all([
      placeCatalogService.categories(),
      group === 'SPECIAL_NEED' ? formOptionService.list('DINING_STYLE') : Promise.resolve([]),
    ]).then(([catalogue, choices]) => {
      if (current) {
        setCategories(catalogue);
        setStyles(choices);
        setError(false);
      }
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [group, retry, usesCategories]);

  const categoryChoices = (categories ?? []).filter((item) => group !== 'DINING_STYLE' || item.code === 'fnb')
    .flatMap((item) => item.subtypes);
  const text = (key: 'semanticPhrase' | 'recommendationReason' | 'recommendationCaution', label: string, maxLength: number) => (
    <FormField label={label} required={key === 'semanticPhrase'}>
      <input className={INPUT_CLASS} maxLength={maxLength} value={value[key] ?? ''}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
    </FormField>
  );
  const categoryPicker = (key: 'categoryCodes' | 'excludedCategoryCodes', label: string) => (
    <FormField label={label} hint="Giữ Ctrl hoặc Shift để chọn nhiều danh mục.">
      <select multiple className={INPUT_CLASS} value={value[key] ?? []}
        onChange={(event) => onChange({ ...value, [key]: Array.from(event.target.selectedOptions, (option) => option.value) })}>
        {categoryChoices.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        {(value[key] ?? []).filter((code) => !categoryChoices.some((item) => item.code === code))
          .map((code) => <option key={code} value={code}>{code} (đã lưu)</option>)}
      </select>
    </FormField>
  );

  return (
    <>
      {text('semanticPhrase', 'Cụm từ ngữ nghĩa', 500)}
      {group === 'PACE' && <FormField label="Số địa điểm dự kiến mỗi ngày" required>
        <input type="number" min={1} max={20} step={1} className={INPUT_CLASS} value={value.placesPerDay ?? ''}
          onChange={(event) => onChange({ ...value, placesPerDay: event.target.value ? Number(event.target.value) : null })} />
      </FormField>}
      {group === 'BUDGET' && <FormField label="Ngưỡng trên mỗi người (VND)" hint="Để trống cho mức không có ngưỡng trên.">
        <input type="number" min={0} step={0.01} className={INPUT_CLASS} value={value.budgetUpperBound ?? ''}
          onChange={(event) => onChange({ ...value, budgetUpperBound: event.target.value ? Number(event.target.value) : null })} />
      </FormField>}
      {group !== 'BUDGET' && <>
        <FormField label="Từ khóa khớp" hint="Mỗi dòng một từ khóa.">
          <textarea rows={3} className={INPUT_CLASS} value={keywordsText}
            onChange={(event) => {
              const next = event.target.value;
              setKeywordsText(next);
              onChange({ ...value, matchingKeywords: next.split('\n').map((word) => word.trim()).filter(Boolean) });
            }} />
        </FormField>
        {usesCategories && error && <button type="button" className="text-error underline" onClick={() => setRetry((n) => n + 1)}>
          Không tải được danh mục. Thử lại
        </button>}
        {usesCategories && !error && !categories && <p role="status">Đang tải danh mục…</p>}
        {usesCategories && categoryPicker('categoryCodes', 'Danh mục phù hợp')}
        {['SPECIAL_NEED', 'COMPANION'].includes(group) && categoryPicker('excludedCategoryCodes', 'Danh mục cần loại trừ')}
        {group === 'SPECIAL_NEED' && <>
          <FormField label="Phong cách ăn uống chọn sẵn">
            <select className={INPUT_CLASS} value={value.defaultDiningStyle ?? ''}
              onChange={(event) => onChange({ ...value, defaultDiningStyle: event.target.value || null })}>
              <option value="">Không chọn</option>
              {styles.map((style) => <option key={style.code} value={style.code}>{style.label}</option>)}
            </select>
          </FormField>
          <label className="flex gap-2">
            <input type="checkbox" checked={value.limitedMobility ?? false}
              onChange={(event) => onChange({ ...value, limitedMobility: event.target.checked })} />
            Cân nhắc mức độ vận động khi xếp hạng
          </label>
        </>}
        {text('recommendationReason', 'Lý do đề xuất khi khớp', 300)}
        {text('recommendationCaution', 'Cảnh báo', 300)}
      </>}
    </>
  );
}
