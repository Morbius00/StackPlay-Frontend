/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
import { useEffect } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../lib/auth';
import { Badge } from './Badge';
import { CASES } from './cases';
import { loadProgress, rankOf, useProgress } from './progress';

/** The rank, the badge and, when `list` is set, every incident with what was solved. */
export function RankCard({ list }: { list?: boolean }) {
  const user = useAuth((s) => s.user);
  const solves = useProgress((s) => s.solves);
  useEffect(() => {
    void loadProgress();
  }, [user?.id]);
  const { points, level, rank, next } = rankOf(solves);
  const solved = solves.filter((s) => CASES.some((c) => c.id === s.caseId)).length;

  return (
    <section className="profile-card p-5" aria-label="Your engineering rank">
      <div className="flex items-center gap-4">
        <Badge level={level} size={64} />
        <div className="min-w-0 flex-1">
          <p className="label">Your rank</p>
          <p className="text-[18px] font-medium leading-6 text-bone-50">{rank.name}</p>
          <p className="small text-slate-400">{solved} of {CASES.length} incidents solved, {points} points</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-800" role="progressbar" aria-label="Progress to the next rank" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={next ? Math.round(((points - rank.points) / (next.points - rank.points)) * 100) : 100}>
            <div className="h-full rounded-full" style={{ width: `${next ? ((points - rank.points) / (next.points - rank.points)) * 100 : 100}%`, background: rank.colour }} />
          </div>
          <p className="small mt-1 text-slate-500">{next ? `${next.points - points} points to ${next.name}` : 'The highest rank. Well played.'}</p>
        </div>
      </div>
      {list && (
        <>
          <ul className="mt-4 divide-y divide-line-soft border-t border-line-soft">
            {CASES.filter((c) => solves.some((s) => s.caseId === c.id)).map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <span className="text-ok" aria-hidden="true">✓</span>
                <span className="min-w-0 flex-1">
                  <Link to={`/crisis/${c.id}`} className="block text-[14px] leading-5 text-bone-100 hover:underline">{c.title}</Link>
                  <span className="small text-slate-400">{c.company}, {c.sector.toLowerCase()}</span>
                </span>
                <span className="small mono flex-none text-slate-400">{solves.find((s) => s.caseId === c.id)!.score} / 100</span>
              </li>
            ))}
          </ul>
          <p className="small mt-3 text-slate-400">
            {solved ? `${CASES.length - solved} still waiting. ` : 'Nothing solved yet. '}
            <Link to="/crisis" className="text-bone-100 underline underline-offset-4">Go to the crisis room</Link>
          </p>
          {!user && <p className="small mt-3 text-slate-400">Sign in to keep your rank on your account.</p>}
        </>
      )}
    </section>
  );
}
