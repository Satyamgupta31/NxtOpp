import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserDto, UserRole } from '@nxtopp/shared';
import { ApiClient } from './api';

interface AuthContextType {
  user: UserDto | null;
  role: UserRole | null;
  isLoading: boolean;
  login: (credentials: any) => Promise<{ success: boolean; error?: string }>;
  register: (payload: any) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  quickLogin: (preset: 'student' | 'ambassador_iitd' | 'ambassador_iitb' | 'admin') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const PRESET_ACCOUNTS = {
  student: { email: 'aarav.student@nxtopp.org', password: 'Password123!', name: 'Aarav Verma (Student)' },
  ambassador_iitd: { email: 'satyam.ambassador@nxtopp.org', password: 'Password123!', name: 'Satyam Sharma (IIT Delhi Ambassador)' },
  ambassador_iitb: { email: 'priya.ambassador@nxtopp.org', password: 'Password123!', name: 'Priya Patel (IIT Bombay Ambassador)' },
  admin: { email: 'admin@nxtopp.org', password: 'Password123!', name: 'Platform Administrator (Admin)' }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = async () => {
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
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const cached = typeof window !== 'undefined' ? localStorage.getItem('nxtopp_cached_user') : null;
    const token = typeof window !== 'undefined' ? localStorage.getItem('nxtopp_access_token') : null;
    if (cached && token) {
      try {
        setUser(JSON.parse(cached));
      } catch {
        // Ignore
      }
    }
    if (token) {
      refreshUser();
    } else {
      setIsLoading(false);
    }
  }, []);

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

  const logout = () => {
    ApiClient.clearTokens();
    setUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('nxtopp_cached_user');
      window.location.href = '/';
    }
  };

  const quickLogin = async (preset: 'student' | 'ambassador_iitd' | 'ambassador_iitb' | 'admin') => {
    const account = PRESET_ACCOUNTS[preset];
    if (account) {
      setIsLoading(true);
      await login({ email: account.email, password: account.password });
      setIsLoading(false);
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
        refreshUser,
        quickLogin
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

