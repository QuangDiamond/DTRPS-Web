import { type FormEvent, useEffect, useState } from 'react';
import { Button, Icon, Modal, PageLoader, ToggleSwitch } from '@/shared/components';
import { useToast } from '@/admin/hooks/useToast';
import { preferenceQuestionService } from '@/admin/services/tripPreferencesService';
import type { PreferenceQuestion, PreferenceQuestionOption, RecommendationOptionConfig } from '@/admin/types';
import RecommendationFields from './RecommendationFields';
import { getErrorMessage } from '@/shared/utils/error';
import { FormField } from '@/admin/pages/PlaceCatalog/components/EditorSection';
import { INPUT_CLASS } from '@/admin/pages/PlaceCatalog/placeEditorUtils';
import { slugifyCode } from './slugifyCode';

interface QuestionDraft {
  /** undefined = thêm mới */
  question?: PreferenceQuestion;
  icon: string;
  title: string;
  subtitle: string;
  sortOrder: number;
}

interface OptionDraft {
  questionId: string;
  /** undefined = thêm mới */
  option?: PreferenceQuestionOption;
  code?: string;
  recommendationConfig: RecommendationOptionConfig;
  emoji: string;
  label: string;
  sortOrder: number;
}

/**
 * Tab "Câu hỏi cá nhân hóa" — quản lý 4 câu hỏi sở thích (mục đích, phong cách, trải nghiệm,
 * kỷ niệm) và các lựa chọn của từng câu, từng hardcode ở EXPERIENCE_QUESTIONS/EXPERIENCE_CODES.
 */
