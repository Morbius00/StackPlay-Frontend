import { create } from 'zustand';
import { api, ApiError, token, whenSessionExpires } from './api';

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  createdAt?: string;
  /** false until the welcome questions are answered or skipped. */
  onboarded?: boolean;
}

export const useAuth = create<{ user: User | null; ready: boolean; expired: boolean }>(() => ({ user: null, ready: !token.get(), expired: false }));

const CACHE = 'stackplay:user';

export async function restoreSession() {
  if (!token.get()) return;
  try {
    const { user } = await api<{ user: User }>('/auth/me');
    localStorage.setItem(CACHE, JSON.stringify(user));
    useAuth.setState({ user, ready: true });
  } catch (error) {
    // Offline is not signed out: keep the last known user so work stays reachable.
    let user: User | null = null;
    if (!(error instanceof ApiError && error.status === 401)) {
      try {
        user = JSON.parse(localStorage.getItem(CACHE) ?? 'null');
      } catch {
        // A damaged cache must not leave the app blank; it just means signing in again.
      }
    }
    useAuth.setState({ user, ready: true });
  }
}

export async function signIn(mode: 'login' | 'signup', body: { email: string; password: string; displayName?: string }) {
  const result = await api<{ user: User; token: string }>(`/auth/${mode}`, { method: 'POST', body });
  token.set(result.token);
  localStorage.setItem(CACHE, JSON.stringify(result.user));
  useAuth.setState({ user: result.user, ready: true, expired: false });
}

/** Keeps the signed-in person and their offline copy in step after a profile change. */
export async function updateProfile(path: string, method: string, body?: unknown) {
  const { user } = await api<{ user: User }>(path ? `/auth/me/${path}` : '/auth/me', { method, body });
  localStorage.setItem(CACHE, JSON.stringify(user));
  useAuth.setState({ user });
}

export async function signOut() {
  await api('/auth/logout', { method: 'POST' }).catch(() => {});
  token.set(null);
  localStorage.removeItem(CACHE);
  useAuth.setState({ user: null });
}

whenSessionExpires(() => {
  localStorage.removeItem(CACHE);
  useAuth.setState({ user: null, expired: true });
});
