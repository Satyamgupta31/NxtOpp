import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserDto, UserRole } from '@nxtopp/shared';
import { ApiClient } from './api';

interface AuthContextType {
  user: UserDto | null;
  role: UserRole | null;
  isLoading: boolean;
  login: (credentials: any) => Promise<{ success: boolean; error?: string }>;
  register: (payload: any) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await ApiClient.getMe();
      if (res.success && res.data) {
        setUser(res.data);
        localStorage.setItem('nxtopp_cached_user', JSON.stringify(res.data));
      } else {
        setUser(null);
        ApiClient.clearTokens();
      }
    } catch {
      setUser(null);
      ApiClient.clearTokens();
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (credentials: any) => {
    const res = await ApiClient.login(credentials);
    if (res.success && res.data) {
      ApiClient.setTokens(res.data.accessToken, res.data.refreshToken);
      setUser(res.data.user);
      localStorage.setItem('nxtopp_cached_user', JSON.stringify(res.data.user));
      return { success: true };
    }
    return {
      success: false,
      error: res.error?.message || 'Invalid credentials'
    };
  };

  const register = async (payload: any) => {
    const res = await ApiClient.register(payload);
    if (res.success && res.data) {
      ApiClient.setTokens(res.data.accessToken, res.data.refreshToken);
      setUser(res.data.user);
      localStorage.setItem('nxtopp_cached_user', JSON.stringify(res.data.user));
      return { success: true };
    }
    return {
      success: false,
      error: res.error?.message || 'Registration failed'
    };
  };

  const logout = async () => {
    await ApiClient.logout();
    setUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('nxtopp_cached_user');
      window.location.href = '/';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user ? (user.role as UserRole) : null,
        isLoading,
        login,
        register,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

