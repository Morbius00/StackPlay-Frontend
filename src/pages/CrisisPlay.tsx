/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Mascot } from '../app/Mascot';
import { Dialog } from '../app/ui';
import { Badge } from '../features/crisis/Badge';
import { CASES, TRAINING, type CrisisCase } from '../features/crisis/cases';
import { Coach, HowTo, markGuideSeen, type TourStep } from '../features/crisis/Guide';
import { LOGOS } from '../features/crisis/logos';
import { useDockHeight } from '../features/crisis/Dock';
import { explain, progressOf, troubles } from '../features/crisis/report';
import { Problems, Segments, Steady } from '../features/crisis/ProblemBar';
import { createGame, scoreOf, STATUS, type Status, type View } from '../features/crisis/game';
import { Office } from '../features/crisis/Office';
import { NAMES } from '../features/crisis/office/cast';
import { loadProgress, rankOf, recordSolve, useProgress } from '../features/crisis/progress';
import { play, toggleSound, useSound } from '../features/crisis/sound';
import { Workbench } from '../features/crisis/Workbench';
import { useAuth } from '../lib/auth';
import { toast } from '../lib/toast';

/** One simulated second takes this long to watch at normal speed. */
const BEAT_MS = 850;
/** The hour on the office clock when each story starts. */
const OPENS: Record<string, number> = { 'zomato-new-year': 23, 'swiggy-ipl': 22, 'bookmyshow-tour': 12, 'razorpay-bank': 14, 'paytm-hotkey': 19, 'phonepe-diwali': 18, 'uber-midnight': 0, 'netflix-premiere': 21, 'flipkart-sale': 0, 'zerodha-bell': 9, 'dinner-rush': 20, 'salary-day': 10, 'ticket-sale': 12, 'viral-post': 16 };
const TABS = ['Incident', 'Messages', 'Status page', 'Log'] as const;
type Tab = (typeof TABS)[number];

export default function CrisisPlay() {
  const { id } = useParams();
  const crisis = [TRAINING, ...CASES].find((c) => c.id === id);
  // A new case starts from nothing.
  return crisis ? <Play key={crisis.id} crisis={crisis} /> : <Navigate to="/crisis" replace />;
}

/** How bad it is, in words, worst first. */
const IMPACT = ['Critical impact', 'High impact', 'Medium impact', 'Low impact'];
/** How bad it is, 1 being the worst. */
const severity = (view: View) => (view.phase !== 'crisis' ? 5 : view.failing > 40 ? 1 : view.failing > 10 ? 2 : view.failing >= 2 ? 3 : 4);

