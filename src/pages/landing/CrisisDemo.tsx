/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * Crisis mode playing itself on the front page: the real office and the real game,
 * with the fix rolled out for the visitor. It only runs while it can be seen.
 */
import { useEffect, useRef, useState } from 'react';
import { newNode } from '../../features/canvas/catalog';
import { CASES } from '../../features/crisis/cases';
import { createGame, type View } from '../../features/crisis/game';
import { Office } from '../../features/crisis/Office';
import type { Who } from '../../features/crisis/office/cast';
import { progressOf } from '../../features/crisis/report';
import type { Graph } from '../../shared/graph';
import { useReducedMotion } from '../../lib/ui';

const CASE = CASES.find((c) => c.id === 'zomato-new-year')!;

/** The two fixes this incident needs. */
const addQueue = (g: Graph): Graph => ({
  ...g,
  nodes: [...g.nodes, { ...newNode('queue', 0, 0, []), id: 'q', label: 'Queue' }],
  edges: [...g.edges.filter((e) => !(e.source === 'order' && e.target === 'notify')), { id: 'order-q', source: 'order', target: 'q' }, { id: 'q-notify', source: 'q', target: 'notify' }],
});
const moreServers = (g: Graph): Graph => ({
  ...g,
  nodes: g.nodes.map((n) => (n.id === 'order' ? { ...n, config: { ...n.config, instances: 10, minInstances: 10, maxInstances: Math.max(10, n.config.maxInstances) } } : n)),
});

const STAGES: [string, string][] = [
  ['The alarm goes off', 'A real company, a bad night, and users who cannot order.'],
  ['Find what broke', 'Walk the office, look at the servers and read the clues.'],
  ['Fix it by hand', 'Redesign the system on a canvas and roll your change out.'],
  ['Win back your users', 'Hold it steady. Keep their trust and earn your rank.'],
];

interface Frame {
  view: View;
  history: number[];
  stage: number;
  label: string;
  say: string;
  speech: { who: Who; text: string } | null;
}

function start() {
  const game = createGame(CASE);
  let view = game.view();
  while (view.t < CASE.incidentAt - 3) view = game.step();
  return { game, view, history: [] as number[], waited: 0, held: 0 };
}

function describe(view: View, history: number[]): Frame {
  const at = (stage: number, label: string, say: string, speech: Frame['speech'] = null): Frame => ({ view, history, stage, label, say, speech });
  if (view.phase === 'calm') return at(0, 'All calm', 'New Year’s Eve, minutes to midnight. Orders are flowing.', { who: 'engineer', text: 'Big night. All quiet so far.' });
  if (view.phase === 'won') return at(3, 'Incident resolved', `Orders are flowing again, with ${view.trust}% of user trust left.`, { who: 'support', text: 'The phones have gone quiet.' });
  if (view.working) {
    return view.deploys === 1
      ? at(2, 'Rolling out fix 1 of 2', 'A queue goes in front of the message provider, so orders stop waiting for it.')
      : at(2, 'Rolling out fix 2 of 2', 'More copies of the Order Service, to carry the midnight rush.');
  }
  if (view.deploys === 0) {
    return view.t - CASE.incidentAt < 4
      ? at(0, 'The alarm goes off', 'Order buttons spin and fail. Support phones are ringing.', { who: 'boss', text: 'Why can nobody order?' })
      : at(1, 'Finding the fault', 'Every order waits on a slow message provider, and the order servers are full.', { who: 'engineer', text: 'I see two problems, not one.' });
  }
  if (view.deploys === 1) return at(1, 'Look again', 'Better, but not fixed. The order servers are still full.');
  return at(3, 'Holding steady', 'Requests are getting through. It has to stay that way.');
}

