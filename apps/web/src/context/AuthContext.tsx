import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, UserSession, UserRole, setActiveRole } from '../services/api';
import { unsubscribeFromWebPush } from '../utils/pushNotifications';

interface AuthContextType {
  user: UserSession | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password?: string) => Promise<UserSession>;
  logout: () => Promise<void>;
  hasPermission: (permKey: string) => boolean;
  hasAnyPermission: (permKeys: string[]) => boolean;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('printflow_token'));
  const [user, setUser] = useState<UserSession | null>(() => {
    const cached = localStorage.getItem('printflow_user_session');
    if (cached) {
      try { return JSON.parse(cached); } catch { return null; }
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Validate and sync user session on mount
  useEffect(() => {
    const initAuth = async () => {
      const savedToken = localStorage.getItem('printflow_token');
      if (savedToken) {
        try {
          const profile = await api.getMe();
          setUser(profile);
          setActiveRole(profile.role);
          localStorage.setItem('printflow_user_session', JSON.stringify(profile));
        } catch (err) {
          console.warn('Session verification failed, logging out:', err);
          localStorage.removeItem('printflow_token');
          localStorage.removeItem('printflow_user_session');
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  const login = async (identifier: string, password?: string): Promise<UserSession> => {
    setIsLoading(true);
    try {
      const res = await api.login(identifier, password);
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('printflow_token', res.token);
      localStorage.setItem('printflow_user_session', JSON.stringify(res.user));
      setActiveRole(res.user.role);
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await unsubscribeFromWebPush().catch(() => {});
      await api.logout().catch(() => {});
    } finally {
      localStorage.removeItem('printflow_token');
      localStorage.removeItem('printflow_user_session');
      setToken(null);
      setUser(null);
      window.location.href = '/login';
    }
  };

  const refetchUser = async () => {
    try {
      const profile = await api.getMe();
      setUser(profile);
      setActiveRole(profile.role);
      localStorage.setItem('printflow_user_session', JSON.stringify(profile));
    } catch (e) {
      console.error('Failed to refetch user:', e);
    }
  };

  const hasPermission = (permKey: string): boolean => {
    if (!user) return false;
    return user.permissions?.includes(permKey) || false;
  };

  const hasAnyPermission = (permKeys: string[]): boolean => {
    if (!user) return false;
    return permKeys.some((k) => user.permissions?.includes(k));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        login,
        logout,
        hasPermission,
        hasAnyPermission,
        refetchUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
