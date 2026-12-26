/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** What a change to the design costs, how long it takes, and whether it makes sense. */
import type { Graph, GraphNode, NodeKind } from '../../shared/graph';
import type { CrisisCase } from './cases';

const WAITING: NodeKind[] = ['queue', 'stream'];
const DATA: NodeKind[] = ['sqlDb', 'nosqlDb'];
/** Databases copy slowly and cost more than servers. */
const PRICE: Partial<Record<NodeKind, { add: number; copy: number }>> = {
  sqlDb: { add: 3000, copy: 2000 }, nosqlDb: { add: 3000, copy: 1500 }, cache: { add: 1500, copy: 800 },
  queue: { add: 1500, copy: 500 }, stream: { add: 2000, copy: 500 },
};
const price = (kind: NodeKind) => PRICE[kind] ?? { add: 800, copy: 500 };
/** A queue, limiter or breaker is one managed thing: making more of it changes nothing. */
export const maxCopies = (kind: NodeKind) => (['queue', 'rateLimiter', 'circuitBreaker', 'cdn'].includes(kind) ? 1 : kind === 'sqlDb' ? 5 : kind === 'nosqlDb' || kind === 'cache' ? 8 : 20);

/** Below this, a cache counts as being filled on purpose. */
export const PREWARM_SECONDS = 3;
export const isPrewarmed = (n: GraphNode) => n.kind === 'cache' && (n.config.kindConfig?.warmupSeconds ?? 20) <= PREWARM_SECONDS;

export interface Change {
  cost: number;
  seconds: number;
  /** One line per thing that is different, in plain words. */
  lines: string[];
}

export function diff(before: Graph, after: Graph, restarts: string[] = []): Change {
  const old = new Map(before.nodes.map((n) => [n.id, n]));
  const now = new Map(after.nodes.map((n) => [n.id, n]));
  const lines: string[] = [];
  let cost = 0;
  let seconds = 0;
  const bill = (line: string, money: number, time: number) => {
    lines.push(line);
    cost += money;
    seconds += time;
  };

  for (const n of after.nodes) {
    const was = old.get(n.id);
    const { add, copy } = price(n.kind);
    const slow = DATA.includes(n.kind) ? 6 : 1;
    if (!was) {
      bill(`Add ${n.label}`, add + Math.max(0, n.config.instances - 1) * copy, 6);
      if (isPrewarmed(n)) bill(`Fill ${n.label} before it takes traffic`, 500, 2);
      continue;
    }
    const more = n.config.instances - was.config.instances;
    if (more) bill(`${n.label}: ${was.config.instances} to ${n.config.instances} copies`, Math.max(0, more) * copy, Math.max(1, more * slow));
    if (n.config.autoscaling.enabled !== was.config.autoscaling.enabled) {
      bill(`${n.label}: autoscaling ${n.config.autoscaling.enabled ? 'on' : 'off'}`, n.config.autoscaling.enabled ? 1000 : 0, 3);
    }
    if (!!n.config.retries?.enabled !== !!was.config.retries?.enabled) bill(`${n.label}: retries ${n.config.retries?.enabled ? 'on' : 'off'}`, n.config.retries?.enabled ? 200 : 0, 2);
    if (isPrewarmed(n) && !isPrewarmed(was)) bill(`Fill ${n.label} now`, 500, 4);
    const limit = n.config.kindConfig?.limitPerSecond;
    if (limit !== undefined && limit !== was.config.kindConfig?.limitPerSecond) bill(`${n.label}: allow ${limit.toLocaleString('en-US')} a second`, 200, 3);
  }
  for (const n of before.nodes) if (!now.has(n.id)) bill(`Remove ${n.label}`, 0, 2);

  const link = (e: { source: string; target: string }) => `${e.source}>${e.target}`;
  const had = new Set(before.edges.map(link));
  const has = new Set(after.edges.map(link));
  const name = (id: string) => now.get(id)?.label ?? old.get(id)?.label ?? id;
  for (const e of after.edges) if (!had.has(link(e))) bill(`Connect ${name(e.source)} to ${name(e.target)}`, 0, 1);
  for (const e of before.edges) if (!has.has(link(e)) && now.has(e.source) && now.has(e.target)) bill(`Disconnect ${name(e.source)} from ${name(e.target)}`, 0, 1);
  for (const id of restarts) if (now.has(id)) bill(`Restart ${name(id)}`, 200, 3);

  return { cost, seconds: lines.length ? Math.min(30, Math.max(4, seconds)) : 0, lines };
}

/** Every part reachable from `start`, itself included, following links forwards or backwards. */
function reach(graph: Graph, start: string, backwards = false): Set<string> {
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of graph.edges) if ((backwards ? e.target : e.source) === id) stack.push(backwards ? e.source : e.target);
  }
  return seen;
}

/**
 * Why this design would not be accepted, in words a person can act on. These are
 * the things the traffic model cannot judge; whether it holds is left to the model.
 */
export function problems(crisis: CrisisCase, graph: Graph): string[] {
  const found: string[] = [];
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const name = (id: string) => byId.get(id)?.label ?? crisis.graph.nodes.find((n) => n.id === id)?.label ?? id;

  for (const id of ['users', ...crisis.core]) if (!byId.has(id)) found.push(`${name(id)} cannot be removed. The business runs on it.`);
  if (found.length) return found;

  for (const need of crisis.needs) {
    const ahead = reach(graph, need.from);
    if (!ahead.has(need.to)) {
      found.push(`${name(need.from)} can no longer reach ${name(need.to)}.`);
      continue;
    }
    if (!need.answer) continue;
    const behind = reach(graph, need.to, true);
    const waiting = graph.nodes.find((n) => WAITING.includes(n.kind) && ahead.has(n.id) && behind.has(n.id));
    if (waiting) found.push(`Someone is waiting for an answer from ${name(need.to)}. ${waiting.label} can only say “later”.`);
  }

  // Where requests may end up: the stores and outside services the design started with.
  const ends = crisis.graph.nodes.filter((n) => !crisis.graph.edges.some((e) => e.source === n.id)).map((n) => n.id);
  const leadsSomewhere = new Set(ends.flatMap((id) => [...reach(graph, id, true)]));
  for (const id of reach(graph, 'users')) {
    if (!leadsSomewhere.has(id)) found.push(`Requests sent to ${name(id)} go nowhere. Connect it onwards, or remove it.`);
  }
  return found;
}
