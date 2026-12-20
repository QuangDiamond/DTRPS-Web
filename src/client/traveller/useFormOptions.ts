import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '@/client/api/http';
import { referenceApi } from '@/client/api/referenceApi';
import type { FormOption, PreferenceQuestion } from '@/client/api/types';

/**
 * Tuỳ chọn admin-managed của một nhóm (đi cùng ai, ngân sách, nhịp độ, phong cách ăn uống...).
 * Thay cho các mảng hardcode cũ (COMPANION_OPTIONS, PLAN_BUDGET_OPTIONS, PACE_OPTIONS,
 * DiningStylePicker) — xem FormOptionService ở backend.
 */
export function useFormOptions(
  groupCode: 'COMPANION' | 'BUDGET' | 'PACE' | 'DINING_STYLE' | 'TRANSPORT' | 'SPECIAL_NEED',
  enabled = true,
) {
  const [options, setOptions] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!enabled) return;
    window.addEventListener('focus', reload);
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    referenceApi
      .formOptions(groupCode)
      .then((result) => {
        if (!cancelled) setOptions(result);
      })
      .catch((failure) => {
        if (!cancelled) {
          setFailed(true);
          console.error(errorMessage(failure));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      window.removeEventListener('focus', reload);
    };
  }, [groupCode, enabled, reload, version]);

  return { options, loading, failed, reload };
}

/** Câu hỏi cá nhân hóa (purpose/style/experience/memory...) — thay cho EXPERIENCE_QUESTIONS cũ. */
export function usePreferenceQuestions() {
  const [questions, setQuestions] = useState<PreferenceQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    window.addEventListener('focus', reload);
    referenceApi
      .preferenceQuestions()
      .then((result) => {
        if (!cancelled) setQuestions(result);
      })
      .catch((failure) => {
        if (!cancelled) {
          setFailed(true);
          console.error(errorMessage(failure));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      window.removeEventListener('focus', reload);
    };
  }, [reload, version]);

  return { questions, loading, failed, reload };
}
