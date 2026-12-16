import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/admin/hooks';
import { systemAdminService } from '@/admin/services/systemAdminService';
import type {
  PlatformSettingsView,
  RecommendationSettings,
  SettingsSectionMeta,
} from '@/admin/types';
import { getErrorMessage } from '@/shared/utils/error';
import { inputClass } from '@/admin/pages/SystemSettings/systemSettingsUtils';
import { Field, SettingsCard } from './FormParts';

const modes = ['balanced', 'place', 'budget'] as const;
const fields = ['semantic', 'category', 'budget', 'rating'] as const;

export default function RecommendationTab({
  settings,
  meta,
  onSaved,
  onDirtyChange,
}: {
  settings: RecommendationSettings;
  meta: SettingsSectionMeta;
  onSaved: (view: PlatformSettingsView) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [editor, setEditor] = useState<{
    base: RecommendationSettings;
    draft: RecommendationSettings;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const draft = editor?.draft ?? settings;
  const dirty = editor !== null;
  const remoteChanged = dirty && JSON.stringify(settings) !== JSON.stringify(editor.base);
  const total = (mode: (typeof modes)[number]) =>
    fields.reduce((sum, field) => sum + draft[mode][field], 0);
  const valid = modes.every(
    (mode) =>
      total(mode) === 100 &&
      fields.every((field) => {
        const value = draft[mode][field];
        return Number.isInteger(value) && value >= 0 && value <= 100;
      }),
  );

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const save = async () => {
    if (!valid || !dirty || saving) return;
    setSaving(true);
    try {
      const saved = await systemAdminService.saveRecommendation(draft);
      onSaved(saved);
      setEditor(null);
      showToast(t('systemSettings.form.saved'));
    } catch (failure) {
      showToast(getErrorMessage(failure), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard
      title={t('systemSettings.recommendation.title')}
      subtitle={t('systemSettings.recommendation.subtitle')}
      icon="tune"
      meta={meta}
      dirty={dirty}
      saving={saving}
      saveDisabled={!valid}
      remoteChanged={remoteChanged}
      onSave={() => void save()}
      onDiscard={() => setEditor(null)}
    >
      <div className="grid gap-4 xl:grid-cols-3">
        {modes.map((mode) => (
          <fieldset
            key={mode}
            disabled={saving}
            className="admin-card-enter min-w-0 rounded-xl border border-outline-variant p-4 transition-colors duration-200 hover:border-primary/40"
          >
            <legend className="px-2 font-semibold text-on-surface">
              {t(`systemSettings.recommendation.${mode}`)}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {fields.map((field) => {
                const id = `recommendation-${mode}-${field}`;
                const value = draft[mode][field];
                const invalid = !Number.isInteger(value) || value < 0 || value > 100;
                return (
                  <Field
                    key={field}
                    id={id}
                    label={t(
                      `systemSettings.recommendation.${field === 'budget' ? 'budgetField' : field}`,
                    )}
                  >
                    <div className="relative">
                      <input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        step={1}
                        value={Number.isNaN(value) ? '' : value}
                        aria-invalid={invalid}
                        className={`${inputClass(invalid)} pr-9`}
                        onChange={(event) => {
                          const value = event.target.valueAsNumber;
                          setEditor((current) => {
                            const base = current?.base ?? settings;
                            const draft = current?.draft ?? settings;
                            const next = { ...draft, [mode]: { ...draft[mode], [field]: value } };
                            return JSON.stringify(next) === JSON.stringify(base)
                              ? null
                              : { base, draft: next };
                          });
                        }}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-on-surface-variant">
                        %
                      </span>
                    </div>
                  </Field>
                );
              })}
            </div>
            <p
              className={`mt-3 text-sm font-semibold transition-colors duration-200 ${total(mode) === 100 ? 'text-primary' : 'text-error'}`}
            >
              {t('systemSettings.recommendation.total', {
                value: Number.isFinite(total(mode)) ? total(mode) : '–',
              })}
            </p>
          </fieldset>
        ))}
      </div>
      {dirty && !valid && (
        <p role="status" className="mt-3 animate-[fadeIn_0.2s_ease-out] text-sm text-error">
          {t('systemSettings.recommendation.invalid')}
        </p>
      )}
    </SettingsCard>
  );
}
