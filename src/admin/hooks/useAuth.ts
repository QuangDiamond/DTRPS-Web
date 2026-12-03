import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '@/admin/contexts/auth/authContext';

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong <AuthProvider>');
  }
  return context;
}
