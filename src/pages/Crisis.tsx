/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { TopBar } from '../app/ui';
import { Badge } from '../features/crisis/Badge';
import { CASES, WARMUPS, type CrisisCase } from '../features/crisis/cases';
import { COMPANY_CASES } from '../features/crisis/companyCases';
import { HowTo, markGuideSeen, seenGuide, STEPS } from '../features/crisis/Guide';
import { LOGOS } from '../features/crisis/logos';
import { Office, type Rack } from '../features/crisis/Office';
import { loadProgress, rankOf, RANKS, useProgress, type Solve } from '../features/crisis/progress';
import { useAuth } from '../lib/auth';

const PIPS = { Easy: 1, Medium: 2, Hard: 3, Expert: 4 } as const;
const TONE = { Easy: 'var(--signal-ok)', Medium: 'var(--signal-warn)', Hard: '#ff8a5c', Expert: 'var(--signal-bad)' } as const;
const FILTERS = ['All', 'Hard', 'Expert', 'Not solved'] as const;

/** What the office in the header is showing: a normal day going slightly wrong. */
const POSTER: Rack[] = ['Gateway', 'Orders', 'Payments', 'Cache', 'Database', 'Queue', 'Search', 'Workers'].map((label, i) => ({
  id: label, label, selected: false, health: i === 4 ? 'overloaded' : i === 2 ? 'strained' : 'healthy',
}));
const HISTORY = [0, 0, 0, 0, 0, 0, 2, 6, 14, 22, 31, 38, 41, 44, 43, 46];

function Difficulty({ level }: { level: CrisisCase['level'] }) {
  return (
    <span className="flex items-center gap-1.5" style={{ color: TONE[level] }}>
      <span className="flex gap-0.5" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <span key={i} className="h-2.5 w-1 rounded-sm bg-current" style={{ opacity: i < PIPS[level] ? 1 : 0.2 }} />)}
      </span>
      <span className="label !text-current">{level}</span>
    </span>
  );
}

