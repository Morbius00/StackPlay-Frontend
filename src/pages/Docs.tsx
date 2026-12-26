import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TopBar } from '../app/ui';

/** A word in the colour it has on the canvas. */
const hue = (name: string, text: string) => <b className="font-medium" style={{ color: `var(--${name})` }}>{text}</b>;

type Row = [term: string, text: ReactNode, plain?: string];
type Section = { id: string; title: string; blurb: string; rows: Row[] };

const SECTIONS: Section[] = [
  { id: 'build', title: 'Build', blurb: 'Put a system on the canvas.', rows: [
    ['Add a component', 'Drag it from the library, or click it to place it in the middle. Drop it onto a link to insert it between two nodes.'],
    ['Connect', 'Drag from the dot on the right of one node to another. Requests flow from left to right.'],
    ['Change settings', 'Click a node for instances, capacity and autoscaling. Double-click to rename it.'],
    ['Zones', 'Select several nodes, right-click and group them. A whole zone can be failed at once.'],
  ] },
  { id: 'read', title: 'Read the screen', blurb: 'What the lights and colours mean.', rows: [
    ['Beams of light', <>A {hue('beam-request', 'lime beam')} is a request going out. A {hue('beam-reply', 'cyan beam')} is the response coming back. A {hue('beam-failed', 'rose beam')} with sparks is a failed request.</>, 'A lime beam is a request going out. A cyan beam is the response coming back. A rose beam with sparks is a failed request.'],
    ['Colours', <>A component’s own colour says what kind it is. The ring around it says how it is doing: {hue('signal-ok', 'green')} healthy, {hue('signal-warn', 'amber')} strained, {hue('signal-bad', 'red')} overloaded or down.</>, 'A component’s own colour says what kind it is. The ring around it says how it is doing: green healthy, amber strained, red overloaded or down.'],
    ['Hover a component', 'Its links light up and everything not connected to it quietens, so you can follow one path through a busy design.'],
    ['The i button', 'Every component has one. It explains what the part is in everyday words.'],
    ['Walkthrough', 'Steps through the request path one hop at a time. Start it from View.'],
    ['Run log', 'What happened during a run, under the canvas. Hide it with Hide, and bring it back with Show log.'],
  ] },
  { id: 'run', title: 'Run', blurb: 'Send traffic and break things.', rows: [
    ['Traffic', 'Choose how many users and what shape the traffic takes, or pick a scenario.'],
    ['Failure injection', 'During a run, select a node to terminate it, inject latency or flush its cache. Right-click a link to cut it.'],
    ['Replay', 'Click the timeline to jump to a moment. The same seed gives the same run.'],
  ] },
  { id: 'stacky', title: 'Stacky, score and code', blurb: 'Help with a design, and taking it further.', rows: [
    ['Ask Stacky to build', 'Sign in, describe your app, and Stacky builds it on your canvas. You can change anything it made.'],
    ['Ask Stacky to explain', 'After a run, Stacky says what broke, why, and what to try. Explaining never changes your design. There is a daily limit on messages.'],
    ['Design strength', 'A score in the coach tab for how well the design holds up: copies of each part, a front door, caching and more. It lists what to fix. It is a guide, not a guarantee.'],
    ['Get code', 'In the coach tab, turns your design into a starter project. Services call each other; database and queue code is left for you to write.'],
  ] },
  { id: 'crisis', title: 'Crisis mode', blurb: 'Production is down and you are on call.', rows: [
    ['Who can play', 'The tutorial is open to everyone. The company incidents and warm-ups need you to sign in.'],
    ['Find the fault', 'When the alarm goes, press “Go to the problem” and click a server or its name tag. Red means it is struggling. Read its clue.'],
    ['Fix it', 'Press “Fix the system”, then add parts, change links or change settings. The clock waits while you do. Then roll it out.'],
    ['Win', 'Keep failures under 2% for 10 seconds. User trust drains while requests fail.'],
    ['Score and rank', 'Extra rollouts, money spent and hints lower your score. Your best score on each incident adds up to your rank.'],
    ['Made-up incidents', 'They are practice scenarios, not real incidents or the real systems of the companies named. Stackplay is not affiliated with those companies.'],
  ] },
  { id: 'keys', title: 'Keys', blurb: 'Shortcuts for the canvas.', rows: [
    ['Space', 'Run or pause'], ['Enter', 'Open the focused node'], ['Arrows', 'Move the selection. Hold Shift for bigger steps'],
    ['Delete', 'Remove the selection'], ['Ctrl or ⌘ with Z, C, V, D, A', 'Undo, copy, paste, duplicate, select all'],
  ] },
  { id: 'limits', title: 'What the model leaves out', blurb: 'Where to trust the numbers, and where not to.', rows: [
    ['It is a fluid model', 'It moves requests per second, not individual requests. Numbers are good for comparing designs, not for sizing a real system.'],
    ['Presets are simplified', 'Company presets show common patterns for learning. They are not those companies’ real systems.'],
  ] },
  { id: 'privacy', title: 'Privacy', blurb: 'What is counted when you visit.', rows: [
    ['Visits', 'Your browser makes up a random id, and Stackplay counts it once a day, with your account if you are signed in. It is used to know how many people visit.'],
    ['Page views', 'Vercel Web Analytics counts which pages are opened, without cookies. Ids of projects and shared links are removed first.'],
  ] },
  { id: 'licence', title: 'Licence and copyright', blurb: 'What you may reuse. © 2026 Raj Saha.', rows: [
    ['Stackplay', <>Open source under <a className="text-bone-100 underline underline-offset-4" href="https://github.com/Morbius00/StackPlay-Frontend/blob/main/LICENSE" target="_blank" rel="noreferrer">AGPL-3.0</a>. Keep the credit, and share the source of any version you change and run.</>, 'Open source under AGPL-3.0. Keep the credit, and share the source of any version you change and run.'],
    ['Crisis mode', 'Not open source. The office artwork, characters, incidents, text and sounds are all rights reserved. Do not copy, change, host or publish them, or present them as your own, without written permission.'],
    ['Name and mascot', 'The Stackplay name and logo and the Stacky mascot are not covered by the open-source licence.'],
    ['Other companies', 'Company names and logos belong to their owners.'],
  ] },
];

