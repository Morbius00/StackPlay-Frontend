/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Why a game is going badly or was lost, and what would have saved it, in plain words. */
import type { CrisisCase } from './cases';
import { TIME_LIMIT, type View } from './game';
import { diff } from './plan';
import { SOLUTIONS } from './solutions';

/** The parts that are still hurting, worst first. */
export function troubles(view: View): string[] {
  const found: { weight: number; text: string }[] = [];
  for (const n of view.graph.nodes) {
    const m = view.nodes[n.id];
    if (!m || n.kind === 'users') continue;
    const share = m.arrivalRate ? Math.min(100, Math.round((m.droppedRate / m.arrivalRate) * 100)) : 0;
    if (m.health === 'down') found.push({ weight: Infinity, text: `${n.label} is down.` });
    else if (share >= 2) {
      const reason = n.kind === 'rateLimiter' ? 'they are over its limit'
        : n.kind === 'queue' || n.kind === 'stream' ? 'it is full'
        : m.utilisation >= 0.95 ? 'it has no room left'
        : 'it cannot keep up';
      found.push({ weight: m.droppedRate, text: `${n.label} is turning away ${share}% of its requests because ${reason}.` });
    } else if ((n.kind === 'queue' || n.kind === 'stream') && m.queueDepth > 500) {
      found.push({ weight: 0, text: `${n.label} is holding ${Math.round(m.queueDepth).toLocaleString('en-US')} waiting requests. It is being filled faster than it is emptied.` });
    } else if (m.health === 'overloaded') found.push({ weight: 0, text: `${n.label} is overloaded.` });
  }
  return found.sort((a, b) => b.weight - a.weight).slice(0, 3).map((f) => f.text);
}

export interface Report {
  /** Why the game ended. */
  ended: string;
  /** What the player actually changed. */
  did: string;
  troubles: string[];
  cause: string;
  steps: { text: string; why: string; done: boolean }[];
}

const built = (view: View) => ({
  graph: view.graph,
  copies: (id: string) => Math.max(view.graph.nodes.find((n) => n.id === id)?.config.instances ?? 0, view.nodes[id]?.instancesRunning ?? 0),
});

/** What is wrong in this incident and which of it the live design has dealt with. A win deals with all of it. */
export function progressOf(crisis: CrisisCase, view: View): { name: string; fixed: boolean }[] {
  const now = built(view);
  return (SOLUTIONS[crisis.id] ?? []).map((s) => ({ name: s.problem, fixed: view.phase === 'won' || s.done(now) }));
}

export function explain(crisis: CrisisCase, view: View): Report {
  const now = built(view);
  const steps = (SOLUTIONS[crisis.id] ?? []).map((s) => ({ text: s.text, why: s.why, done: s.done(now) }));
  const lines = diff(crisis.graph, view.graph).lines;
  const untrue = view.messages.some((m) => m.sent !== undefined && !m.replies[m.sent]!.honest) || view.log.some((l) => l.text.includes('not true'));

  let ended = view.trust <= 0
    ? 'User trust reached zero: too many requests failed for too long.'
    : `Time ran out after ${TIME_LIMIT} seconds and requests were still not healthy.`;
  if (crisis.noBacklog && view.failing < 2) ended += ' Few requests were failing outright, but the queue kept growing, and here an order left waiting counts as lost.';
  else if (steps.length && steps.every((s) => s.done)) ended += ' Your design had the right pieces, but they went live too late. Roll out sooner next time.';
  if (untrue) ended += ' Telling people things that were not true also cost you trust.';

  const times = view.deploys === 1 ? 'once' : `${view.deploys} times`;
  const did = view.working ? 'Your last change was still rolling out when the game ended.'
    : !view.deploys ? 'You never rolled out a change, so the system stayed exactly as it broke.'
    : lines.length ? `You rolled out ${times}: ${lines.join(', ')}.`
    : `You rolled out ${times}, but the design ended up as it started. A restart alone does not fix the problem.`;

  return { ended, did, troubles: troubles(view), cause: crisis.cause, steps };
}
