/** Rule-based hints. They run in the browser and need no backend or AI. */
import type { Graph, NodeKind } from '../../shared/graph';
import type { RunSummary } from '../../shared/run';
import type { NodeStats } from './types';

export interface Hint {
  id: string;
  severity: 'high' | 'medium' | 'low';
  nodeId?: string;
  message: string;
  suggestion?: string;
}

const DATABASES: NodeKind[] = ['sqlDb', 'nosqlDb', 'search'];
const COMPUTE: NodeKind[] = ['webServer', 'appService', 'worker', 'serverless'];
const ASYNC: NodeKind[] = ['queue', 'stream'];
const rank = { high: 0, medium: 1, low: 2 };

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const percent = (v: number) => `${Math.round(v * 100)}%`;

export interface RunFacts {
  summary: RunSummary;
  stats: NodeStats[];
}

/** A node that can reach itself again, or nothing. */
function loopedNode(graph: Graph): string | undefined {
  const next = new Map<string, string[]>();
  for (const e of graph.edges) next.set(e.source, [...(next.get(e.source) ?? []), e.target]);
  const state = new Map<string, 'open' | 'done'>();
  const visit = (id: string): string | undefined => {
    if (state.get(id) === 'open') return id;
    if (state.get(id) === 'done') return;
    state.set(id, 'open');
    for (const to of next.get(id) ?? []) {
      const found = visit(to);
      if (found) return found;
    }
    state.set(id, 'done');
  };
  for (const n of graph.nodes) {
    const found = visit(n.id);
    if (found) return found;
  }
}