/** `locked`: nobody is signed in, so opening it leads to sign-in first. */
function CaseCard({ c, solve, locked }: { c: CrisisCase; solve?: Solve; locked: boolean }) {
  const logo = LOGOS[c.company];
  const state = locked
    ? <svg className="flex-none text-slate-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" role="img" aria-label="Sign in needed"><rect x="4" y="10.500" width="16" height="10" rx="2.500" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></svg>
    : solve
    ? <span className="mono rounded-full border border-ok/40 px-2 py-0.5 text-[11px] text-ok">✓ {solve.score}</span>
    : <span className="case-live" title="Waiting for an engineer" />;
  return (
    <li>
      <Link to={`/crisis/${c.id}`} className="case-card" style={{ '--brand': c.colour } as React.CSSProperties}>
        {logo ? (
          <>
            <span className="flex h-10 items-center justify-between gap-3">
              <img src={logo.src} alt={c.company} className="w-auto max-w-[70%] object-contain object-left" style={{ height: logo.height }} draggable={false} />
              {state}
            </span>
            <span className="small mt-1 block leading-4 text-slate-400">{c.sector}</span>
          </>
        ) : (
          <span className="flex items-center gap-3">
            <span className="case-mark" aria-hidden="true">{c.company[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-bone-50">{c.company}</span>
              <span className="small block truncate leading-4 text-slate-400">{c.sector}</span>
            </span>
            {state}
          </span>
        )}
        <span className="mt-4 block text-[17px] font-medium leading-6 text-bone-100">{c.title}</span>
        <span className="small mt-1.5 block">{c.brief}</span>
        <span className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Difficulty level={c.level} />
          <span className="case-go small">{locked ? 'Sign in to play' : solve ? 'Play again' : 'Take the call'} →</span>
        </span>
      </Link>
    </li>
  );
}

function Ladder() {
  const solves = useProgress((s) => s.solves);
  const { points, level, rank, next } = rankOf(solves);
  const solved = solves.filter((s) => CASES.some((c) => c.id === s.caseId)).length;
  const share = next ? (points - rank.points) / (next.points - rank.points) : 1;
  return (
    <section className="profile-card mt-4 flex flex-wrap items-center gap-x-10 gap-y-5 p-5" aria-label="Your engineering rank">
      <div className="flex min-w-[260px] flex-1 items-center gap-4">
        <Badge level={level} size={64} />
        <div className="min-w-0 flex-1">
          <p className="label">Your rank</p>
          <p className="text-[18px] font-medium leading-6 text-bone-50">{rank.name}</p>
          <p className="small text-slate-400">{solved} of {CASES.length} solved, {points} points</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-800" role="progressbar" aria-label="Progress to the next rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
            <div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: rank.colour }} />
          </div>
          <p className="small mt-1 text-slate-500">{next ? `${next.points - points} points to ${next.name}` : 'The highest rank. Well played.'}</p>
        </div>
      </div>
      <ol className="flex gap-1 max-sm:w-full max-sm:justify-between sm:gap-3" aria-label="All ranks">
        {RANKS.map((r, i) => (
          <li key={r.name} className={`w-[72px] text-center max-sm:w-[58px] ${i > level ? 'grayscale [&>span:first-child]:opacity-40' : ''}`}>
            <span className="flex justify-center"><Badge level={i} size={i === level ? 48 : 38} /></span>
            <span className="mt-1 block text-[10px] leading-3 text-slate-300">{r.name.replace(' System Engineer', '') || r.name}</span>
            <span className="mono block text-[10px] text-slate-400">{r.points}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Crisis() {
  const solves = useProgress((s) => s.solves);
  const user = useAuth((s) => s.user);
  // Not until the stored session has been read, or the locks would flash for someone signed in.
  const locked = useAuth((s) => s.ready && !s.user);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  // Offered once to anyone who has never seen it and has not solved anything.
  const [help, setHelp] = useState(() => !seenGuide());
  useEffect(() => {
    void loadProgress();
  }, [user?.id]);

  const solveOf = (c: CrisisCase) => solves.find((s) => s.caseId === c.id);
  const fits = (c: CrisisCase) => filter === 'All' || (filter === 'Not solved' ? !solveOf(c) : c.level === filter);
  const companies = COMPANY_CASES.filter(fits);
  const warmups = WARMUPS.filter(fits);
  const close = () => {
    markGuideSeen();
    setHelp(false);
  };

  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-6">
        <section className="crisis-hero">
          <Office preview company="On-call" mood="crisis" failing={46} latencyMs={1800} history={HISTORY} racks={POSTER} speech={null} working={false} onRack={() => {}} />
          <div className="crisis-hero-text">
            <p className="label !text-bad">● Live incidents</p>
            <h1 className="mt-2 text-[34px] font-medium leading-[40px] tracking-tight text-bone-50 max-sm:text-[26px] max-sm:leading-8">Production is down.<br />You are on call.</h1>
            <p className="mt-3 max-w-[40ch] text-[14px] leading-6 text-slate-300">Walk into the office, find what broke, redesign the system by hand and win back your users.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link className="btn btn-primary" to="/crisis/training">▶ Play the tutorial</Link>
              <button className="btn btn-secondary" onClick={() => setHelp(true)}>How it works</button>
            </div>
            <p className="small mt-4 text-slate-400">{COMPANY_CASES.length} company incidents · {WARMUPS.length} warm-ups · {RANKS.length} ranks</p>
          </div>
        </section>

        {locked ? (
          <section className="profile-card mt-4 flex flex-wrap items-center justify-between gap-4 p-5" aria-label="Sign in to play">
            <div className="flex items-center gap-4">
              <Badge level={0} size={56} />
              <div>
                <p className="text-[17px] font-medium leading-6 text-bone-50">Sign in to take on the incidents</p>
                <p className="small text-slate-400">The tutorial is open to everyone. The {CASES.length} incidents, your score and your rank need a free account.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-primary" to="/login" state={{ from: '/crisis' }}>Sign in</Link>
              <Link className="btn btn-secondary" to="/signup" state={{ from: '/crisis' }}>Create an account</Link>
            </div>
          </section>
        ) : <Ladder />}

        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="How to play">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-line-soft bg-ink-900 p-4">
              <span className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-ink-850">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--signal-focus)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.icon} /></svg>
                </span>
                <span className="mono text-[11px] text-slate-500">0{i + 1}</span>
              </span>
              <p className="mt-2 text-[14px] font-medium text-bone-100">{s.title}</p>
              <p className="small mt-1 text-slate-400">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="h3">Company incidents</h2>
          <div className="flex gap-1.5" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button key={f} className={`rounded-full border px-3 py-1 text-[12px] ${filter === f ? 'chosen' : 'border-line text-slate-300'}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>
        </div>
        {companies.length
          ? <ul className="case-grid mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{companies.map((c) => <CaseCard key={c.id} c={c} solve={solveOf(c)} locked={locked} />)}</ul>
          : <p className="small mt-4 text-slate-400">Nothing left under this filter. Well done.</p>}

        {warmups.length > 0 && (
          <>
            <h2 className="h3 mt-10">Warm-ups</h2>
            <p className="small text-slate-400">One thing is wrong in each. A good place to start.</p>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{warmups.map((c) => <CaseCard key={c.id} c={c} solve={solveOf(c)} locked={locked} />)}</ul>
          </>
        )}

        <p className="small mt-10 text-slate-500">Made-up practice scenarios, not real incidents or real architectures. Company names and logos belong to their owners, and Stackplay is not affiliated with them.</p>
        <p className="small mt-2 text-slate-500">Crisis mode, including its office artwork, incidents and sounds, is © 2026 Raj Saha. All rights reserved.</p>
      </main>
      {help && <HowTo onClose={close} />}
    </div>
  );
}
