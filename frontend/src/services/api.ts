const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const ACCESS_TOKEN_KEY = 'lifeos_access_token_v1';
const REFRESH_TOKEN_KEY = 'lifeos_refresh_token_v1';

export interface AuthTokens {
  access: string;
  refresh: string;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export const tokenStorage = {
  getAccess(): string | null {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  getRefresh(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(tokens: AuthTokens): void {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
      localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  const record = data as Record<string, unknown>;

  if (typeof record.detail === 'string') return record.detail;
  if (Array.isArray(record.non_field_errors) && record.non_field_errors[0]) {
    return String(record.non_field_errors[0]);
  }

  for (const [key, value] of Object.entries(record)) {
    if (Array.isArray(value) && value.length > 0) {
      return `${key}: ${String(value[0])}`;
    }
    if (typeof value === 'string') {
      return value;
    }
  }
  return fallback;
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) {
          tokenStorage.clear();
          return null;
        }
        const data = (await res.json()) as { access: string; refresh?: string };
        tokenStorage.set({
          access: data.access,
          refresh: data.refresh || refresh,
        });
        return data.access;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }

  return refreshInFlight;
}

export interface ApiRequestOptions extends RequestInit {
  token?: string;
  skipAuth?: boolean;
  _retry?: boolean;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { token, skipAuth = false, _retry = false, headers, ...rest } = options;
  const accessToken = skipAuth ? null : token || tokenStorage.getAccess();

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  if (response.status === 401 && !skipAuth && !_retry && tokenStorage.getRefresh()) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return apiRequest<T>(endpoint, {
        ...options,
        token: newAccess,
        _retry: true,
      });
    }
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    let errorData: unknown = null;
    try {
      errorData = await response.json();
    } catch {
      // Non-JSON response body
    }
    const message = extractErrorMessage(
      errorData,
      `API error (${response.status}): ${response.statusText}`
    );
    throw new ApiError(message, response.status, errorData);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