/** In the Keys section the left column is drawn as keys. */
const KEYS: Record<string, string[]> = {
  Space: ['Space'], Enter: ['Enter'], Arrows: ['←', '↑', '↓', '→'], Delete: ['Delete'], 'Ctrl or ⌘ with Z, C, V, D, A': ['⌘ / Ctrl', 'Z  C  V  D  A'],
};

const plain = (row: Row) => `${row[0]} ${row[2] ?? (typeof row[1] === 'string' ? row[1] : '')}`.toLowerCase();

export default function Docs() {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(SECTIONS[0]!.id);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => SECTIONS.map((s) => ({ ...s, rows: q ? s.rows.filter((r) => plain(r).includes(q) || s.title.toLowerCase().includes(q)) : s.rows })).filter((s) => s.rows.length),
    [q],
  );

  // The contents list follows the section that is on screen.
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting);
      const first = shown.find((s) => seen.get(s.id));
      if (first) setActive(first.id);
    }, { rootMargin: '-25% 0px -60% 0px' });
    for (const s of shown) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [shown]);

  return (
    <div className="relative overflow-x-clip">
      <div className="page-sky" aria-hidden="true" />
      <TopBar />
      <main className="relative mx-auto max-w-[1080px] px-5 pb-28 pt-12">
        <header className="enter max-w-[640px]">
          <span className="docs-pill">Docs</span>
          <h1 className="mt-5 text-balance text-[44px] font-medium leading-[48px] tracking-[-0.03em] sm:text-[56px] sm:leading-[60px]">
            How Stackplay <span className="font-[family-name:var(--font-accent)] font-normal italic">works</span>
          </h1>
          <p className="mt-4 text-[17px] leading-7">Draw a system, send it traffic, and see what gives way. <Link to="/playground" className="text-bone-100 underline underline-offset-4">Open the playground</Link>.</p>
          <label className="docs-search mt-8">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the docs" aria-label="Search the docs" />
            {query && <button type="button" className="close-btn" onClick={() => setQuery('')} aria-label="Clear search" />}
          </label>
        </header>

        <div className="mt-14 grid gap-12 lg:grid-cols-[200px_minmax(0,1fr)]">
          <nav aria-label="On this page" className="hidden lg:block">
            <ul className="sticky top-20 flex flex-col gap-1">
              {shown.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} data-active={active === s.id || undefined} className="docs-toc"
                    onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-6">
            {shown.length === 0 && <p className="docs-card px-6 py-8">Nothing matches “{query}”. Try a shorter word, like “beam” or “zone”.</p>}
            {shown.map((s) => (
              <section key={s.id} id={s.id} className="docs-card scroll-mt-20">
                <div className="flex items-baseline gap-4 px-6 pt-6">
                  <span className="mono text-[12px] text-slate-500">{String(SECTIONS.findIndex((x) => x.id === s.id) + 1).padStart(2, '0')}</span>
                  <div>
                    <h2 className="h3">{s.title}</h2>
                    <p className="small mt-1 text-slate-400">{s.blurb}</p>
                  </div>
                </div>
                <dl className="mt-4 pb-2">
                  {s.rows.map((row) => (
                    <div key={row[0]} className="docs-row grid gap-1 px-6 py-4 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-6">
                      <dt className="text-bone-100">
                        {s.id === 'keys' && KEYS[row[0]] ? <span className="flex flex-wrap gap-1.5">{KEYS[row[0]]!.map((k) => <kbd key={k} className="kbd">{k}</kbd>)}</span> : row[0]}
                      </dt>
                      <dd>{row[1]}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            {!q && (
              <div className="docs-card flex flex-wrap items-center justify-between gap-4 px-6 py-6">
                <div>
                  <h2 className="h3">Ready to break something?</h2>
                  <p className="small mt-1 text-slate-400">Start from a blank canvas, or open a company preset and fork it.</p>
                </div>
                <div className="flex gap-3">
                  <Link to="/playground" className="btn btn-primary">Open playground</Link>
                  <Link to="/explore" className="btn btn-secondary">Explore companies</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
