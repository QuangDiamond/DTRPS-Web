import { useEffect, useState } from 'react';
import { errorMessage } from '@/client/api/http';
import { referenceApi } from '@/client/api/referenceApi';
import type { FormOption, PreferenceQuestion } from '@/client/api/types';

/**
 * Tuỳ chọn admin-managed của một nhóm (đi cùng ai, ngân sách, nhịp độ, phong cách ăn uống...).
 * Thay cho các mảng hardcode cũ (COMPANION_OPTIONS, PLAN_BUDGET_OPTIONS, PACE_OPTIONS,
 * DiningStylePicker) — xem FormOptionService ở backend.
 */
export function useFormOptions(
  groupCode: 'COMPANION' | 'BUDGET' | 'PACE' | 'DINING_STYLE' | 'TRANSPORT',
) {
  const [options, setOptions] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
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
    };
  }, [groupCode]);

  return { options, loading, failed };
}

/** Câu hỏi cá nhân hóa (purpose/style/experience/memory...) — thay cho EXPERIENCE_QUESTIONS cũ. */
export function usePreferenceQuestions() {
  const [questions, setQuestions] = useState<PreferenceQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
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
    };
  }, []);

  return { questions, loading, failed };
}
