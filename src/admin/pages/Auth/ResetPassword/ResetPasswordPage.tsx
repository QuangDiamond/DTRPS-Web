import { useTranslation } from 'react-i18next';
import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthAlert from '@/admin/components/auth/AuthAlert';
import AuthHeading from '@/admin/components/auth/AuthHeading';
import AuthSubmitButton from '@/admin/components/auth/AuthSubmitButton';
import PasswordInput from '@/admin/components/auth/PasswordInput';
import { Icon } from '@/shared/components';
import { PASSWORD_RULES, RECOVERY_BRAND_CONTENT } from '@/admin/constants/auth';
import { ROUTES } from '@/admin/constants/routes';
import { useToast } from '@/admin/hooks';
import AuthLayout from '@/admin/layouts/AuthLayout';
import { AUTH_LINK_CLASS } from '@/admin/pages/Auth/authMessages';
import { resetPassword } from '@/admin/services/authService';
import { getErrorMessage } from '@/shared/utils/error';
import { getStateString } from '@/shared/utils/routeState';

/**
 * Bước 3/3 — Đặt mật khẩu mới.
 * TODO: thay bằng UI từ Stitch khi có HTML (hiện dựng theo phong cách màn Đăng nhập).
 */
export default function ResetPasswordPage() {
  const location = useLocation();
  const email = getStateString(location.state, 'email');
  const ticket = getStateString(location.state, 'ticket');

  // Chưa xác thực OTP (không có vé) thì không được vào bước này
  if (!email || !ticket) return <Navigate to={ROUTES.FORGOT_PASSWORD} replace />;
  return <ResetPasswordForm email={email} ticket={ticket} />;
}

function ResetPasswordForm({ email, ticket }: { email: string; ticket: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!PASSWORD_RULES.every((rule) => rule.test(password))) {
      setError(t('auth.resetPassword.theNewPasswordDoes'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.resetPassword.theConfirmationPasswordDoes'));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await resetPassword(ticket, password);
      showToast(t('auth.resetPassword.passwordChangedSuccessfullyPlease'));
      navigate(ROUTES.LOGIN, { replace: true, state: { email } });
    } catch (resetError) {
      setError(getErrorMessage(resetError));
      setLoading(false);
    }
  };

  return (
    <AuthLayout brand={RECOVERY_BRAND_CONTENT}>
      <AuthHeading
        title={t('auth.resetPassword.setNewPassword')}
        description={t('auth.resetPassword.identityVerifiedCreateNew')}
        email={email}
      />

      <form className="space-y-space-md" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <PasswordInput
          id="newPassword"
          label={t('auth.resetPassword.newPassword')}
          autoComplete="new-password"
          autoFocus
          placeholder="••••••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordInput
          id="confirmPassword"
          label={t('auth.resetPassword.confirmNewPassword')}
          icon="lock_reset"
          autoComplete="new-password"
          placeholder="••••••••••••"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />

        {/* Yêu cầu mật khẩu (cập nhật theo thời gian thực) */}
        <ul className="grid grid-cols-1 gap-1.5 rounded-xl bg-surface-container-low p-space-md sm:grid-cols-2">
          {PASSWORD_RULES.map((rule) => {
            const passed = rule.test(password);
            return (
              <li
                key={rule.id}
                className={`flex items-center gap-1.5 font-body-sm text-body-sm ${
                  passed ? 'font-medium text-primary' : 'text-on-surface-variant'
                }`}
              >
                <Icon
                  name={passed ? 'check_circle' : 'radio_button_unchecked'}
                  filled={passed}
                  className="text-[16px]"
                />
                {rule.label}
              </li>
            );
          })}
        </ul>

        {error && <AuthAlert message={error} />}

        <div className="pt-2">
          <AuthSubmitButton
            loading={loading}
            loadingText={t('auth.resetPassword.updatingPassword')}
            icon="check"
          >
            {t('auth.resetPassword.updatePassword')}
          </AuthSubmitButton>
        </div>
      </form>

      <div className="flex justify-center">
        <Link to={ROUTES.LOGIN} className={AUTH_LINK_CLASS}>
          <Icon name="arrow_back" className="text-[16px]" />
          <span>{t('auth.resetPassword.backSign')}</span>
        </Link>
      </div>
    </AuthLayout>
  );
}
