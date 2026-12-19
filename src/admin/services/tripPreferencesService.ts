/**
 * Tuỳ chọn form "Lập kế hoạch" (nhịp độ, phong cách ăn uống...) và câu hỏi cá nhân hóa sở thích
 * (admin) — luôn gọi API thật /admin/form-options, /admin/preference-questions.
 */
import type {
  FormOption,
  FormOptionGroup,
  FormOptionInput,
  PreferenceQuestion,
  PreferenceQuestionInput,
  PreferenceQuestionOption,
  PreferenceQuestionOptionInput,
} from '@/admin/types';
import { ENDPOINTS } from './endpoints';
import { apiRequest } from './httpClient';

interface ApiFormOption {
  id: number;
  code: string;
  label: string;
  icon: string | null;
  extra: Record<string, unknown> | null;
  sortOrder: number;
  active: boolean;
}

interface ApiQuestionOption {
  id: number;
  code: string;
  emoji: string | null;
  label: string;
  sortOrder: number;
  active: boolean;
}

interface ApiQuestion {
  id: number;
  code: string;
  icon: string | null;
  title: string;
  subtitle: string | null;
  sortOrder: number;
  active: boolean;
  options: ApiQuestionOption[];
}

const toFormOption = (option: ApiFormOption): FormOption => ({ ...option, id: String(option.id) });

const toQuestionOption = (option: ApiQuestionOption): PreferenceQuestionOption => ({
  ...option,
  id: String(option.id),
});

const toQuestion = (question: ApiQuestion): PreferenceQuestion => ({
  ...question,
  id: String(question.id),
  options: question.options.map(toQuestionOption),
});

export const formOptionService = {
  groups: (): Promise<FormOptionGroup[]> => apiRequest(ENDPOINTS.formOptions.groups),

  list: async (groupCode: string): Promise<FormOption[]> =>
    (await apiRequest<ApiFormOption[]>(ENDPOINTS.formOptions.list(groupCode))).map(toFormOption),

  create: async (groupCode: string, input: FormOptionInput): Promise<FormOption> =>
    toFormOption(
      await apiRequest<ApiFormOption>(ENDPOINTS.formOptions.create(groupCode), {
        method: 'POST',
        body: input,
      }),
    ),

  update: async (optionId: string, input: FormOptionInput): Promise<FormOption> =>
    toFormOption(
      await apiRequest<ApiFormOption>(ENDPOINTS.formOptions.update(optionId), {
        method: 'PUT',
        body: input,
      }),
    ),

  changeStatus: async (optionId: string, active: boolean): Promise<FormOption> =>
    toFormOption(
      await apiRequest<ApiFormOption>(ENDPOINTS.formOptions.status(optionId), {
        method: 'PUT',
        body: { active },
      }),
    ),
};

export const preferenceQuestionService = {
  list: async (): Promise<PreferenceQuestion[]> =>
    (await apiRequest<ApiQuestion[]>(ENDPOINTS.preferenceQuestions.list)).map(toQuestion),

  createQuestion: async (input: PreferenceQuestionInput): Promise<PreferenceQuestion> =>
    toQuestion(
      await apiRequest<ApiQuestion>(ENDPOINTS.preferenceQuestions.create, {
        method: 'POST',
        body: input,
      }),
    ),

  updateQuestion: async (
    questionId: string,
    input: PreferenceQuestionInput,
  ): Promise<PreferenceQuestion> =>
    toQuestion(
      await apiRequest<ApiQuestion>(ENDPOINTS.preferenceQuestions.update(questionId), {
        method: 'PUT',
        body: input,
      }),
    ),

  changeQuestionStatus: async (
    questionId: string,
    active: boolean,
  ): Promise<PreferenceQuestion> =>
    toQuestion(
      await apiRequest<ApiQuestion>(ENDPOINTS.preferenceQuestions.status(questionId), {
        method: 'PUT',
        body: { active },
      }),
    ),

  createOption: async (
    questionId: string,
    input: PreferenceQuestionOptionInput,
  ): Promise<PreferenceQuestionOption> =>
    toQuestionOption(
      await apiRequest<ApiQuestionOption>(ENDPOINTS.preferenceQuestions.createOption(questionId), {
        method: 'POST',
        body: input,
      }),
    ),

  updateOption: async (
    optionId: string,
    input: PreferenceQuestionOptionInput,
  ): Promise<PreferenceQuestionOption> =>
    toQuestionOption(
      await apiRequest<ApiQuestionOption>(ENDPOINTS.preferenceQuestions.updateOption(optionId), {
        method: 'PUT',
        body: input,
      }),
    ),

  changeOptionStatus: async (
    optionId: string,
    active: boolean,
  ): Promise<PreferenceQuestionOption> =>
    toQuestionOption(
      await apiRequest<ApiQuestionOption>(ENDPOINTS.preferenceQuestions.optionStatus(optionId), {
        method: 'PUT',
        body: { active },
      }),
    ),
};
