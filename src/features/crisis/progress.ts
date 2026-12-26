/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * What someone has solved, and the rank it earns. Kept in this browser, and on
 * the account too when signed in, so it follows the person.
 */
import { create } from 'zustand';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';

export interface Solve {
  caseId: string;
  score: number;
  seconds: number;
}

export const RANKS = [
  { name: 'Rookie', points: 0, colour: '#8b93a7' },
  { name: 'System Engineer', points: 50, colour: '#c98a5b' },
  { name: 'Pro System Engineer', points: 150, colour: '#b9c4d4' },
  { name: 'Master System Engineer', points: 500, colour: '#f2b84b' },
  { name: 'Elite System Engineer', points: 1000, colour: '#7cc4ff' },
] as const;

/** Points are the best score of each incident, added up. */
export function rankOf(solves: Solve[]) {
  const points = solves.reduce((sum, s) => sum + s.score, 0);
  const level = RANKS.reduce((found, r, i) => (points >= r.points ? i : found), 0);
  return { points, level, rank: RANKS[level]!, next: RANKS[level + 1] };
}

export function best(...lists: Solve[][]): Solve[] {
  const kept = new Map<string, Solve>();
  for (const s of lists.flat()) if (!kept.has(s.caseId) || kept.get(s.caseId)!.score < s.score) kept.set(s.caseId, s);
  return [...kept.values()];
}

const KEY = 'stackplay:crisis:';
function read(owner: string): Solve[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY + owner) ?? '[]');
    return Array.isArray(list) ? list.filter((s) => typeof s?.caseId === 'string' && typeof s?.score === 'number') : [];
  } catch {
    return [];
  }
}
function write(owner: string, solves: Solve[]) {
  try {
    localStorage.setItem(KEY + owner, JSON.stringify(solves));
  } catch {
    // A full or blocked store only costs the local copy.
  }
}

export const useProgress = create<{ solves: Solve[] }>(() => ({ solves: [] }));

const send = (s: Solve) => api<{ solves: Solve[] }>('/crisis/solves', { method: 'POST', body: { caseId: s.caseId, score: s.score, seconds: s.seconds } });
const owner = () => useAuth.getState().user?.id ?? 'guest';

/** Reads this browser, then the account. Anything solved as a guest moves to the account. */
export async function loadProgress() {
  const who = owner();
  const local = who === 'guest' ? read(who) : best(read(who), read('guest'));
  useProgress.setState({ solves: local });
  if (who === 'guest') return;
  try {
    let { solves } = await api<{ solves: Solve[] }>('/crisis/solves');
    const missing = local.filter((l) => !solves.some((s) => s.caseId === l.caseId && s.score >= l.score));
    for (const s of missing) ({ solves } = await send(s));
    write(who, solves);
    write('guest', []);
    if (owner() === who) useProgress.setState({ solves });
  } catch {
    // Offline, or the server is not updated yet: the local copy is shown and sent next time.
    write(who, local);
    write('guest', []);
  }
}

export function recordSolve(solve: Solve) {
  const who = owner();
  const solves = best(useProgress.getState().solves, [solve]);
  useProgress.setState({ solves });
  write(who, solves);
  if (who !== 'guest') send(solve).catch(() => {});
}
