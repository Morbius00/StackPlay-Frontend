/** Tells the server, once a day per browser, that someone visited. Only the live site counts. */
import { api } from './api';

const ID = 'stackplay:visitor';
const SENT = 'stackplay:visit';

export function countVisit(signedIn: boolean) {
  if (!import.meta.env.PROD) return;
  try {
    const mark = `${new Date().toDateString()}:${signedIn ? 'user' : 'guest'}`;
    const last = localStorage.getItem(SENT);
    // Signing in later the same day is reported once more, so it is counted.
    if (last === mark || (!signedIn && last?.startsWith(new Date().toDateString()))) return;
    let visitorId = localStorage.getItem(ID);
    if (!visitorId) localStorage.setItem(ID, (visitorId = crypto.randomUUID()));
    api('/visit', { method: 'POST', body: { visitorId }, slowAfterMs: 90_000 }).then(() => localStorage.setItem(SENT, mark)).catch(() => {});
  } catch {
    // Storage blocked: this visit goes uncounted.
  }
}
