/**
 * Tuỳ chọn trên form "Lập kế hoạch" do admin quản lý (nhịp độ, phong cách ăn uống...)
 * và các câu hỏi cá nhân hóa sở thích — thay cho dữ liệu hardcode cũ ở frontend/backend.
 */

export interface FormOptionGroup {
  code: string;
  label: string;
}

export interface FormOption {
  id: string;
  code: string;
  label: string;
  icon: string | null;
  extra: Record<string, unknown> | null;
  sortOrder: number;
  active: boolean;
}

export interface FormOptionInput {
  /** Chỉ dùng khi tạo — mã không đổi được sau đó */
  code?: string;
  label: string;
  icon: string | null;
  extra: Record<string, unknown> | null;
  sortOrder: number;
}

export interface PreferenceQuestionOption {
  id: string;
  code: string;
  emoji: string | null;
  label: string;
  sortOrder: number;
  active: boolean;
}

export interface PreferenceQuestion {
  id: string;
  code: string;
  icon: string | null;
  title: string;
  subtitle: string | null;
  sortOrder: number;
  active: boolean;
  options: PreferenceQuestionOption[];
}

export interface PreferenceQuestionInput {
  code?: string;
  icon: string | null;
  title: string;
  subtitle: string | null;
  sortOrder: number;
}

export interface PreferenceQuestionOptionInput {
  code?: string;
  emoji: string | null;
  label: string;
  sortOrder: number;
}
