
import { clientRequest } from './http';
import type { CategoryGroup, FormOption, PreferenceQuestion, ReferenceItem } from './types';

export const referenceApi = {
  // GET /api/reference/provinces
  provinces: () =>
    clientRequest<ReferenceItem[]>('/reference/provinces', {
      auth: false,
    }),

  // GET /api/reference/categories
  categories: () =>
    clientRequest<CategoryGroup[]>('/reference/categories', {
      auth: false,
    }),

  // GET /api/reference/interests
  interests: () =>
    clientRequest<ReferenceItem[]>('/reference/interests'),

  // GET /api/reference/special-needs
  specialNeeds: () =>
    clientRequest<ReferenceItem[]>('/reference/special-needs'),

  /** GET /api/reference/form-options/{groupCode} — admin-managed, xem FormOptionService. */
  formOptions: (groupCode: 'COMPANION' | 'BUDGET' | 'PACE' | 'DINING_STYLE' | 'TRANSPORT' | 'SPECIAL_NEED') =>
    clientRequest<FormOption[]>(`/reference/form-options/${groupCode}`, {
      auth: false,
    }),

  // GET /api/reference/preference-questions
  preferenceQuestions: () =>
    clientRequest<PreferenceQuestion[]>('/reference/preference-questions', {
      auth: false,
    }),
};
