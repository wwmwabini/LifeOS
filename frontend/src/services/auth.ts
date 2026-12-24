import { AuthUser } from '../types';
import { apiRequest, AuthTokens, tokenStorage } from './api';
import { storage } from './storage';

const AUTH_USER_KEY = 'berean_auth_user_v1';

interface ApiUser {
  id: string;
  email: string;
  name: string;
  date_joined: string;
  signed_in_at: string | null;
}

interface AuthResponse {
  user: ApiUser;
  tokens: AuthTokens;
}

function mapUser(apiUser: ApiUser): AuthUser {
  return {
    email: apiUser.email,
    name: apiUser.name,
    signedInAt: apiUser.signed_in_at || apiUser.date_joined || new Date().toISOString(),
  };
}

function persistAuth(response: AuthResponse): AuthUser {
  tokenStorage.set(response.tokens);
  const user = mapUser(response.user);
  storage.set(AUTH_USER_KEY, user);
  return user;
}

export const authService = {
  getCachedUser(): AuthUser | null {
    if (!tokenStorage.getAccess() && !tokenStorage.getRefresh()) {
      return null;
    }
    return storage.get<AuthUser | null>(AUTH_USER_KEY, null);
  },

  hasTokens(): boolean {
    return Boolean(tokenStorage.getAccess() || tokenStorage.getRefresh());
  },

  async fetchMe(): Promise<AuthUser> {
    const apiUser = await apiRequest<ApiUser>('/auth/me/');
    const user = mapUser(apiUser);
    storage.set(AUTH_USER_KEY, user);
    return user;
  },

  async login(email: string, password: string): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>('/auth/login/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });
    return persistAuth(response);
  },

  async register(email: string, password: string, name?: string): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>('/auth/register/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        name: name?.trim() || '',
        password,
        password_confirm: password,
      }),
    });
    return persistAuth(response);
  },

  async logout(): Promise<void> {
    const refresh = tokenStorage.getRefresh();
    if (refresh) {
      try {
        await apiRequest<void>('/auth/logout/', {
          method: 'POST',
          body: JSON.stringify({ refresh }),
        });
      } catch {
        // Always clear local session even if token is already expired/blacklisted
      }
    }
    this.clearLocalSession();
  },

  clearLocalSession(): void {
    tokenStorage.clear();
    storage.remove(AUTH_USER_KEY);
  },
};
