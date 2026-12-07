'use client';

import { axiosRequest } from '@/utils/axios-request';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AuthContextValue, AuthStatus, AuthUser } from './types';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
// A stalled session lookup must never leave the admin shell on an endless
// spinner. The user can still open the login flow and a later refresh can
// rehydrate the session explicitly.
const AUTH_REFRESH_TIMEOUT_MS = 7_000;

async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await axiosRequest(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    credentials: 'include',
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const error = text || response.statusText || 'Request failed';
    throw new Error(error);
  }

  return response.json() as Promise<T>;
}

export function AuthProvider({ children }: ChildrenProps) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setStatus('loading');
    const controller = new AbortController();
    let rejectTimeout: ((reason?: unknown) => void) | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      rejectTimeout = reject;
    });
    const timeout = window.setTimeout(() => {
      controller.abort();
      rejectTimeout?.(new Error('پاسخ حساب کاربری بیش از حد طول کشید.'));
    }, AUTH_REFRESH_TIMEOUT_MS);
    try {
      const data = await Promise.race([
        fetchJson<{ user: AuthUser }>('/api/me', { signal: controller.signal }),
        timeoutPromise,
      ]);
      setUserState(data.user);
      setStatus('authenticated');
      setError(null);
    } catch (err) {
      setUserState(null);
      setStatus('unauthenticated');
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to fetch user');
      }
    } finally {
      window.clearTimeout(timeout);
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    // Update the UI first. A failed network request must not trap a user in an
    // account that they explicitly chose to leave; the server also expires the
    // HTTP-only cookie whenever it receives the request.
    setUserState(null);
    setStatus('unauthenticated');
    setError(null);
    setIsLoading(true);
    try {
      const response = await axiosRequest('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        throw new Error(message || 'Failed to sign out');
      }
      setError(null);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const setUser = useCallback((value: AuthUser | null) => {
    setUserState(value);
    setStatus(value ? 'authenticated' : 'unauthenticated');
    if (value) {
      setError(null);
    }
  }, []);

  useEffect(() => {
    setTimeout(() => {
      if (initialized.current) {
        return;
      }
      initialized.current = true;
      refresh().catch(() => {
        // refresh handles errors internally
      });
    }, 1e3);
  }, []);

  const value: AuthContextValue = {
    user,
    status,
    isLoading,
    error,
    refresh,
    logout,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
