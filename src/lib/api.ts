import { create } from 'zustand';

// Forgives a trailing slash or "/api/v1" pasted along with the address.
const HOST = String(import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
export const BASE = `${HOST}/api/v1`;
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

/** A free server sleeps when idle. Knocking as the app opens means it is up by the time it is needed. */
export function wakeServer() {
  if (HOST) fetch(`${BASE}/health`).catch(() => {});
}

let onExpired = () => {};
export const whenSessionExpires = (fn: () => void) => (onExpired = fn);

function unreachable(cause?: unknown) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Check your internet connection.';
  if (cause instanceof Error && cause.name === 'TimeoutError') return 'The server took too long to answer. Please try again.';
  return 'Could not reach the server. Check your connection and try again.';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function api<T = any>(path: string, options: { method?: string; body?: unknown; timeoutMs?: number; slowAfterMs?: number } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  // Only repeat requests that are safe to send twice.
  const attempts = method === 'GET' ? 3 : 1;
  for (let attempt = 1; ; attempt++) {
    const slow = setTimeout(() => useServer.setState({ state: 'waking' }), options.slowAfterMs ?? 3000);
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
        signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
      });
    } catch (cause) {
      clearTimeout(slow);
      if (attempt < attempts) {
        await sleep(attempt * 800);
        continue;
      }
      useServer.setState({ state: 'offline' });
      throw new ApiError(0, 'offline', unreachable(cause));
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
      // Our server says why (its database is down, say); a proxy's page does not.
      const said = (await response.json().catch(() => null))?.error?.message;
      throw new ApiError(response.status, 'offline', said ?? unreachable());
    }
    useServer.setState({ state: 'ok' });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => null);
    if (!response.ok || data === null) {
      const error = data?.error;
      // The proxy returns a bare 500 when nothing is listening.
      if (!error && response.status >= 500) {
        useServer.setState({ state: 'offline' });
        throw new ApiError(response.status, 'offline', unreachable());
      }
      if (response.status === 401 && token.get() && !path.startsWith('/auth/log')) {
        token.set(null);
        onExpired();
      }
      throw new ApiError(response.status, error?.code ?? 'unknown', error?.message ?? (response.ok ? 'The server sent an unexpected reply. Please try again.' : 'Something went wrong. Please try again.'), error?.details);
    }
    return data as T;
  }
}

/** A sentence a person can act on. Faults in our own code are never shown raw. */
export function messageOf(error: unknown) {
  const fallback = 'Something went wrong. Please try again.';
  if (error instanceof ApiError) return error.message;
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'QuotaExceededError' ? 'This browser has no storage left. Free some space and try again.' : fallback;
  }
  if (error instanceof TypeError || error instanceof ReferenceError || error instanceof SyntaxError || error instanceof RangeError) return fallback;
  // Our own checks throw plain errors with wording meant to be read.
  return error instanceof Error && error.name === 'Error' && error.message ? error.message : fallback;
}