export function findHints(graph: Graph, run?: RunFacts): Hint[] {
  const hints: Hint[] = [];
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = new Map(graph.nodes.map((n) => [n.id, [] as string[]]));
  const into = new Map(graph.nodes.map((n) => [n.id, [] as string[]]));
  for (const e of graph.edges) {
    out.get(e.source)?.push(e.target);
    into.get(e.target)?.push(e.source);
  }
  const name = (id: string) => byId.get(id)?.label || id;
  const add = (hint: Hint) => hints.push(hint);
  if (!graph.nodes.length) return hints;

  const sources = graph.nodes.filter((n) => n.kind === 'users');
  if (!sources.length) {
    add({ id: 'no-users', severity: 'high', message: 'Add a Users node to start a run.' });
    return hints;
  }
  const reached = new Set<string>();
  const stack = sources.map((n) => n.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (reached.has(id)) continue;
    reached.add(id);
    stack.push(...(out.get(id) ?? []));
  }

  const looped = loopedNode(graph);
  if (looped) add({ id: 'loop', severity: 'low', nodeId: looped, message: `${name(looped)} is part of a loop, so some requests go round more than once.`, suggestion: 'Check the link back is intended.' });

  for (const n of graph.nodes) {
    if (!reached.has(n.id)) {
      add({ id: 'orphan', severity: 'low', nodeId: n.id, message: `Nothing sends traffic to ${name(n.id)}.` });
      continue;
    }
    const parents = into.get(n.id)!.map((id) => byId.get(id)!);
    const stats = run?.stats.find((s) => s.nodeId === n.id);
    const max = n.config.autoscaling.enabled ? n.config.maxInstances : n.config.instances;

    if (n.kind === 'sqlDb' && n.config.instances === 1) {
      add({ id: 'single-point', severity: 'medium', nodeId: n.id, message: `${name(n.id)} is a single point of failure: one instance carries every write.`, suggestion: 'Think about replicas, or what happens to writes if it stops.' });
    } else if (run?.summary.singlePointsOfFailure.includes(n.id) && !['rateLimiter', 'circuitBreaker'].includes(n.kind)) {
      add({ id: 'single-point', severity: 'low', nodeId: n.id, message: `${name(n.id)} ran on one instance. If it stops, everything behind it stops.` });
    }
    if (DATABASES.includes(n.kind) && n.kind !== 'search' && parents.length && !parents.some((p) => p.kind === 'cache') && !parents.every((p) => ASYNC.includes(p.kind) || p.kind === 'worker')) {
      const hasCacheSibling = parents.some((p) => out.get(p.id)!.some((id) => byId.get(id)?.kind === 'cache'));
      if (!hasCacheSibling) add({ id: 'no-cache', severity: 'medium', nodeId: n.id, message: `Reads reach ${name(n.id)} directly.`, suggestion: 'A cache in front could absorb most reads. It will not help writes.' });
    }
    if (['paymentGateway', 'mapsService'].includes(n.kind) && !parents.some((p) => p.kind === 'rateLimiter' || p.kind === 'circuitBreaker' || ASYNC.includes(p.kind))) {
      add({ id: 'no-limiter', severity: 'low', nodeId: n.id, message: `${name(n.id)} sees raw traffic.`, suggestion: 'A rate limiter or circuit breaker in front would protect you when it struggles.' });
    }
    if (!stats || !run) continue;

    if (DATABASES.includes(n.kind) && stats.peakUtilisation > 0.9) {
      add({ id: 'db-saturated', severity: 'high', nodeId: n.id, message: `${name(n.id)} reached ${percent(stats.peakUtilisation)}${stats.firstOverloadedAt !== undefined ? ` at ${clock(stats.firstOverloadedAt)}` : ''}.`, suggestion: 'Reduce what reaches it: cache reads, queue writes, or add instances.' });
    }
    if (COMPUTE.includes(n.kind) && stats.peakUtilisation > 0.75 && n.kind !== 'worker') {
      if (max <= 1 || (!n.config.autoscaling.enabled && stats.firstOverloadedAt !== undefined)) {
        add({ id: 'autoscale-off', severity: 'high', nodeId: n.id, message: `Autoscaling is off on ${name(n.id)}, so capacity could not follow the traffic.`, suggestion: 'Turn autoscaling on, or start with more instances.' });
      } else if (stats.startInstances <= 2) {
        add({ id: 'too-few-instances', severity: 'high', nodeId: n.id, message: `${name(n.id)} started on ${stats.startInstances} instances and reached ${percent(stats.peakUtilisation)}.`, suggestion: 'More instances from the start would spread the load.' });
      }
    } else if (!COMPUTE.includes(n.kind) && !DATABASES.includes(n.kind) && stats.peakUtilisation >= 1) {
      add({ id: 'saturated', severity: 'high', nodeId: n.id, message: `${name(n.id)} reached ${percent(stats.peakUtilisation)} of its limit.`, suggestion: 'Send it less, or move the work behind a queue.' });
    }
    if (stats.longestDownSeconds >= 3) {
      add({ id: 'was-down', severity: 'high', nodeId: n.id, message: `${name(n.id)} was down for ${Math.round(stats.longestDownSeconds)} seconds.`, suggestion: 'What could take over, or fail fast, while it is gone?' });
    }
    if (stats.scaleLagSeconds > 10 && stats.firstOverloadedAt !== undefined) {
      add({ id: 'slow-scaleup', severity: 'medium', nodeId: n.id, message: `New capacity for ${name(n.id)} took ${Math.round(stats.scaleLagSeconds)} seconds to arrive.`, suggestion: 'A higher minimum or a lower scale-up threshold acts sooner.' });
    }
    if (stats.peakAmplification > 1.5) {
      add({ id: 'retry-storm', severity: 'high', nodeId: n.id, message: `Retries pushed the load on ${name(n.id)} to ${stats.peakAmplification.toFixed(1)} times normal.`, suggestion: 'Turn on backoff, or lower the retry share.' });
    }
    if (ASYNC.includes(n.kind) && stats.queueGrowSeconds > 20) {
      add({ id: 'queue-growing', severity: 'medium', nodeId: n.id, message: `${name(n.id)} grew for ${Math.round(stats.queueGrowSeconds)} seconds. Consumers pull slower than work arrives.`, suggestion: 'Give the consumers more instances.' });
    }
    if (stats.verticalSteps > 0 && n.config.autoscaling.enabled) {
      add({ id: 'vertical-only', severity: 'low', nodeId: n.id, message: `Scaling ${name(n.id)} up meant a restart.`, suggestion: 'Adding instances avoids that pause.' });
    }
    const slowest = Math.max(0, ...out.get(n.id)!.map((id) => run.stats.find((s) => s.nodeId === id)?.peakLatencyMs ?? 0));
    if (n.kind !== 'users' && n.config.timeoutMs > 0 && slowest > n.config.timeoutMs) {
      add({ id: 'timeout-short', severity: 'medium', nodeId: n.id, message: `${name(n.id)} gives up after ${n.config.timeoutMs / 1000} s, but what it calls took up to ${(slowest / 1000).toFixed(1)} s.` });
    }
  }

  // Four or more services waiting on each other.
  const depth = new Map<string, number>();
  const chain = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const n = byId.get(id)!;
    const below = ASYNC.includes(n.kind) ? 0 : Math.max(0, ...out.get(id)!.map((c) => chain(c, seen)));
    seen.delete(id);
    const value = ASYNC.includes(n.kind) ? 0 : below + (COMPUTE.includes(n.kind) ? 1 : 0);
    depth.set(id, value);
    return value;
  };
  if (sources.some((s) => chain(s.id, new Set()) >= 4)) {
    add({ id: 'sync-chain', severity: 'low', message: 'Four or more services wait on each other, so their delays add up.', suggestion: 'Is there a step that could go through a queue?' });
  }

  const at = (h: Hint) => run?.stats.find((s) => s.nodeId === h.nodeId)?.firstOverloadedAt ?? Infinity;
  return hints.sort((a, b) => rank[a.severity] - rank[b.severity] || at(a) - at(b));
}
