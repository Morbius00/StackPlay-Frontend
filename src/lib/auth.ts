import { create } from 'zustand';
import { api, ApiError, token, whenSessionExpires } from './api';

export interface User {
  id: string;
  email: string;
  displayName: string;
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
    if (!(error instanceof ApiError && error.status === 401)) user = JSON.parse(localStorage.getItem(CACHE) ?? 'null');
    useAuth.setState({ user, ready: true });
  }
}

export async function signIn(mode: 'login' | 'signup', body: { email: string; password: string; displayName?: string }) {
  const result = await api<{ user: User; token: string }>(`/auth/${mode}`, { method: 'POST', body });
  token.set(result.token);
  localStorage.setItem(CACHE, JSON.stringify(result.user));
  useAuth.setState({ user: result.user, ready: true, expired: false });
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
