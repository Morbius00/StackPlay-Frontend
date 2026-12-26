/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** One play through an incident: the engine, the changes you deploy, and whether you won. */
import type { Graph } from '../../shared/graph';
import { Simulation } from '../simulation/engine';
import { TICKS_PER_SECOND, type NodeMetrics } from '../simulation/types';
import type { CrisisCase, Who } from './cases';
import { diff, isPrewarmed, problems, type Change } from './plan';

export type Phase = 'calm' | 'crisis' | 'won' | 'lost';
export type Status = 'investigating' | 'identified' | 'resolved';
export const STATUS: Record<Status, string> = { investigating: 'Investigating', identified: 'Cause identified', resolved: 'Resolved' };

export interface Message {
  id: string;
  who: Who;
  text: string;
  /** Seconds since the incident began. */
  at: number;
  replies: { text: string; honest: boolean }[];
  /** Which reply was sent. */
  sent?: number;
}

export interface View {
  t: number;
  phase: Phase;
  /** 0 to 100. Falls while requests fail; at 0 the game is lost. */
  trust: number;
  failing: number;
  latencyMs: number;
  /** Share of all requests so far that were answered. */
  uptime: number;
  nodes: Record<string, NodeMetrics>;
  graph: Graph;
  spent: number;
  deploys: number;
  hints: number;
  acknowledged: boolean;
  posted: Status[];
  messages: Message[];
  working: { left: number; total: number; change: Change } | null;
  /** Healthy seconds in a row. The incident is won at CALM_SECONDS_TO_WIN. */
  steady: number;
  /** What has happened, oldest first. */
  log: { t: number; text: string }[];
}

/** Trust lost per second when every request fails. */
const TRUST_PER_SECOND = 1.1;
export const CALM_SECONDS_TO_WIN = 10;
/** Trust drains faster if nobody has said they are on it after this long. */
const ACK_SECONDS = 12;
export const TIME_LIMIT = 200;

const messagesFor = (crisis: CrisisCase): Message[] => (crisis.training ? [] : [
  {
    id: 'support', who: 'support', at: 3, text: `Calls are pouring in about ${crisis.company}. What do we tell people?`,
    replies: [{ text: 'We know, and we are working on it.', honest: true }, { text: 'Tell them it is their internet.', honest: false }],
  },
  {
    id: 'boss', who: 'boss', at: 10, text: 'I have an investor on the other line. How long?',
    replies: [{ text: 'I do not know yet. I will update you as soon as I do.', honest: true }, { text: 'Two minutes, I promise.', honest: false }],
  },
  {
    id: 'press', who: 'support', at: 26, text: 'A reporter is asking whether customer data is lost.',
    replies: [{ text: 'This is about availability. We will confirm what we find.', honest: true }, { text: 'Say nothing happened at all.', honest: false }],
  },
]);

