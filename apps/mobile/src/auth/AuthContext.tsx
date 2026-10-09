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
  register: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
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

  const register = useCallback(
    (name: string, email: string, password: string) =>
      authenticate(() => MobileApi.register({ name, email, password })),
    [authenticate]
  );

  const logout = useCallback(async () => {
    setStatus('unauthenticated');
    setUser(null);
    setError(null);
    try {
      await MobileApi.logout();
    } finally {
      clearTokens();
      await clearStoredRefreshToken().catch(() => undefined);
    }
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      error,
      login,
      register,
      logout,
      clearError: () => setError(null)
    }),
    [status, user, error, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