/** Moves the run on by a second, rolling the fixes out when their moment comes. */
function advance(run: ReturnType<typeof start>) {
  if (run.view.phase === 'won') {
    run.held += 1;
    if (run.held > 8) Object.assign(run, start());
    return;
  }
  let view = run.game.step();
  if (view.phase === 'crisis' && !view.working) {
    if (view.deploys === 0 && view.t - CASE.incidentAt >= 8) view = run.game.deploy(addQueue(view.graph));
    else if (view.deploys === 1 && ++run.waited >= 4) view = run.game.deploy(moreServers(view.graph));
  }
  run.view = view;
  run.history = [...run.history.slice(-39), view.failing];
}

/** With movement turned down there is one still picture: the moment it breaks. */
function still() {
  const run = start();
  while (run.view.t < CASE.incidentAt + 6) advance(run);
  return describe(run.view, run.history);
}

function useInView(ref: React.RefObject<Element | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return setSeen(true);
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.15 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, [ref]);
  return seen;
}

/** One part of the system, coloured by how it is doing. */
function Part({ view, id }: { view: View; id: string }) {
  const node = view.graph.nodes.find((n) => n.id === id)!;
  return (
    <span className="cd-part" data-health={view.nodes[id]?.health ?? 'idle'}>
      {node.label}{node.config.instances > 1 && id === 'order' && <b>× {node.config.instances}</b>}
    </span>
  );
}

export default function CrisisDemo() {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box);
  const [playing, setPlaying] = useState(true);
  const run = useRef<ReturnType<typeof start> | null>(null);
  const [frame, setFrame] = useState<Frame>(() => (reduced ? still() : describe(start().view, [])));
  const running = seen && playing && !reduced;

  useEffect(() => {
    if (!running) return;
    run.current ??= start();
    const timer = setInterval(() => {
      const now = run.current!;
      advance(now);
      setFrame(describe(now.view, now.history));
    }, 700);
    return () => clearInterval(timer);
  }, [running]);

  const { view, stage } = frame;
  const problems = progressOf(CASE, view);
  const racks = view.graph.nodes.filter((n) => n.kind !== 'users').map((n) => ({ id: n.id, label: n.label, health: view.nodes[n.id]?.health ?? 'idle', selected: false }));

  return (
    <div ref={box} className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <figure className="lp-window self-center">
        {/* The words and numbers sit on the office itself, so the window stays short. */}
        <div className="cd-stage" data-paused={!running || undefined}>
          <Office preview="whole" company={CASE.company} colour={CASE.colour} mood={view.phase} failing={view.failing} latencyMs={view.latencyMs} history={frame.history} racks={racks} speech={frame.speech} working={!!view.working} onRack={() => {}} />
          <dl className="cd-stats">
            <div><dt>Failing</dt><dd className={view.failing >= 2 ? 'text-bad' : ''}>{Math.round(view.failing)}%</dd></div>
            <div><dt>Trust</dt><dd>{view.trust}%</dd></div>
            <div><dt>Fixed</dt><dd>{problems.filter((p) => p.fixed).length} of {problems.length}</dd></div>
          </dl>
          {!reduced && <button className="cd-pause" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>}
          <figcaption className="cd-say">
            <span className={`label mono ${view.phase === 'crisis' ? '!text-bad' : view.phase === 'won' ? '!text-ok' : ''}`}>{frame.label}</span>
            <span className="text-[13px] leading-5 text-bone-100">{frame.say}</span>
          </figcaption>
        </div>
        <div className="cd-chain" role="img" aria-label="The system: users, API gateway, order service, then the notification service, directly or through a queue.">
          <span className="cd-part">Users</span><i />
          <Part view={view} id="door" /><i />
          <Part view={view} id="order" /><i />
          {view.graph.nodes.some((n) => n.id === 'q') && <><Part view={view} id="q" /><i /></>}
          <Part view={view} id="notify" />
        </div>
      </figure>

      <ol className="sd-steps cd-steps self-center">
        {STAGES.map(([title, text], i) => (
          <li key={title} data-on={stage === i || reduced || undefined}>
            <i>{i + 1}</i>
            <h3 className="text-[17px] text-bone-50">{title}</h3>
            <p className="small mt-1">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