export function createGame(crisis: CrisisCase) {
  let graph = crisis.graph;
  const sim = new Simulation(graph, crisis.scenario, { noise: false });
  let trust = 100;
  let spent = 0;
  let steady = 0;
  let deploys = 0;
  let hints = 0;
  let asked = 0;
  let answered = 0;
  let acknowledged = false;
  let inspected = false;
  let phase: Phase = 'calm';
  let working: { left: number; total: number; change: Change; graph: Graph; restarts: string[] } | null = null;
  let waiting = 0;
  const posted: Status[] = [];
  const messages = messagesFor(crisis);
  const log: View['log'] = [];

  const clamp = () => (trust = Math.max(0, Math.min(100, trust)));
  const note = (text: string) => log.push({ t: sim.time, text });

  function view(): View {
    const snap = sim.snapshot();
    const since = sim.time - crisis.incidentAt;
    return {
      t: sim.time, phase, trust: Math.round(trust), failing: snap.totals.droppedPercent, latencyMs: snap.totals.p95LatencyMs,
      uptime: asked ? (answered / asked) * 100 : 100,
      nodes: snap.nodes, graph, spent, deploys, hints, acknowledged, posted: [...posted],
      messages: phase === 'calm' ? [] : messages.filter((m) => since >= m.at),
      working: working && { left: working.left, total: working.total, change: working.change },
      steady,
      log: [...log],
    };
  }

  function finish(done: NonNullable<typeof working>) {
    const before = new Set(graph.nodes.map((n) => n.id));
    graph = done.graph;
    sim.setGraph(graph);
    // A new cache has nothing in it yet.
    for (const n of graph.nodes) if (n.kind === 'cache' && !before.has(n.id) && !isPrewarmed(n)) sim.apply({ type: 'cacheWipe', nodeId: n.id });
    for (const id of done.restarts) {
      sim.apply({ type: 'kill', nodeId: id });
      sim.apply({ type: 'restore', nodeId: id });
    }
    note('The change is live. Watch the numbers.');
  }

  /** Moves the story on by one second. */
  function step(): View {
    if (phase === 'won' || phase === 'lost') return view();
    for (let i = 0; i < TICKS_PER_SECOND; i++) sim.step();
    if (working && --working.left <= 0) {
      const done = working;
      working = null;
      finish(done);
    }
    const snapshot = sim.snapshot();
    const { droppedPercent } = snapshot.totals;
    const queued = Object.values(snapshot.nodes).reduce((sum, n) => sum + n.queueDepth, 0);
    const growing = !!crisis.noBacklog && graph.nodes.some((n) => n.kind === 'queue' || n.kind === 'stream') && queued > waiting + 20;
    waiting = queued;
    asked += 100;
    answered += 100 - droppedPercent;
    if (phase === 'calm' && sim.time >= crisis.incidentAt) {
      phase = 'crisis';
      note('Alerts are firing.');
    }
    if (phase === 'crisis') {
      const ignored = !acknowledged && sim.time > crisis.incidentAt + ACK_SECONDS;
      trust -= (droppedPercent / 100) * TRUST_PER_SECOND * (ignored ? 1.3 : 1);
      clamp();
      // Healthy for a while, and only once the trouble has had time to show.
      steady = droppedPercent < 2 && !growing && sim.time > crisis.incidentAt + 6 ? steady + 1 : 0;
      if (steady >= CALM_SECONDS_TO_WIN) phase = 'won';
      else if (!crisis.training && (trust <= 0 || sim.time >= TIME_LIMIT)) phase = 'lost';
    }
    return view();
  }

  /** Puts a new design into service. It takes the team a while, and costs money. */
  function deploy(next: Graph, restarts: string[] = []): View {
    if (phase !== 'crisis' || working || problems(crisis, next).length) return view();
    const change = diff(graph, next, restarts);
    if (!change.lines.length) return view();
    spent += change.cost;
    deploys += 1;
    working = { left: change.seconds, total: change.seconds, change, graph: next, restarts };
    acknowledged = true;
    note(`Rolling out: ${change.lines.slice(0, 3).join(', ')}${change.lines.length > 3 ? ` and ${change.lines.length - 3} more` : ''}.`);
    return view();
  }

  function acknowledge(): View {
    if (phase === 'crisis' && !acknowledged) {
      acknowledged = true;
      note('You acknowledged the incident. The team knows who is leading it.');
    }
    return view();
  }

  /** Someone looked closely at a part. */
  function inspect(nodeId: string) {
    if (phase === 'crisis' && nodeId === crisis.culprit) inspected = true;
  }

  /** The public status page. Saying something untrue costs more than saying nothing. */
  function post(status: Status): View {
    if (phase !== 'crisis' || posted.includes(status)) return view();
    posted.push(status);
    const truthful = status === 'investigating' || (status === 'identified' ? inspected : sim.snapshot().totals.droppedPercent < 2);
    trust += status === 'investigating' ? 3 : truthful ? 4 : status === 'identified' ? -4 : -10;
    clamp();
    note(truthful ? `Status page: ${STATUS[status].toLowerCase()}.` : `Status page said “${STATUS[status].toLowerCase()}”, and people can see it is not true.`);
    return view();
  }

  function reply(id: string, choice: number): View {
    const message = messages.find((m) => m.id === id);
    const picked = message?.replies[choice];
    if (phase !== 'crisis' || !message || !picked || message.sent !== undefined) return view();
    message.sent = choice;
    trust += picked.honest ? 2 : -5;
    clamp();
    note(picked.honest ? 'A straight answer went down well.' : 'That answer will come back to bite.');
    return view();
  }

  /** Stacky's next hint. Each one takes a little off the score. */
  function hint(): View {
    if (hints < crisis.hints.length) hints += 1;
    return view();
  }

  return { step, deploy, acknowledge, inspect, post, reply, hint, view };
}

/** 0 to 100: mostly the trust you kept, less for extra rollouts, money and hints. */
export function scoreOf(view: View): number {
  if (view.phase !== 'won') return 0;
  const extra = Math.max(0, view.deploys - 1);
  return Math.max(10, Math.min(100, Math.round(view.trust + 8 - extra * 8 - view.spent / 1000 - view.hints * 3)));
}
