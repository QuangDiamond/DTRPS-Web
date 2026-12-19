import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { type FormEvent, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthAlert from '@/admin/components/auth/AuthAlert';
import AuthHeading from '@/admin/components/auth/AuthHeading';
import AuthInput from '@/admin/components/auth/AuthInput';
import AuthSubmitButton from '@/admin/components/auth/AuthSubmitButton';
import PasswordInput from '@/admin/components/auth/PasswordInput';
import { Icon } from '@/shared/components';
import { LOGIN_BRAND_CONTENT } from '@/admin/constants/auth';
import { ROUTES } from '@/admin/constants/routes';
import { useAuth, useToast } from '@/admin/hooks';
import SessionEndedBanner from '@/shared/components/SessionEndedBanner';
import AuthLayout from '@/admin/layouts/AuthLayout';
import { adminSessionEnd } from '@/shared/utils/sessionEnd';
import { getErrorMessage } from '@/shared/utils/error';
import { getStateString } from '@/shared/utils/routeState';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(getStateString(location.state, 'email') ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Tab vừa bị đăng xuất (không thao tác / phiên hết hạn) — còn khi F5 hay quay lại tab
  const [ended] = useState(() => adminSessionEnd.get());

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError(t('auth.login.pleaseEnterBothYour'));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const admin = await login(email, password);
      showToast(i18n.t('session.welcome', { name: admin.name }));
      navigate(getStateString(location.state, 'from') ?? ROUTES.DASHBOARD, { replace: true });
    } catch (loginError) {
      setError(getErrorMessage(loginError));
      setLoading(false);
    }
  };

  return (
    <AuthLayout brand={LOGIN_BRAND_CONTENT}>
      <AuthHeading
        title={t('auth.login.administratorPortal')}
        description={t('auth.login.signWithYourIssued')}
      />

      {ended && (
        <SessionEndedBanner
          reason={ended}
          title={
            ended === 'replaced'
              ? 'Tài khoản vừa đăng nhập ở thiết bị khác'
              : t(ended === 'idle' ? 'session.idleTitle' : 'session.expiredTitle')
          }
          message={
            ended === 'replaced'
              ? 'Mỗi tài khoản quản trị chỉ hoạt động trên một thiết bị tại một thời điểm, nên phiên này đã tự động kết thúc.'
              : t(ended === 'idle' ? 'session.idleMessage' : 'session.expiredMessage', {
                  minutes: 30,
                })
          }
        />
      )}

      <form className="space-y-space-md" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <AuthInput
          id="adminEmail"
          label={t('auth.login.adminEmail')}
          icon="mail"
          type="email"
          autoComplete="username"
          placeholder="admin@smarttravel.vn"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordInput
          id="adminPassword"
          label={t('auth.login.password')}
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && <AuthAlert message={error} />}

        <div className="flex items-center justify-end pt-1">
          <button
            type="button"
            onClick={() => navigate(ROUTES.FORGOT_PASSWORD, { state: { email } })}
            className="font-label-md text-label-md font-semibold text-primary hover:underline focus:outline-none"
          >
            {t('auth.login.forgotPassword')}
          </button>
        </div>

        <div className="pt-2">
          <AuthSubmitButton loading={loading} loadingText={t('auth.login.verifyingCredentials')}>
            {t('auth.login.signAdminPortal')}
          </AuthSubmitButton>
        </div>
      </form>

      <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
        <Icon name="info" className="mt-0.5 text-[16px] text-outline" />
        {t('auth.login.adminOnlyNote')}
      </p>
    </AuthLayout>
  );
}
