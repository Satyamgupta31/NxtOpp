import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthResponse, UserDto } from '@nxtopp/shared';
import { MobileApi, clearTokens, setRefreshToken, setTokens } from '../services/api';
import {
  clearStoredRefreshToken,
  getStoredRefreshToken,
  storeRefreshToken
} from '../services/secureStorage';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserDto | null;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string, confirmPassword: string) => Promise<{ ok: boolean; challengeId?: string }>;
  verifyEmail: (challengeId: string, code: string) => Promise<boolean>;
  resendVerification: (challengeId: string) => Promise<string | null>;
  forgotPassword: (email: string) => Promise<string | null>;
  resetPassword: (challengeId: string, code: string, password: string, confirmPassword: string) => Promise<boolean>;
  googleLogin: (idToken: string) => Promise<boolean>;
  googleLink: (idToken: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (user: UserDto) => void;
  refreshCurrentUser: () => Promise<UserDto | null>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function responseError(response: { error?: { message?: string } }): string {
  return response.error?.message || 'Unable to authenticate. Please try again.';
}

async function persistAuthResponse(response: { data?: AuthResponse }): Promise<void> {
  if (!response.data?.refreshToken) {
    throw new Error('The authentication response did not include a refresh token.');
  }
  await storeRefreshToken(response.data.refreshToken);
  setTokens(response.data.accessToken, response.data.refreshToken);
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const restoreSession = useCallback(async () => {
    try {
      const storedToken = await getStoredRefreshToken();
      if (!storedToken) {
        clearTokens();
        setStatus('unauthenticated');
        return;
      }

      setRefreshToken(storedToken);
      const response = await MobileApi.refreshSession();
      if (response.success && response.data) {
        await storeRefreshToken(response.data.refreshToken);
        setUser(response.data.user);
        setStatus('authenticated');
        return;
      }

      clearTokens();
      await clearStoredRefreshToken();
      setStatus('unauthenticated');
    } catch {
      clearTokens();
      await clearStoredRefreshToken().catch(() => undefined);
      setError('Your session could not be restored. Please sign in again.');
      setStatus('unauthenticated');
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const authenticate = useCallback(async (operation: () => Promise<any>): Promise<boolean> => {
    setError(null);
    try {
      const response = await operation();
      if (!response.success || !response.data) {
        setError(responseError(response));
        return false;
      }
      await persistAuthResponse(response);
      setUser(response.data.user);
      setStatus('authenticated');
      return true;
    } catch {
      clearTokens();
      setError('Network error. Check your connection and try again.');
      return false;
    }
  }, []);

  const login = useCallback(
    (email: string, password: string) => authenticate(() => MobileApi.login({ email, password })),
    [authenticate]
  );

  const register = useCallback(async (name: string, email: string, password: string, confirmPassword: string) => {
    setError(null);
    try {
      const response = await MobileApi.register({ name, email, password, confirmPassword });
      if (!response.success || !response.data) {
        setError(responseError(response));
        return { ok: false };
      }
      if (response.data.refreshToken && response.data.accessToken && response.data.user) {
        await persistAuthResponse(response as any);
        setUser(response.data.user);
        setStatus('authenticated');
      }
      return { ok: true, challengeId: response.data.challengeId };
    } catch {
      setError('Network error. Check your connection and try again.');
      return { ok: false };
    }
  }, []);

  const verifyEmail = useCallback(async (challengeId: string, code: string) => authenticate(() => MobileApi.verifyEmail({ challengeId, code })), [authenticate]);

  const resendVerification = useCallback(async (challengeId: string) => {
    const response = await MobileApi.resendVerification(challengeId);
    if (!response.success) { setError(responseError(response)); return null; }
    return response.data?.challengeId || challengeId;
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    const response = await MobileApi.forgotPassword(email);
    if (!response.success) { setError(responseError(response)); return null; }
    return response.data?.challengeId || null;
  }, []);

  const resetPassword = useCallback(async (challengeId: string, code: string, password: string, confirmPassword: string) => {
    const response = await MobileApi.resetPassword({ challengeId, code, password, confirmPassword });
    if (!response.success) { setError(responseError(response)); return false; }
    return true;
  }, []);

  const googleLogin = useCallback((idToken: string) => authenticate(() => MobileApi.googleIdToken(idToken)), [authenticate]);
  const googleLink = useCallback(async (idToken: string) => {
    const response = await MobileApi.googleLink(idToken);
    if (!response.success) { setError(responseError(response)); return false; }
    return true;
  }, []);

  const logout = useCallback(async () => {
    setStatus('unauthenticated');
    setUser(null);
    setError(null);
    try {
      await MobileApi.logout().catch(() => undefined);
    } finally {
      clearTokens();
      await clearStoredRefreshToken().catch(() => undefined);
    }
  }, []);

  const updateUser = useCallback((updatedUser: UserDto) => {
    setUser(updatedUser);
  }, []);

  const refreshCurrentUser = useCallback(async (): Promise<UserDto | null> => {
    try {
      const response = await MobileApi.getMe();
      if (response.success && response.data) {
        setUser(response.data);
        return response.data;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      error,
      login,
      register,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      googleLogin,
      googleLink,
      logout,
      updateUser,
      refreshCurrentUser,
      clearError: () => setError(null)
    }),
    [status, user, error, login, register, verifyEmail, resendVerification, forgotPassword, resetPassword, googleLogin, googleLink, logout, updateUser, refreshCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
