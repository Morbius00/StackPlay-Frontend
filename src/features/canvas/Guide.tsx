/**
 * The log under the canvas: what happened during the run, and what is happening now.
 * The walk-through, when someone starts it, is its own card at the top.
 */
import { useEffect, useRef } from 'react';
import { useUi } from '../../lib/ui';
import { clock } from '../simulation/hints';
import { useSim } from '../simulation/store';
import type { EventType } from '../simulation/types';
import { EXPLAIN } from './explain';
import { useCanvas } from './store';
import { tourSteps } from './tour';

export function Guide() {
  const graph = useCanvas((s) => s.graph);
  const tour = useCanvas((s) => s.tour);
  const hidden = useUi((s) => s.hideGuide);
  if (!graph.nodes.length) return null;
  // A walk-through that is already open stays until it is finished or closed.
  if (tour !== null) return <div className="tour popover"><Tour step={tour} /></div>;
  if (!hidden) return <Log />;
  return (
    <button className="log-tab popover mono enter" onClick={() => useUi.getState().set({ hideGuide: false })}>
      <span aria-hidden="true">▴</span> Show log
    </button>
  );
}

const EVENT_TONE: Partial<Record<EventType, string>> = { fail: 'text-bad', breaker: 'text-warn', recover: 'text-ok' };

function Log() {
  const graph = useCanvas((s) => s.graph);
  const readOnly = useCanvas((s) => s.readOnly);
  const status = useSim((s) => s.status);
  const events = useSim((s) => s.events);
  const now = useSim((s) => Math.floor(s.snapshot?.t ?? 0));
  const nodes = useSim((s) => s.snapshot?.nodes);
  const live = status === 'running' || status === 'paused';
  const cut = useSim((s) => (live ? graph.edges.find((e) => s.snapshot?.edges[e.id]?.blocked && s.snapshot.edges[e.id]!.rate === 0) : undefined));
  const list = useRef<HTMLDivElement>(null);
  const nameOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const canTour = tourSteps(graph).length > 0;

  const find = (test: (m: NonNullable<typeof nodes>[string]) => boolean) =>
    live ? graph.nodes.find((n) => n.kind !== 'users' && nodes?.[n.id] && test(nodes[n.id]!)) : undefined;
  const down = find((m) => m.health === 'down' && m.restartingIn === undefined);
  const starting = find((m) => m.restartingIn !== undefined);
  const over = find((m) => m.health === 'overloaded');
  const slow = find((m) => m.slow !== undefined);
  const busy = find((m) => m.health === 'strained');
  // A load balancer stops sending to a dead target when it has another one to use.
  const routedAround = !!down && graph.edges.filter((e) => e.target === down.id).every((e) =>
    ['loadBalancer', 'apiGateway'].includes(graph.nodes.find((n) => n.id === e.source)?.kind ?? '') &&
    graph.edges.some((o) => o.source === e.source && o.target !== down.id && nodes?.[o.target]?.health !== 'down'));
  const tone = status === 'idle' || status === 'finished' || !canTour ? 'rest' : down || over || cut ? 'bad' : starting || slow || busy ? 'warn' : 'ok';
  // Changes with the situation, not with every tick of a countdown.
  const situation = `${tone}:${(down ?? cut ?? starting ?? over ?? slow ?? busy)?.id ?? status}`;
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [events.length, situation, status]);

  const text = !canTour ? 'Connect Users to a component, then press Run to send requests.'
    : status === 'idle' ? 'Press Run to send requests through this system. Hover over a component, then over its i for details.'
    : status === 'finished' ? 'Run finished. See the Coach tab, or press Run to try again.'
    : down && routedAround ? `${down.label} is down, so traffic is rerouted to healthy targets. Select it and press Restore.`
    : down ? `${down.label} is down, so dependent requests are failing. Select it and press Restore.`
    : cut ? `The link from ${nameOf(cut.source)} to ${nameOf(cut.target)} is severed. Press Restore all to recover.`
    : starting ? `${starting.label} is restarting. Ready in ${nodes![starting.id]!.restartingIn}s.`
    : over ? `${over.label} is saturated. Select it and ${readOnly ? 'scale up' : 'add instances'}.`
    : slow ? `${slow.label} has high latency, so responses are delayed.`
    : busy ? `${busy.label} is nearing capacity. More traffic could saturate it.`
    : 'All systems healthy. Requests flow along the arrows and responses return.';

  const line = (at: number | null, body: React.ReactNode, key: React.Key) => (
    <p key={key} className="flex gap-3">
      <span className="w-10 flex-none text-slate-500">{at === null ? '--:--' : clock(at)}</span>
      <span className="min-w-0 flex-1">{body}</span>
    </p>
  );

  return (
    <div className="logs mono enter">
      <button className="logs-hide" aria-label="Hide run log" title="Hide the log" onClick={() => useUi.getState().set({ hideGuide: true })}>Hide ▾</button>
      <div ref={list} className="logs-lines" role="log" aria-label="Run log" tabIndex={0}>
      {status !== 'idle' && line(0, <span className="text-slate-400">Run started</span>, 'start')}
      {events.slice(-100).map((e, i) => line(e.atSecond, <span className={EVENT_TONE[e.type] ?? 'text-slate-300'}>{e.text}</span>, `${e.atSecond}:${i}:${e.text}`))}
      {line(status === 'idle' ? null : now, (
        <span className="flex items-start gap-2 text-bone-100">
          <span className="state-dot mt-1.5" data-state={tone} aria-hidden="true" />
          <span key={situation} className="enter">
            {status === 'paused' && <span className="text-warn">Paused. Press play to see changes. </span>}
            {text}
          </span>
        </span>
      ), 'now')}
      </div>
    </div>
  );
}

function Tour({ step }: { step: number }) {
  const graph = useCanvas((s) => s.graph);
  const steps = tourSteps(graph);
  const edge = steps[Math.min(step, steps.length - 1)];
  const go = (next: number | null) => useCanvas.setState({ tour: next });

  useEffect(() => {
    if (!edge) return go(null);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && go(null);
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [edge]);

  if (!edge) return null;
  const from = graph.nodes.find((n) => n.id === edge.source)!;
  const to = graph.nodes.find((n) => n.id === edge.target)!;
  const last = step >= steps.length - 1;
  return (
    <>
      <div key={step} className="enter min-w-0 flex-1" role="status">
        <p className="text-[14px] leading-[22px] text-bone-100">{step + 1} of {steps.length}. {from.label} sends a request to {to.label}.</p>
        <p className="small">{EXPLAIN[to.kind].what} {EXPLAIN[to.kind].why}</p>
      </div>
      <div className="flex flex-none gap-2">
        <button className="btn btn-ghost !h-8" onClick={() => go(null)}>Close</button>
        <button className="btn btn-secondary !h-8" disabled={step === 0} onClick={() => go(step - 1)}>Back</button>
        <button className="btn btn-primary !h-8" onClick={() => go(last ? null : step + 1)}>{last ? 'Done' : 'Next'}</button>
      </div>
    </>
  );
}
