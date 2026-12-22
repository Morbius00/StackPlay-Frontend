import { create } from 'zustand';

const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;
const TOKEN = 'stackplay:token';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any) {
    super(message);
  }
}

/** ok, or waking (a free server starting up), or offline. */
export const useServer = create<{ state: 'ok' | 'waking' | 'offline' }>(() => ({ state: 'ok' }));

export const token = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN);
    } catch {
      return null;
    }
  },
  set: (value: string | null) => {
    try {
      if (value) localStorage.setItem(TOKEN, value);
      else localStorage.removeItem(TOKEN);
    } catch {
      /* private window */
    }
  },
};

let onExpired = () => {};
export const whenSessionExpires = (fn: () => void) => (onExpired = fn);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function api<T = any>(path: string, options: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  // Only repeat requests that are safe to send twice.
  const attempts = method === 'GET' ? 3 : 1;
  for (let attempt = 1; ; attempt++) {
    const slow = setTimeout(() => useServer.setState({ state: 'waking' }), 3000);
    let response: Response;
    try {
      const auth = token.get();
      response = await fetch(BASE + path, {
        method,
        headers: {
          ...(options.body !== undefined && { 'content-type': 'application/json' }),
          ...(auth && { authorization: `Bearer ${auth}` }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
      });
    } catch {
      clearTimeout(slow);
      if (attempt < attempts) {
        await sleep(attempt * 800);
        continue;
      }
      useServer.setState({ state: 'offline' });
      throw new ApiError(0, 'offline', 'Could not reach the server.');
    }
    clearTimeout(slow);
    // The dev proxy and free hosts answer 502/503/504 while the server is down or starting.
    if (response.status >= 502 && response.status <= 504) {
      if (attempt < attempts) {
        useServer.setState({ state: 'waking' });
        await sleep(attempt * 1500);
        continue;
      }
      useServer.setState({ state: 'offline' });
      throw new ApiError(response.status, 'offline', 'Could not reach the server.');
    }
    useServer.setState({ state: 'ok' });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => null);
    if (!response.ok || data === null) {
      const error = data?.error;
      // The proxy returns a bare 500 when nothing is listening.
      if (!error && response.status >= 500) {
        useServer.setState({ state: 'offline' });
        throw new ApiError(response.status, 'offline', 'Could not reach the server.');
      }
      if (response.status === 401 && token.get() && !path.startsWith('/auth/log')) {
        token.set(null);
        onExpired();
      }
      throw new ApiError(response.status, error?.code ?? 'unknown', error?.message ?? 'Something went wrong.', error?.details);
    }
    return data as T;
  }
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