export default function PreferenceQuestionsTab() {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState<PreferenceQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [questionDraft, setQuestionDraft] = useState<QuestionDraft | null>(null);
  const [optionDraft, setOptionDraft] = useState<OptionDraft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    preferenceQuestionService
      .list()
      .then((next) => {
        if (!active) return;
        setQuestions(next);
        setExpanded((current) => current ?? next[0]?.id ?? null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError));
      });
    return () => {
      active = false;
    };
  }, []);

  if (error && !questions) {
    return <p className="font-body-sm text-body-sm text-error">{error}</p>;
  }
  if (!questions) return <PageLoader />;

  const replaceQuestion = (updated: PreferenceQuestion) =>
    setQuestions((current) =>
      (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
    );

  const toggleQuestion = async (question: PreferenceQuestion) => {
    setToggling(question.id);
    try {
      replaceQuestion(
        await preferenceQuestionService.changeQuestionStatus(question.id, !question.active),
      );
    } catch (toggleError) {
      showToast(getErrorMessage(toggleError), 'error');
    } finally {
      setToggling(null);
    }
  };

  const toggleOption = async (question: PreferenceQuestion, option: PreferenceQuestionOption) => {
    setToggling(option.id);
    try {
      const updated = await preferenceQuestionService.changeOptionStatus(
        option.id,
        !option.active,
      );
      replaceQuestion({
        ...question,
        options: question.options.map((item) => (item.id === updated.id ? updated : item)),
      });
    } catch (toggleError) {
      showToast(getErrorMessage(toggleError), 'error');
    } finally {
      setToggling(null);
    }
  };

  const openNewQuestion = () => {
    setDraftError('');
    setQuestionDraft({ icon: '', title: '', subtitle: '', sortOrder: questions.length + 1 });
  };

  const openEditQuestion = (question: PreferenceQuestion) => {
    setDraftError('');
    setQuestionDraft({
      question,
      icon: question.icon ?? '',
      title: question.title,
      subtitle: question.subtitle ?? '',
      sortOrder: question.sortOrder,
    });
  };

  const saveQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!questionDraft) return;
    if (questionDraft.title.trim().length < 1) {
      setDraftError('Vui lòng nhập tiêu đề câu hỏi.');
      return;
    }
    const code = questionDraft.question
      ? questionDraft.question.code
      : slugifyCode(
          questionDraft.title,
          questions.map((item) => item.code),
        );
    setSaving(true);
    setDraftError('');
    const input = {
      code,
      icon: questionDraft.icon.trim() || null,
      title: questionDraft.title.trim(),
      subtitle: questionDraft.subtitle.trim() || null,
      sortOrder: questionDraft.sortOrder,
    };
    try {
      const saved = questionDraft.question
        ? await preferenceQuestionService.updateQuestion(questionDraft.question.id, input)
        : await preferenceQuestionService.createQuestion(input);
      setQuestions((current) => {
        const rest = (current ?? []).filter((item) => item.id !== saved.id);
        return [...rest, { ...saved, options: saved.options }].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        );
      });
      showToast(questionDraft.question ? 'Đã lưu câu hỏi.' : 'Đã thêm câu hỏi mới.');
      setQuestionDraft(null);
    } catch (saveError) {
      setDraftError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const openNewOption = (question: PreferenceQuestion) => {
    setDraftError('');
    setOptionDraft({
      questionId: question.id,
      recommendationConfig: {},
      emoji: '',
      label: '',
      sortOrder: question.options.length + 1,
    });
  };

  const openEditOption = (question: PreferenceQuestion, option: PreferenceQuestionOption) => {
    setDraftError('');
    setOptionDraft({
      questionId: question.id,
      option,
      recommendationConfig: option.recommendationConfig ?? {},
      emoji: option.emoji ?? '',
      label: option.label,
      sortOrder: option.sortOrder,
    });
  };

  const saveOption = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!optionDraft) return;
    const question = questions.find((item) => item.id === optionDraft.questionId);
    if (!question) return;
    if (optionDraft.label.trim().length < 1) {
      setDraftError('Vui lòng nhập nhãn hiển thị.');
      return;
    }
    const code = optionDraft.option
      ? optionDraft.option.code
      : optionDraft.code?.trim() || slugifyCode(
          optionDraft.label,
          questions.flatMap((item) => item.options.map((option) => option.code)),
        );
    if (!/^[a-zA-Z0-9_]{1,50}$/.test(code) || !optionDraft.recommendationConfig.semanticPhrase?.trim()) {
      setDraftError('Mã chỉ gồm chữ, số và dấu gạch dưới. Hãy nhập cụm từ ngữ nghĩa.');
      return;
    }
    setSaving(true);
    setDraftError('');
    const input = {
      code,
      emoji: optionDraft.emoji.trim() || null,
      label: optionDraft.label.trim(),
      sortOrder: optionDraft.sortOrder,
      recommendationConfig: optionDraft.recommendationConfig,
    };
    try {
      const saved = optionDraft.option
        ? await preferenceQuestionService.updateOption(optionDraft.option.id, input)
        : await preferenceQuestionService.createOption(question.id, input);
      const rest = question.options.filter((item) => item.id !== saved.id);
      replaceQuestion({
        ...question,
        options: [...rest, saved].sort((a, b) => a.sortOrder - b.sortOrder),
      });
      showToast(optionDraft.option ? 'Đã lưu lựa chọn.' : 'Đã thêm lựa chọn mới.');
      setOptionDraft(null);
    } catch (saveError) {
      setDraftError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" icon="add" onClick={openNewQuestion}>
          Thêm câu hỏi
        </Button>
      </div>

      {questions.length === 0 ? (
        <p className="font-body-sm text-body-sm text-outline italic">Chưa có câu hỏi nào.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {questions
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((question) => (
              <section
                key={question.id}
                className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === question.id ? null : question.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <Icon
                      name={expanded === question.id ? 'expand_more' : 'chevron_right'}
                      className="shrink-0 text-[20px] text-outline"
                    />
                    <span className="min-w-0">
                      <span
                        className={`block font-title-sm text-title-sm font-bold ${
                          question.active ? 'text-on-surface' : 'text-outline line-through'
                        }`}
                      >
                        {question.icon ? `${question.icon} ` : ''}
                        {question.title}
                      </span>
                      <span className="block truncate font-body-sm text-body-sm text-outline">
                        <code>{question.code}</code>
                        {question.subtitle && ` · ${question.subtitle}`} ·{' '}
                        {question.options.length} lựa chọn
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Sửa"
                    onClick={() => openEditQuestion(question)}
                    className="text-outline hover:text-primary"
                  >
                    <Icon name="edit" className="text-[18px]" />
                  </button>
                  <ToggleSwitch
                    checked={question.active}
                    disabled={toggling === question.id}
                    onChange={() => void toggleQuestion(question)}
                    label={question.active ? 'Đang bật' : 'Đang tắt'}
                  />
                </div>

                {expanded === question.id && (
                  <div className="mt-3 border-t border-surface-container pt-3">
                    <ul className="divide-y divide-surface-container">
                      {question.options
                        .slice()
                        .sort((a, b) => a.sortOrder - b.sortOrder)
                        .map((option) => (
                          <li key={option.id} className="flex items-center gap-3 py-2">
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block font-label-md text-label-md font-semibold ${
                                  option.active ? 'text-on-surface' : 'text-outline line-through'
                                }`}
                              >
                                {option.emoji ? `${option.emoji} ` : ''}
                                {option.label}
                              </span>
                              <span className="block font-body-sm text-body-sm text-outline">
                                <code>{option.code}</code>
                              </span>
                            </span>
                            <button
                              type="button"
                              aria-label="Sửa"
                              onClick={() => openEditOption(question, option)}
                              className="text-outline hover:text-primary"
                            >
                              <Icon name="edit" className="text-[18px]" />
                            </button>
                            <ToggleSwitch
                              checked={option.active}
                              disabled={toggling === option.id}
                              onChange={() => void toggleOption(question, option)}
                              label={option.active ? 'Đang bật' : 'Đang tắt'}
                            />
                          </li>
                        ))}
                    </ul>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="add"
                      className="mt-2"
                      onClick={() => openNewOption(question)}
                    >
                      Thêm lựa chọn
                    </Button>
                  </div>
                )}
              </section>
            ))}
        </div>
      )}

      {questionDraft && (
        <Modal
          onClose={() => !saving && setQuestionDraft(null)}
          title={questionDraft.question ? 'Sửa câu hỏi' : 'Thêm câu hỏi mới'}
        >
          <form
            onSubmit={(event) => void saveQuestion(event)}
            noValidate
            className="flex flex-col gap-4"
          >
            <FormField label="Tiêu đề" required>
              <input
                value={questionDraft.title}
                maxLength={200}
                onChange={(event) =>
                  setQuestionDraft({ ...questionDraft, title: event.target.value })
                }
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Mô tả phụ">
              <input
                value={questionDraft.subtitle}
                maxLength={300}
                onChange={(event) =>
                  setQuestionDraft({ ...questionDraft, subtitle: event.target.value })
                }
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Icon" hint="Emoji hoặc tên icon (tuỳ chọn).">
              <input
                value={questionDraft.icon}
                maxLength={50}
                onChange={(event) => setQuestionDraft({ ...questionDraft, icon: event.target.value })}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Thứ tự hiển thị" required>
              <input
                type="number"
                value={questionDraft.sortOrder}
                onChange={(event) =>
                  setQuestionDraft({ ...questionDraft, sortOrder: Number(event.target.value) })
                }
                className={INPUT_CLASS}
              />
            </FormField>
            {questionDraft.question && (
              <p className="font-label-sm text-label-sm text-outline">
                Mã hệ thống: <code>{questionDraft.question.code}</code> — mã này hệ thống tự đặt
                lúc tạo, dùng để lưu trữ nội bộ, không hiển thị cho người dùng và không đổi được.
              </p>
            )}
            {draftError && <p className="font-label-sm text-label-sm text-error">{draftError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="neutral" disabled={saving} onClick={() => setQuestionDraft(null)}>
                Hủy
              </Button>
              <Button type="submit" icon="save" loading={saving}>
                Lưu
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {optionDraft && (
        <Modal
          onClose={() => !saving && setOptionDraft(null)}
          title={optionDraft.option ? 'Sửa lựa chọn' : 'Thêm lựa chọn mới'}
        >
          <form
            onSubmit={(event) => void saveOption(event)}
            noValidate
            className="flex flex-col gap-4"
          >
            <FormField label="Nhãn hiển thị" required>
              <input
                value={optionDraft.label}
                maxLength={150}
                onChange={(event) => setOptionDraft({ ...optionDraft, label: event.target.value })}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Emoji" hint="Tuỳ chọn, ví dụ 🌿.">
              <input
                value={optionDraft.emoji}
                maxLength={10}
                onChange={(event) => setOptionDraft({ ...optionDraft, emoji: event.target.value })}
                className={INPUT_CLASS}
              />
            </FormField>
            {!optionDraft.option && <FormField label="Mã lựa chọn" hint="Có thể để trống để tạo mã từ tên. Mã được giữ cố định sau khi lưu.">
              <input className={INPUT_CLASS} maxLength={50} value={optionDraft.code ?? ''}
                onChange={(event) => setOptionDraft({ ...optionDraft, code: event.target.value })} />
            </FormField>}
            <RecommendationFields group="EXPERIENCE" value={optionDraft.recommendationConfig}
              onChange={(recommendationConfig) => setOptionDraft({ ...optionDraft, recommendationConfig })} />
            <FormField label="Thứ tự hiển thị" required>
              <input
                type="number"
                value={optionDraft.sortOrder}
                onChange={(event) =>
                  setOptionDraft({ ...optionDraft, sortOrder: Number(event.target.value) })
                }
                className={INPUT_CLASS}
              />
            </FormField>
            {optionDraft.option && (
              <p className="font-label-sm text-label-sm text-outline">
                Mã hệ thống: <code>{optionDraft.option.code}</code> — mã này hệ thống tự đặt lúc
                tạo, dùng để lưu trữ nội bộ, không hiển thị cho người dùng và không đổi được.
              </p>
            )}
            {draftError && <p className="font-label-sm text-label-sm text-error">{draftError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="neutral" disabled={saving} onClick={() => setOptionDraft(null)}>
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
