import { type FormEvent, useEffect, useState } from 'react';
import { Button, Icon, Modal, PageLoader, ToggleSwitch } from '@/shared/components';
import { useToast } from '@/admin/hooks/useToast';
import { formOptionService } from '@/admin/services/tripPreferencesService';
import type { FormOption, FormOptionGroup, RecommendationOptionConfig } from '@/admin/types';
import RecommendationFields from './RecommendationFields';
import { getErrorMessage } from '@/shared/utils/error';
import { FormField } from '@/admin/pages/PlaceCatalog/components/EditorSection';
import { INPUT_CLASS } from '@/admin/pages/PlaceCatalog/placeEditorUtils';
import { slugifyCode } from './slugifyCode';

interface ExtraField {
  key: string;
  label: string;
  hint?: string;
  multiline?: boolean;
}

/** Các trường phụ hiển thị thành ô nhập riêng cho từng nhóm — admin không cần biết đến JSON. */
const EXTRA_FIELDS: Record<string, ExtraField[]> = {
  PACE: [
    { key: 'description', label: 'Mô tả chi tiết', multiline: true },
  ],
};

interface Draft {
  /** undefined = thêm mới */
  option?: FormOption;
  code?: string;
  recommendationConfig: RecommendationOptionConfig;
  label: string;
  icon: string;
  /** Giá trị của các trường phụ (xem EXTRA_FIELDS), theo key */
  extraValues: Record<string, string>;
  sortOrder: number;
}

/**
 * Tab "Tuỳ chọn form" trong trang Sở thích chuyến đi — quản lý các nhóm lựa chọn phẳng
 * (nhịp độ, phong cách ăn uống...) từng được hardcode ở frontend/backend.
 */