function Meter({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="min-w-[120px]">
      <div className="flex justify-between gap-2"><span className="label">{label}</span><span className={`mono text-[12px] ${tone}`}>{value.toFixed(value === 100 || value === 0 ? 0 : 1)}%</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700"><div className={`h-full rounded-full bg-current transition-[width] duration-700 ${tone}`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function Play({ crisis }: { crisis: CrisisCase }) {
  const game = useRef(createGame(crisis));
  const [view, setView] = useState<View>(() => game.current.view());
  const [history, setHistory] = useState<number[]>([]);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [desk, setDesk] = useState(false);
  const [closed, setClosed] = useState(false);
  const [tab, setTab] = useState<Tab>('Incident');
  // On a phone the office needs the room, so the panel starts folded away.
  const [dock, setDock] = useState(() => window.innerWidth >= 640);
  const [help, setHelp] = useState(false);
  const sizer = useDockHeight(dock, setDock);
  const sound = useSound((s) => s.on);
  const user = useAuth((s) => s.user);
  const solves = useProgress((s) => s.solves);
  const over = view.phase === 'won' || view.phase === 'lost';
  const running = started && !paused && !desk && !over;
  const broken = view.phase === 'crisis';

  useEffect(() => {
    void loadProgress();
  }, [user?.id]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const next = game.current.step();
      setView(next);
      setHistory((h) => [...h, next.failing].slice(-60));
    }, BEAT_MS / speed);
    return () => clearInterval(timer);
  }, [running, speed]);

  // Sounds follow the story: the alarm, each new message, trust running low and the ending.
  useEffect(() => {
    if (view.phase === 'crisis') play('alarm');
    if (view.phase === 'won') play('success');
    if (view.phase === 'lost') play('fail');
  }, [view.phase]);
  useEffect(() => {
    if (view.messages.length) play('message');
  }, [view.messages.length]);
  const low = view.trust <= 25 ? 2 : view.trust <= 50 ? 1 : 0;
  useEffect(() => {
    if (low && view.phase === 'crisis') play('warning');
  }, [low]);

  useEffect(() => {
    if (view.phase !== 'won') return;
    if (crisis.training) return markGuideSeen();
    const before = rankOf(useProgress.getState().solves).level;
    recordSolve({ caseId: crisis.id, score: scoreOf(view), seconds: Math.max(1, Math.round(view.t - crisis.incidentAt)) });
    const after = rankOf(useProgress.getState().solves);
    if (after.level > before) toast(`New rank: ${after.rank.name}`);
  }, [view.phase]);

  function again() {
    game.current = createGame(crisis);
    setView(game.current.view());
    setHistory([]);
    setPicked(null);
    setClosed(false);
    setPaused(false);
    setTab('Incident');
  }

  /** Chooses a part to look at. Choosing it again lets it go. */
  function look(id: string | null) {
    const next = id === picked ? null : id;
    setPicked(next);
    if (next) {
      play('select');
      game.current.inspect(next);
    }
  }

  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setPicked(null);
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);

  const parts = view.graph.nodes.filter((n) => n.kind !== 'users');
  const chosen = parts.find((n) => n.id === picked);
  const metrics = chosen && view.nodes[chosen.id];
  const since = Math.max(0, Math.round(view.t - crisis.incidentAt));
  const sev = severity(view);
  // The alarm voices take turns until the team starts on something, then they report on it.
  const news = view.log.at(-1);
  const speech = !started ? null
    : view.phase === 'calm' ? { who: 'engineer' as const, text: crisis.calm }
    : view.phase === 'won' ? { who: 'boss' as const, text: 'It is back. Well done, team!' }
    : view.phase === 'lost' ? { who: 'boss' as const, text: 'We have lost them. Let us try that again.' }
    : news && view.t - news.t < 6 ? { who: 'engineer' as const, text: news.text }
    : crisis.alarm[Math.floor(since / 7) % crisis.alarm.length]!;
  const unanswered = view.messages.filter((m) => m.sent === undefined).length;
  const clock = `${String(OPENS[crisis.id] ?? 9).padStart(2, '0')}:${String(Math.min(59, Math.floor(view.t))).padStart(2, '0')}`;

  const rating = rankOf(solves);
  const report = view.phase === 'lost' ? explain(crisis, view) : null;
  // A change went live and it was not enough: say what is still wrong.
  const problems = progressOf(crisis, view);
  const fixed = problems.filter((p) => p.fixed).length;
  // Everything listed is dealt with and it still hurts: name what is struggling.
  const stuck = broken && view.deploys > 0 && !view.working && view.failing >= 2 && fixed === problems.length ? troubles(view)[0] : undefined;
  const next = CASES[(CASES.indexOf(crisis) + 1) % CASES.length]!;

  // The tutorial reads the game, so it moves on by itself when the player does the thing.
  const tour: TourStep | null = !crisis.training || desk ? null
    : !started ? { at: 1, title: 'Welcome to your first shift', text: 'Press “Start your shift” to walk into the office.', target: '[data-tour="start"]' }
    : view.phase === 'calm' ? { at: 2, title: 'All is calm', text: 'This is your office. Drag to look around, scroll to zoom. Something is about to break.' }
    : view.phase === 'won' ? { at: 8, title: 'You did it', text: 'Failures stopped and the office calmed down. Now try a real incident.' }
    : view.working || view.deploys > 0 && view.failing < 2 ? { at: 7, title: 'Watch it recover', text: 'The team is rolling out your change. Stay under 2% failing for 10 seconds.' }
    : picked !== 'web' ? { at: 3, title: 'The alarm! Find the cause', text: 'Click the “Web Server” name tag with the red dot, above the black server cabinets.', target: '[data-rack="web"], [data-tour="problem"]' }
    : { at: 4, title: 'It is completely full', text: 'The card at the bottom left shows its load. Now press “Fix the system”.', target: '[data-tour="fix"]' };

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-950">
      <header className={`flex flex-none flex-wrap items-center gap-x-5 gap-y-2 border-b px-4 py-2 max-sm:gap-x-2 transition-colors ${broken ? 'border-bad/50 bg-[#1c1015]' : 'border-line-soft bg-ink-850'}`}>
        <div className="flex items-center gap-3 max-sm:gap-2">
          <Link to="/crisis" className="btn btn-secondary btn-icon flex-none" aria-label="Back to incidents" title="Back to incidents">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </Link>
          {LOGOS[crisis.company]
            ? <img src={LOGOS[crisis.company]!.src} alt={crisis.company} className="block w-auto max-w-[130px] object-contain" style={{ height: Math.round(LOGOS[crisis.company]!.height * 0.8) }} draggable={false} />
            : <span className="text-[14px] font-medium text-bone-50">{crisis.company}</span>}
          <span className="mono rounded-md border border-line px-1.5 py-0.5 text-[12px] text-slate-300" title="Office time">{clock}</span>
        </div>
        <span className={`flex h-8 items-center gap-2 rounded-lg border px-2.5 ${sev <= 2 ? 'border-bad/60 text-bad' : sev <= 4 ? 'border-warn/60 text-warn' : view.phase === 'lost' ? 'border-bad/60 text-bad' : 'border-line text-ok'}`} title="How badly users are affected right now">
          <span className={`h-2 w-2 rounded-full bg-current ${broken ? 'office-pulse' : ''}`} aria-hidden="true" />
          <span className="label !text-current">{broken ? IMPACT[sev - 1] : view.phase === 'won' ? 'Resolved' : view.phase === 'lost' ? 'Lost' : 'All calm'}</span>
        </span>
        <Meter label="Uptime" value={view.uptime} tone={view.uptime > 97 ? 'text-ok' : view.uptime > 80 ? 'text-warn' : 'text-bad'} />
        <Meter label="User trust" value={view.trust} tone={view.trust > 60 ? 'text-ok' : view.trust > 30 ? 'text-warn' : 'text-bad'} />
        {view.phase !== 'calm' && (
          <div className="min-w-[132px] max-sm:hidden">
            <div className="flex justify-between gap-2"><span className="label">Problems fixed</span><span className="mono text-[12px] text-bone-100">{fixed} of {problems.length}</span></div>
            <Segments list={problems} />
          </div>
        )}
        <span className="max-sm:hidden"><span className="label block">Spent</span><span className="mono text-[15px] text-bone-50">${view.spent.toLocaleString('en-US')}</span></span>
        <span className="flex-1" />
        <button className="btn btn-secondary btn-icon" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} aria-pressed={sound} title={sound ? 'Sound on' : 'Sound off'} onClick={toggleSound}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />
            <path d={sound ? 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12' : 'M16 9.500l5 5M21 9.500l-5 5'} />
          </svg>
        </button>
        <button className="btn btn-secondary btn-icon" aria-label="How to play" title="How to play" onClick={() => setHelp(true)}>?</button>
        <button className="btn btn-primary !h-8 max-sm:!px-2.5" onClick={() => setDesk(true)} disabled={!started || over}><span className="max-sm:hidden">Open the system</span><span className="sm:hidden">System</span></button>
        <div className="popover flex gap-0.5 p-1" role="group" aria-label="Speed">
          <button className={`btn !h-7 !px-2 ${paused ? 'chosen border' : 'btn-ghost'}`} onClick={() => setPaused(!paused)} disabled={!started || over} aria-pressed={paused}>{paused ? '▶ Resume' : '❚❚ Pause'}</button>
          {[1, 2, 4].map((s) => <button key={s} className={`btn !h-7 !px-2 ${speed === s ? 'chosen border' : 'btn-ghost'}`} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>)}
        </div>
      </header>

      <p className={`small flex-none truncate border-b border-line-soft px-4 py-1 ${broken ? 'bg-bad/10 text-bone-100' : 'bg-ink-900 text-slate-400'}`} aria-live="polite">
        <span className={broken ? 'text-bad' : ''}>◉ </span>{news?.text ?? crisis.brief}
      </p>

      <main ref={sizer.office} className="relative min-h-[90px] flex-1 overflow-hidden">
        <Office
          company={crisis.company} colour={crisis.colour} mood={view.phase} failing={view.failing} latencyMs={view.latencyMs} history={history} speech={speech} working={!!view.working} onRack={look}
          racks={parts.map((n) => ({ id: n.id, label: n.label, health: view.nodes[n.id]?.health ?? 'idle', selected: n.id === picked }))}
        />

        {started && view.phase !== 'calm' && (
          <section className="popover absolute right-3 top-3 w-[min(300px,calc(100%-24px))] p-3 max-sm:bottom-3 max-sm:top-auto max-sm:w-[calc(100%-24px)]" aria-label="Active incident">
            <p className="label flex justify-between"><span className={broken ? 'text-bad' : 'text-ok'}>{broken ? 'Active incident' : 'Closed'}</span><span className="mono">{since}s</span></p>
            <p className="mt-1 text-[13px] font-medium text-bone-100 max-sm:hidden">{crisis.title}</p>
            <p className="small text-slate-400 max-sm:hidden">{Math.round(view.failing)}% failing · {view.latencyMs >= 1000 ? `${(view.latencyMs / 1000).toFixed(1)} s` : `${Math.round(view.latencyMs)} ms`} response</p>
            <Problems list={problems} />
            {broken && view.failing < 2 && view.steady > 0 && <Steady seconds={view.steady} />}
            {stuck && <p className="small mt-1.5 rounded-lg border border-warn/40 px-2 py-1 text-warn">Still failing: {stuck}</p>}
            {view.working ? (
              <>
                <p className="small mt-2 text-warn">Rolling out, {view.working.left}s left</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700"><div className="h-full bg-warn transition-[width] duration-700" style={{ width: `${100 - (view.working.left / view.working.total) * 100}%` }} /></div>
              </>
            ) : broken && (
              <div className="mt-2 flex gap-2">
                {!view.acknowledged && <button className="btn btn-secondary !h-8 flex-1" onClick={() => { play('click'); setView(game.current.acknowledge()); }}>Acknowledge</button>}
                <button className="btn btn-primary !h-8 flex-1" data-tour="fix" onClick={() => { play('click'); setDesk(true); }}>Fix the system</button>
              </div>
            )}
          </section>
        )}

        {chosen && metrics && (
          <section className="popover absolute bottom-3 left-3 z-10 w-[min(280px,calc(100%-24px))] p-3 max-sm:bottom-auto max-sm:top-24" aria-label={`${chosen.label} details`}>
            <p className="flex items-center justify-between gap-2"><span className="text-[13px] font-medium text-bone-100">{chosen.label}</span><button className="close-btn" aria-label="Close" onClick={() => setPicked(null)} /></p>
            <dl className="mt-1 grid grid-cols-2 gap-x-3 text-[12px]">
              {([['Load', `${Math.round(metrics.utilisation * 100)}%`], ['Failing', `${Math.round(metrics.errorRate * 100)}%`], ['Requests/s', Math.round(metrics.arrivalRate).toLocaleString('en-US')], ['Copies', String(metrics.instancesRunning)]] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2"><dt className="text-slate-400">{k}</dt><dd className="mono text-bone-100">{v}</dd></div>
              ))}
            </dl>
            <p className="small mt-2">{!broken ? 'Nothing unusual right now.' : view.deploys && view.failing < 2 ? 'It has recovered.' : crisis.clues[chosen.id] ?? 'Newly added by your team.'}</p>
          </section>
        )}

        {!started && (
          <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-ink-950/55 p-4">
            <div className="surface w-[min(440px,100%)] !rounded-2xl p-6 text-center">
              <Mascot pose="wave" className="mx-auto h-20 max-sm:hidden" />
              {LOGOS[crisis.company] && <img src={LOGOS[crisis.company]!.src} alt={crisis.company} className="mx-auto mt-3 block w-auto max-w-[200px] object-contain" style={{ height: LOGOS[crisis.company]!.height }} />}
              <p className="label mt-2">{LOGOS[crisis.company] ? crisis.sector : `${crisis.company} · ${crisis.sector}`}</p>
              <h1 className="h3 mt-1">{crisis.title}</h1>
              <p className="small mt-2">{crisis.brief}</p>
              <p className="small mt-2 text-slate-400">You are the on-call engineer. Your job: get failing requests under 2% and keep them there.</p>
              <button className="btn btn-primary mt-4 w-full" data-tour="start" onClick={() => { play('click'); setStarted(true); }}>Start your shift</button>
              {!crisis.training && (
                <>
                  <p className="small mt-3">First time? <Link to="/crisis/training" className="text-bone-100 underline underline-offset-4">Play the 2-minute tutorial</Link></p>
                  <p className="mt-2 text-[11px] leading-4 text-slate-500">A made-up practice scenario, not a real incident. Names and logos belong to their owners; Stackplay is not affiliated with them. Crisis mode © 2026 Raj Saha. All rights reserved.</p>
                </>
              )}
            </div>
          </div>
        )}
        {tour && <Coach step={tour} className={!started ? '!bottom-3 !top-auto' : ''} />}
      </main>

      <footer className="flex-none border-t border-line bg-ink-850">
        <div className="dock-grip" {...sizer.grip}><span aria-hidden="true" /></div>
        <div className="dock-tabs flex items-center gap-5 overflow-x-auto px-4 max-sm:gap-1 max-sm:px-2">
          <div className="flex gap-5 max-sm:gap-2.5" role="tablist">
            {TABS.map((t) => (
              <button key={t} className="tab whitespace-nowrap" role="tab" aria-selected={dock && tab === t} onClick={() => { setTab(t); setDock(true); }}>
                {t}{t === 'Messages' && unanswered > 0 && <span className="mono ml-1.5 rounded-full bg-bad px-1.5 text-[10px] text-white">{unanswered}</span>}
              </button>
            ))}
          </div>
          <span className="flex-1" />
          <button className="btn btn-ghost !h-7 !px-2" aria-expanded={dock} aria-label={dock ? 'Hide the panel' : 'Show the panel'} onClick={() => setDock(!dock)}><span className="max-sm:hidden">{dock ? 'Hide' : 'Show'}&nbsp;</span>{dock ? '▾' : '▴'}</button>
        </div>

        {dock && (
          <div ref={sizer.panel} className="max-h-[calc(100dvh-230px)] overflow-y-auto border-t border-line-soft px-4 py-2 max-sm:max-h-[calc(100dvh-330px)]" style={{ height: sizer.height }}>
            {tab === 'Incident' && (
              <div className="flex flex-wrap items-center gap-x-10 gap-y-2 py-2">
                <div><p className="label">State</p><p className={broken && view.failing >= 2 ? 'text-bad' : 'text-ok'}>{broken ? (view.failing >= 2 ? 'Users are affected' : 'Recovering') : view.phase === 'won' ? 'Resolved' : view.phase === 'lost' ? 'Users gave up' : 'All systems normal'}</p></div>
                <div><p className="label">Requests failing</p><p className="mono text-bone-100">{Math.round(view.failing)}%</p></div>
                <div><p className="label">Roll outs</p><p className="mono text-bone-100">{view.deploys}</p></div>
                <div><p className="label">Hints used</p><p className="mono text-bone-100">{view.hints} / 3</p></div>
                <div><p className="label">Your rank</p><p className="text-bone-100">{rating.rank.name}</p></div>
                {view.phase !== 'calm' && <div className="w-full max-w-[420px]"><Problems list={problems} full /></div>}
              </div>
            )}
            {tab === 'Messages' && (view.messages.length ? (
              <ul className="space-y-2">
                {[...view.messages].reverse().map((m) => (
                  <li key={m.id} className="surface px-3 py-2">
                    <p className="label flex justify-between"><span className="text-warn">{NAMES[m.who]}</span><span>{m.sent === undefined ? 'Waiting for you' : 'Answered'}</span></p>
                    <p className="small text-bone-100">{m.text}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {m.sent === undefined
                        ? m.replies.map((r, i) => <button key={r.text} className="btn btn-secondary !h-auto !whitespace-normal !py-1 text-left" disabled={!broken} onClick={() => { play('click'); setView(game.current.reply(m.id, i)); }}>{r.text}</button>)
                        : <p className="small text-slate-400">You: {m.replies[m.sent]!.text}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="small text-slate-400">No messages. Enjoy the quiet.</p>)}
            {tab === 'Status page' && (
              <div>
                <p className="small text-slate-400">What your users can see. Post only what is true: claiming progress that has not happened costs trust.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(STATUS) as Status[]).map((s) => (
                    <button key={s} className={`btn btn-secondary !h-8 ${view.posted.includes(s) ? 'chosen' : ''}`} disabled={!broken || view.posted.includes(s)} onClick={() => { play('click'); setView(game.current.post(s)); }}>{view.posted.includes(s) ? '✓ ' : ''}{STATUS[s]}</button>
                  ))}
                </div>
                <p className="small mt-2 text-slate-400">“Cause identified” is only true once you have looked at the part that is causing it.</p>
              </div>
            )}
            {tab === 'Log' && (view.log.length
              ? <ol>{[...view.log].reverse().map((l, i) => <li key={i} className="small"><span className="mono text-slate-500">{Math.round(l.t)}s </span>{l.text}</li>)}</ol>
              : <p className="small text-slate-400">Nothing has happened yet.</p>)}
          </div>
        )}
      </footer>

      {help && <HowTo onClose={() => setHelp(false)} />}
      {desk && (
        <Workbench
          crisis={crisis} view={view} onClose={() => setDesk(false)} onHint={() => { play('hint'); setView(game.current.hint()); }}
          onDeploy={(graph, restarts) => { play('deploy'); setView(game.current.deploy(graph, restarts)); setPicked(null); setPaused(false); setDesk(false); }}
        />
      )}

      {over && !closed && (
        <Dialog title={view.phase !== 'won' ? 'The users gave up' : crisis.training ? 'Tutorial complete' : 'Incident resolved'} wide={view.phase === 'lost'} onClose={() => setClosed(true)}>
          {view.phase === 'won' && crisis.training ? (
            <>
              <p className="small">That is the whole game: wait for the alarm, find the struggling part, change the design and roll it out.</p>
              <p className="small mt-2">The real incidents have more than one thing wrong. Fix what you find, then look again.</p>
              {!user && <p className="small mt-2 text-bone-100">Sign in to take them on and earn a rank. It is free.</p>}
            </>
          ) : view.phase === 'won' ? (
            <>
              <div className="flex items-center gap-3">
                <Badge level={rating.level} />
                <div>
                  <p className="h3 !mb-0 text-ok">{scoreOf(view)} / 100</p>
                  <p className="small text-slate-400">{rating.rank.name}, {rating.points} points</p>
                </div>
              </div>
              <p className="small mt-3">Fixed {since} seconds after it broke, with {view.trust}% of user trust left, ${view.spent.toLocaleString('en-US')} spent, {view.deploys} roll out{view.deploys === 1 ? '' : 's'} and {view.hints} hint{view.hints === 1 ? '' : 's'}.</p>
              <p className="label mt-3">What went wrong</p>
              <p className="small">{crisis.cause}</p>
              <p className="label mt-3">Remember this: {crisis.lesson.concept}</p>
              <p className="small">{crisis.lesson.text}</p>
              {!user && <p className="small mt-3 text-slate-400"><Link to="/login" className="text-bone-100 underline underline-offset-4">Sign in</Link> to keep your badge on your profile.</p>}
            </>
          ) : report && (
            <>
              <p className="small text-bone-100">{report.ended}</p>
              <p className="label mt-4">What you did</p>
              <p className="small">{report.did}</p>
              {report.troubles.length > 0 && (
                <>
                  <p className="label mt-4">Still broken at the end</p>
                  <ul>{report.troubles.map((t) => <li key={t} className="small text-bad">• {t}</li>)}</ul>
                </>
              )}
              <p className="label mt-4">Why it happened</p>
              <p className="small">{report.cause}</p>
              <p className="label mt-4">How to solve it</p>
              <ol className="mt-1 space-y-2">
                {report.steps.map((step) => (
                  <li key={step.text} className="surface flex gap-2.5 px-3 py-2">
                    <span className={`flex-none font-bold ${step.done ? 'text-ok' : 'text-bad'}`} aria-hidden="true">{step.done ? '✓' : '✗'}</span>
                    <span>
                      <span className="small block font-medium text-bone-100">{step.text}</span>
                      <span className="small block text-slate-400">{step.why}</span>
                      <span className={`label mt-0.5 block ${step.done ? '!text-ok' : '!text-bad'}`}>{step.done ? 'You did this' : 'Still missing'}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="small mt-3 text-slate-400">To put a part between two others, click the link between them, then pick the part from the list.</p>
            </>
          )}
          <div className={`flex justify-end gap-2 ${report ? 'sticky -bottom-6 -mx-6 -mb-6 mt-3 border-t border-line-soft bg-ink-900 px-6 py-3' : 'mt-4'}`}>
            <button className="btn btn-ghost" onClick={again}>Play again</button>
            {view.phase === 'won' && crisis.training && !user ? <Link className="btn btn-primary" to="/login" state={{ from: '/crisis' }}>Sign in to play more</Link>
              : view.phase === 'won' ? <Link className="btn btn-primary" to={crisis.training ? '/crisis' : `/crisis/${next.id}`}>{crisis.training ? 'Choose an incident' : 'Next incident'}</Link> : <button className="btn btn-primary" onClick={() => setClosed(true)}>Look around</button>}
          </div>
        </Dialog>
      )}
      {over && closed && (
        <div className="fixed bottom-4 right-4 z-30 flex gap-2">
          {view.phase === 'lost' && <button className="btn btn-secondary bg-ink-900" onClick={() => setClosed(false)}>Why did it fail?</button>}
          <button className="btn btn-primary" onClick={again}>Play again</button>
        </div>
      )}
    </div>
  );
}
