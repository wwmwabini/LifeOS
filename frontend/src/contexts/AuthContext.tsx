import React, { createContext, useCallback, useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '../services/api';
import { authService } from '../services/auth';
import { storage } from '../services/storage';
import { AuthUser, ThemeMode } from '../types';

const THEME_STORAGE_KEY = 'berean_theme_mode_v1';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name?: string) => Promise<void>;
  signOut: () => Promise<void>;
  theme: ThemeMode;
  toggleTheme: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => authService.getCachedUser());
  const [isLoading, setIsLoading] = useState<boolean>(() => authService.hasTokens());
  const [theme, setTheme] = useState<ThemeMode>(() =>
    storage.get<ThemeMode>(THEME_STORAGE_KEY, 'light')
  );

  useEffect(() => {
    storage.set(THEME_STORAGE_KEY, theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const handleUnauthorized = useCallback(() => {
    authService.clearLocalSession();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => setUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    if (!authService.hasTokens()) {
      setIsLoading(false);
      return;
    }

    authService
      .fetchMe()
      .then((freshUser) => {
        if (active) setUser(freshUser);
      })
      .catch(() => {
        if (active) {
          authService.clearLocalSession();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const loggedIn = await authService.login(email, password);
    setUser(loggedIn);
  };

  const signUp = async (email: string, password: string, name?: string) => {
    const registered = await authService.register(email, password, name);
    setUser(registered);
  };

  const signOut = async () => {
    await authService.logout();
    setUser(null);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        signIn,
        signUp,
        signOut,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