export default function FormOptionsTab() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<FormOptionGroup[] | null>(null);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [options, setOptions] = useState<FormOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    formOptionService
      .groups()
      .then((next) => {
        if (!active) return;
        setGroups(next);
        setActiveGroup((current) => current ?? next[0]?.code ?? null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeGroup) return;
    let active = true;
    setOptions(null);
    setError(null);
    formOptionService
      .list(activeGroup)
      .then((next) => {
        if (active) setOptions(next);
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError));
      });
    return () => {
      active = false;
    };
  }, [activeGroup, retry]);

  if (error && !groups) {
    return <p className="font-body-sm text-body-sm text-error">{error}</p>;
  }
  if (!groups) return <PageLoader />;

  const toggle = async (option: FormOption) => {
    setToggling(option.id);
    try {
      const updated = await formOptionService.changeStatus(option.id, !option.active);
      setOptions((current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      );
      showToast(updated.active ? `Đã bật "${updated.label}"` : `Đã tắt "${updated.label}"`);
    } catch (toggleError) {
      showToast(getErrorMessage(toggleError), 'error');
    } finally {
      setToggling(null);
    }
  };

  const extraFields = EXTRA_FIELDS[activeGroup ?? ''] ?? [];

  const openNew = () => {
    setDraftError('');
    setDraft({
      recommendationConfig: {},
      label: '',
      icon: '',
      extraValues: Object.fromEntries(extraFields.map((field) => [field.key, ''])),
      sortOrder: (options?.length ?? 0) + 1,
    });
  };

  const existingCodes = () => (options ?? []).map((item) => item.code);

  const openEdit = (option: FormOption) => {
    setDraftError('');
    setDraft({
      option,
      recommendationConfig: option.recommendationConfig ?? {},
      label: option.label,
      icon: option.icon ?? '',
      extraValues: Object.fromEntries(
        extraFields.map((field) => [field.key, String(option.extra?.[field.key] ?? '')]),
      ),
      sortOrder: option.sortOrder,
    });
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || !activeGroup) return;
    if (draft.label.trim().length < 1) {
      setDraftError('Vui lòng nhập nhãn hiển thị.');
      return;
    }
    const code = draft.option?.code ?? (draft.code?.trim() || slugifyCode(draft.label, existingCodes()));
    if (!/^[a-zA-Z0-9_]{1,50}$/.test(code) || !draft.recommendationConfig.semanticPhrase?.trim()) {
      setDraftError('Mã chỉ gồm chữ, số và dấu gạch dưới. Hãy nhập cụm từ ngữ nghĩa.');
      return;
    }
    setSaving(true);
    setDraftError('');
    // Giữ nguyên các khoá cũ (nếu có) ngoài những trường đang hiển thị, chỉ cập nhật trường đang sửa.
    const mergedExtra: Record<string, unknown> = { ...(draft.option?.extra ?? {}) };
    extraFields.forEach((field) => {
      const value = draft.extraValues[field.key]?.trim();
      if (value) mergedExtra[field.key] = value;
      else delete mergedExtra[field.key];
    });
    const extra = Object.keys(mergedExtra).length > 0 ? mergedExtra : null;
    const input = {
      code,
      label: draft.label.trim(),
      icon: draft.icon.trim() || null,
      extra,
      recommendationConfig: draft.recommendationConfig,
      sortOrder: draft.sortOrder,
    };
    try {
      const saved = draft.option
        ? await formOptionService.update(draft.option.id, input)
        : await formOptionService.create(activeGroup, input);
      setOptions((current) => {
        const rest = (current ?? []).filter((item) => item.id !== saved.id);
        return [...rest, saved].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      showToast(draft.option ? 'Đã lưu thay đổi.' : 'Đã thêm tuỳ chọn mới.');
      setDraft(null);
    } catch (saveError) {
      setDraftError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {groups.map((group) => (
          <button
            key={group.code}
            type="button"
            onClick={() => setActiveGroup(group.code)}
            className={`rounded-full px-4 py-1.5 font-label-md text-label-md font-semibold ${
              activeGroup === group.code
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            {group.label}
          </button>
        ))}
        <Button size="sm" variant="secondary" icon="add" className="ml-auto" onClick={openNew}>
          Thêm tuỳ chọn
        </Button>
      </div>

      {error && !options ? (
        <div className="flex items-center gap-3">
          <p className="font-body-sm text-body-sm text-error">{error}</p>
          <Button size="sm" variant="secondary" onClick={() => setRetry((n) => n + 1)}>
            Thử lại
          </Button>
        </div>
      ) : !options ? (
        <PageLoader />
      ) : options.length === 0 ? (
        <p className="font-body-sm text-body-sm text-outline italic">Chưa có tuỳ chọn nào.</p>
      ) : (
        <ul className="divide-y divide-surface-container rounded-2xl bg-surface-container-lowest px-4 shadow-sm">
          {options
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((option) => (
              <li key={option.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-label-md text-label-md font-semibold ${
                      option.active ? 'text-on-surface' : 'text-outline line-through'
                    }`}
                  >
                    {option.label}
                  </span>
                  <span className="block truncate font-body-sm text-body-sm text-outline">
                    <code>{option.code}</code>
                    {extraFields.length > 0 &&
                      Boolean(option.extra?.[extraFields[0].key]) &&
                      ` · ${String(option.extra?.[extraFields[0].key])}`}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="Sửa"
                  onClick={() => openEdit(option)}
                  className="text-outline hover:text-primary"
                >
                  <Icon name="edit" className="text-[18px]" />
                </button>
                <ToggleSwitch
                  checked={option.active}
                  disabled={toggling === option.id}
                  onChange={() => void toggle(option)}
                  label={option.active ? 'Đang bật' : 'Đang tắt'}
                />
              </li>
            ))}
        </ul>
      )}

      {draft && (
        <Modal
          onClose={() => !saving && setDraft(null)}
          title={draft.option ? 'Sửa tuỳ chọn' : 'Thêm tuỳ chọn mới'}
        >
          <form onSubmit={(event) => void save(event)} noValidate className="flex flex-col gap-4">
            {!draft.option && <FormField label="Mã tùy chọn" hint="Có thể để trống để tạo mã từ tên. Mã được giữ cố định sau khi lưu.">
              <input className={INPUT_CLASS} maxLength={50} value={draft.code ?? ''}
                onChange={(event) => setDraft({ ...draft, code: event.target.value })} />
            </FormField>}
            <RecommendationFields group={activeGroup ?? ''} value={draft.recommendationConfig}
              onChange={(recommendationConfig) => setDraft({ ...draft, recommendationConfig })} />
            <FormField label="Nhãn hiển thị" required>
              <input
                value={draft.label}
                maxLength={150}
                placeholder="Thư giãn"
                onChange={(event) => setDraft({ ...draft, label: event.target.value })}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Icon" hint="Tên icon (tuỳ chọn, để trống nếu không dùng).">
              <input
                value={draft.icon}
                maxLength={50}
                onChange={(event) => setDraft({ ...draft, icon: event.target.value })}
                className={INPUT_CLASS}
              />
            </FormField>
            {extraFields.map((field) =>
              field.multiline ? (
                <FormField key={field.key} label={field.label} hint={field.hint}>
                  <textarea
                    rows={3}
                    value={draft.extraValues[field.key] ?? ''}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        extraValues: { ...draft.extraValues, [field.key]: event.target.value },
                      })
                    }
                    className={`${INPUT_CLASS} resize-y`}
                  />
                </FormField>
              ) : (
                <FormField key={field.key} label={field.label} hint={field.hint}>
                  <input
                    value={draft.extraValues[field.key] ?? ''}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        extraValues: { ...draft.extraValues, [field.key]: event.target.value },
                      })
                    }
                    className={INPUT_CLASS}
                  />
                </FormField>
              ),
            )}
            <FormField label="Thứ tự hiển thị" required>
              <input
                type="number"
                value={draft.sortOrder}
                onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value) })}
                className={INPUT_CLASS}
              />
            </FormField>
            {draft.option && (
              <p className="font-label-sm text-label-sm text-outline">
                Mã hệ thống: <code>{draft.option.code}</code> — mã này hệ thống tự đặt lúc tạo, dùng
                để lưu trữ nội bộ, không hiển thị cho người dùng và không đổi được.
              </p>
            )}
            {draftError && <p className="font-label-sm text-label-sm text-error">{draftError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="neutral" disabled={saving} onClick={() => setDraft(null)}>
                Hủy
              </Button>
              <Button type="submit" icon="save" loading={saving}>
                Lưu
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
