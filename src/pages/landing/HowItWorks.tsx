/**
 * The four things you do with a design. The picture stays put while the steps
 * scroll past it, and changes to match the step in the middle of the screen.
 */
import { useEffect, useRef, useState } from 'react';
import { miniGraph, MiniSim } from '../../features/effects/MiniSim';
import type { Snapshot } from '../../features/simulation/types';
import type { ScenarioConfig } from '../../shared/scenario';
import { useScrollProgress } from './useScroll';

const run = (peakUsers: number, durationSeconds: number, failures: ScenarioConfig['failures'] = []): ScenarioConfig => ({
  traffic: { kind: 'ramp', peakUsers, durationSeconds, requestsPerUserPerSec: 0.2, readRatio: 0.8 }, failures, seed: 7,
});
const GRAPH = miniGraph(
  [
    ['users', 'users', 'Users', 8, 92], ['lb', 'loadBalancer', 'Load balancer', 156, 92, 1],
    ['api', 'appService', 'API', 304, 92, 3], ['cache', 'cache', 'Cache', 456, 16, 1], ['db', 'sqlDb', 'Database', 456, 168, 1],
  ],
  [['users', 'lb'], ['lb', 'api'], ['api', 'cache'], ['api', 'db']],
);
const STEPS = [
  {
    title: 'Design', note: 'Building', scenario: run(6000, 30), build: true,
    text: 'Drag load balancers, services, caches, queues and databases onto the canvas and connect them.',
    points: ['Generic parts, plus their AWS and Google Cloud equivalents', 'Instances, capacity and autoscaling set per component', 'Start blank, or fork a reference architecture'],
  },
  {
    title: 'Load test', note: 'Traffic rising', scenario: run(8000, 24), build: false,
    text: 'Send up to 100,000 users as a ramp, a spike, a wave or a curve you draw.',
    points: ['Autoscaling reacts while the run is going', 'Requests per second, p95 latency and drops, live', 'Save your own scenarios and replay them on every design'],
  },
  {
    title: 'Break it', note: 'Database killed at 7s', build: false,
    scenario: run(6000, 18, [{ type: 'kill', atSecond: 7, nodeId: 'db', durationSeconds: 6 }]),
    text: 'Fail something on purpose and watch everything that depends on it.',
    points: ['Terminate a service or a database', 'Add latency, flush a cache or cut a link', 'See how far the damage spreads, and how it recovers'],
  },
  {
    title: 'Find the cause', note: 'Overload', scenario: run(40_000, 16), build: false,
    text: 'The component that gives way turns red. Stacky, the AI coach, reads the run and explains why.',
    points: ['Health and load shown on every component', 'Stacky answers only when you ask', 'Change the design and run it again to compare'],
  },
];

/** The same four figures under every step, so they can be compared as you scroll. */
function Readouts({ snapshot }: { snapshot: Snapshot | null }) {
  const t = snapshot?.totals;
  const cells: [string, string, boolean?][] = [
    ['Requests/s', t ? Math.round(t.offeredRps).toLocaleString('en') : '—'],
    ['p95 latency', t ? `${Math.round(t.p95LatencyMs).toLocaleString('en')} ms` : '—'],
    ['Dropped', t ? `${t.droppedPercent.toFixed(1)}%` : '—', !!t && t.droppedPercent >= 1],
    ['Instances', t ? String(t.pods) : '—'],
  ];
  return (
    <dl className="lp-readouts">
      {cells.map(([name, value, bad]) => (
        <div key={name}><dt>{name}</dt><dd className={bad ? 'text-bad' : ''}>{value}</dd></div>
      ))}
    </dl>
  );
}

function Stage({ i }: { i: number }) {
  const step = STEPS[i]!;
  const [snapshot, setSnapshot] = useState<{ step: number; value: Snapshot } | null>(null);
  return (
    <div className="lp-window">
      <div className="lp-window-bar"><span>{`0${i + 1} · ${step.title}`}</span><span className="lp-live"><i />{step.note}</span></div>
      <div key={i} className="enter demo-stage min-w-0 px-3 py-8">
        <MiniSim quiet={step.build} build={step.build} graph={GRAPH} scenario={step.scenario} width={560} height={306}
          onSnapshot={(value) => setSnapshot({ step: i, value })} label={`${step.title}: ${step.text}`} />
      </div>
      <Readouts snapshot={snapshot?.step === i ? snapshot.value : null} />
    </div>
  );
}

function useWide() {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const change = () => setWide(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return wide;
}

export function HowItWorks() {
  const wide = useWide();
  const [active, setActive] = useState(0);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  // The rail fills as the list passes the middle of the screen.
  const list = useScrollProgress<HTMLOListElement>((box) => (innerHeight / 2 - box.top) / box.height);
  useEffect(() => {
    // Whichever step crosses the middle line is the one being read.
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: '-50% 0px -50% 0px' });
    rows.current.forEach((row) => row && observer.observe(row));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <ol ref={list} className="lp-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} data-i={i} ref={(el) => { rows.current[i] = el; }} className="lp-step" data-active={!wide || active === i || undefined}>
            <span className="mono text-[12px] text-slate-500">0{i + 1}</span>
            <h3 className="mt-2 text-[28px] font-medium leading-9 tracking-[-0.02em] text-bone-50">{s.title}</h3>
            <p className="mt-3 max-w-[42ch] text-[17px] leading-7">{s.text}</p>
            <ul className="lp-points">{s.points.map((point) => <li key={point}>{point}</li>)}</ul>
            {!wide && <div className="mt-6"><Stage i={i} /></div>}
          </li>
        ))}
      </ol>
      {wide && (
        <div className="relative">
          <div className="lp-pin"><Stage i={active} /></div>
        </div>
      )}
    </div>
  );
}
