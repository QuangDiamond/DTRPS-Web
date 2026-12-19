import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type AuthPortal, authApi } from '@/client/api/authApi';
import { userApi } from '@/client/api/userApi';
import { bindSession } from '@/client/api/http';
import type { AuthResponse, ClientUser, RoleName } from '@/client/api/types';
import { ClientAuthContext } from './clientAuthContext';
import { clientSessionEnd } from '@/shared/utils/sessionEnd';
import { type ClientSession, clearSession, readSession, writeSession } from './sessionStorage';
import { Spinner } from '@/client/ui/Blocks';

const toSession = (response: AuthResponse, remember: boolean): ClientSession => ({
  accessToken: response.accessToken,
  refreshToken: response.refreshToken,
  user: response.user,
  remember,
});

function needsRefresh(session: ClientSession | null): boolean {
  if (!session) return false;
  try {
    const payload = session.accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp !== 'number' || exp * 1000 <= Date.now() + 30_000;
  } catch {
    return true;
  }
}

/** Phiên đăng nhập của du khách / đối tác (tách hoàn toàn với AuthProvider của admin) */
export default function ClientAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ClientSession | null>(readSession);
  const [restoring, setRestoring] = useState(() => needsRefresh(session));
  const sessionRef = useRef(session);
  const sessionVersion = useRef(0);
  // Nhiều request cùng gặp 401 chỉ làm mới token một lần
  const refreshing = useRef<{ token: string; result: Promise<boolean> } | null>(null);

  const save = useCallback((next: ClientSession | null) => {
    if (sessionRef.current?.user.id !== next?.user.id) sessionVersion.current += 1;
    if (next) writeSession(next);
    else clearSession();
    sessionRef.current = next;
    setSession(next);
  }, []);

  const refreshSession = useCallback(() => {
    const current = sessionRef.current;
    if (!current) return Promise.resolve(false);
    if (refreshing.current?.token === current.refreshToken) return refreshing.current.result;
    const result = authApi
      .refresh(current.refreshToken)
      .then((response) => {
        if (sessionRef.current?.refreshToken !== current.refreshToken) return false;
        save(toSession(response, current.remember));
        return true;
      })
      .catch(() => false)
      .finally(() => {
        if (refreshing.current?.result === result) refreshing.current = null;
      });
    refreshing.current = { token: current.refreshToken, result };
    return result;
  }, [save]);

  // Gắn phiên vào HTTP client NGAY lần render đầu và KHÔNG gỡ ra trong cleanup của effect:
  // effect của component con (vd. PartnerProfileProvider tải hồ sơ đối tác) chạy TRƯỚC effect của
  // provider này. Nếu gắn trong useEffect / gỡ khi cleanup thì lúc StrictMode tháo-gắn lại (dev) hay
  // lúc mới mở trang, request của con đi không kèm token → 401 "Bạn cần đăng nhập" và lỗi bị giữ lại.
  // Binding chỉ đọc qua ref nên giữ nguyên suốt vòng đời app là an toàn (provider này nằm ở gốc).
  useState(() => {
    bindSession({
      getAccessToken: () => sessionRef.current?.accessToken ?? null,
      getSessionVersion: () => sessionVersion.current,
      refresh: refreshSession,
      onExpired: () => {
        // Phiên hết hạn / bị thu hồi khi đang dùng → trang đăng nhập giải thích lý do
        if (sessionRef.current) clientSessionEnd.set('expired');
        save(null);
      },
    });
    return true;
  });

  useEffect(() => {
    if (!restoring) return;
    const storedToken = sessionRef.current?.refreshToken;
    let active = true;
    void refreshSession().then((ok) => {
      if (!active) return;
      if (!ok && storedToken && sessionRef.current?.refreshToken === storedToken) {
        clientSessionEnd.set('expired');
        save(null);
      }
      setRestoring(false);
    });
    return () => { active = false; };
  }, [restoring, refreshSession, save]);

  const login = useCallback(
    async (email: string, password: string, remember: boolean, portal?: AuthPortal) => {
      const response = await authApi.login(email, password, portal);
      clientSessionEnd.clear();
      save(toSession(response, remember));
      return response.user;
    },
    [save],
  );

  /** Tiếp tục với Google: luôn ghi nhớ đăng nhập; newAccount = tài khoản vừa được tạo */
  const loginWithGoogle = useCallback(
    async (accessToken: string) => {
      const { session: response, newAccount } = await authApi.googleSignIn(accessToken);
      clientSessionEnd.clear();
      save(toSession(response, true));
      return { user: response.user, newAccount };
    },
    [save],
  );

  /** Đổi mật khẩu mà vẫn đăng nhập: BE đăng xuất thiết bị khác và cấp phiên mới cho tab này */
  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const response = await userApi.changePassword(currentPassword, newPassword);
      save(toSession(response, sessionRef.current?.remember ?? true));
    },
    [save],
  );

  const logout = useCallback(() => {
    const current = sessionRef.current;
    if (current) authApi.revoke(current.refreshToken).catch(() => undefined);
    clientSessionEnd.clear();
    save(null);
  }, [save]);

  const updateUser = useCallback(
    (next: ClientUser) => {
      const current = sessionRef.current;
      if (current) save({ ...current, user: next });
    },
    [save],
  );

  const user = session?.user ?? null;
  const hasRole = useCallback((role: RoleName) => Boolean(user?.roles.includes(role)), [user]);

  const value = useMemo(
    () => ({
      user,
      login,
      loginWithGoogle,
      changePassword,
      logout,
      updateUser,
      refreshSession,
      hasRole,
    }),
    [user, login, loginWithGoogle, changePassword, logout, updateUser, refreshSession, hasRole],
  );

  return <ClientAuthContext.Provider value={value}>{restoring ? <Spinner /> : children}</ClientAuthContext.Provider>;
}
