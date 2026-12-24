/**
 * What each kind of component lets you change, in its own words. Every control
 * here changes something the simulation engine reads.
 */
import type { GraphNode, NodeConfig, NodeKind } from '../../shared/graph';

export interface Field {
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Shown as a percentage, stored as 0 to 1. */
  percent?: boolean;
  /** What zero means, when it is not an amount. */
  zero?: string;
  get: (c: NodeConfig) => number;
  set: (c: NodeConfig, v: number) => Partial<NodeConfig>;
}

export interface Settings {
  fields: Field[];
  /** The label of the autoscaling switch; absent when this cannot scale. */
  scaling?: string;
  /** Says what is not yours to change. */
  note?: string;
}

type Plain = 'capacityPerInstance' | 'baseLatencyMs' | 'queueLimit' | 'timeoutMs';
const plain = (key: Plain) => (label: string, min: number, max: number, step: number, unit?: string): Field => ({
  label, min, max, step, unit, get: (c) => c[key], set: (_c, v) => ({ [key]: v }),
});
const capacity = plain('capacityPerInstance');
const latency = plain('baseLatencyMs');
const queue = plain('queueLimit');
const timeout = plain('timeoutMs');

const knob = (key: string, fallback: number, label: string, min: number, max: number, step: number, extra: Partial<Field> = {}): Field => ({
  label, min, max, step, get: (c) => c.kindConfig?.[key] ?? fallback, set: (c, v) => ({ kindConfig: { ...c.kindConfig, [key]: v } }), ...extra,
});
const share = (key: string, fallback: number, label: string) => knob(key, fallback, label, 0, 1, 0.01, { percent: true });

/** `extra` is what sits on top of the instance count, such as the primary database. */
const count = (label: string, extra = 0, most = 20): Field => ({
  label, min: extra ? 0 : 1, max: most, step: 1,
  get: (c) => c.instances - extra,
  set: (c, v) => ({ instances: v + extra, maxInstances: Math.max(c.maxInstances, v + extra), minInstances: Math.min(c.minInstances, v + extra) }),
});

const failures = share('flakiness', 0, 'Requests that fail at random');

const server = (noun: string, work: string): Settings => ({
  scaling: 'Autoscaling',
  fields: [count(noun), capacity(`Requests per second, each`, 50, 3000, 50), latency(work, 1, 1000, 1, 'ms'), queue('Requests that can wait, each', 0, 1000, 10), timeout('Give up after', 500, 30_000, 500, 'ms')],
});

const external = (who: string): Settings => ({
  note: `${who} run this. You cannot add instances; you can only live within its limit.`,
  fields: [capacity('Their limit, requests per second', 10, 2000, 10), latency('Their response time', 10, 3000, 10, 'ms'), failures, timeout('Give up after', 500, 30_000, 500, 'ms')],
});

export const SETTINGS: Record<Exclude<NodeKind, 'users'>, Settings> = {
  cdn: {
    note: 'The provider runs the edge servers for you.',
    fields: [share('hitRate', 0.9, 'Served from the edge'), knob('warmupSeconds', 20, 'Time to refill after a flush', 1, 120, 1, { unit: 's' }), capacity('Edge capacity, requests per second', 1000, 100_000, 1000), latency('Edge response time', 1, 200, 1, 'ms')],
  },
  gateway: {
    scaling: 'Autoscaling',
    fields: [{
      label: 'Rate limit, requests per second', min: 0, max: 20_000, step: 100, zero: 'No limit',
      get: (c) => c.kindConfig?.limitPerSecond ?? 0,
      set: (c, v) => {
        const { limitPerSecond: _, ...rest } = c.kindConfig ?? {};
        return { kindConfig: v ? { ...rest, limitPerSecond: v } : rest };
      },
    }, count('Gateway nodes'), capacity('Requests per second, each node', 500, 10_000, 100), latency('Added latency', 1, 200, 1, 'ms'), timeout('Give up after', 500, 30_000, 500, 'ms')],
  },
  loadBalancer: {
    scaling: 'Autoscaling',
    fields: [count('Balancer nodes', 0, 8), capacity('Requests per second, each node', 1000, 50_000, 500), latency('Added latency', 0, 100, 1, 'ms'), timeout('Give up after', 500, 30_000, 500, 'ms')],
  },
  webServer: server('Servers', 'Time to answer a request'),
  appService: server('Instances', 'Time to run the logic'),
  worker: {
    scaling: 'Autoscaling',
    fields: [count('Workers'), capacity('Jobs per second, each', 10, 1000, 10), latency('Time per job', 10, 5000, 10, 'ms'), timeout('Job time limit', 1000, 120_000, 1000, 'ms')],
  },
  serverless: {
    scaling: 'Scale with traffic',
    fields: [
      { label: 'Kept warm', min: 0, max: 50, step: 1, get: (c) => c.minInstances, set: (c, v) => ({ minInstances: v, instances: Math.max(v, Math.min(c.instances, v || 1)), maxInstances: Math.max(c.maxInstances, v) }) },
      { label: 'Concurrency limit (instances)', min: 1, max: 500, step: 1, get: (c) => c.maxInstances, set: (c, v) => ({ maxInstances: v, instances: Math.min(c.instances, v), minInstances: Math.min(c.minInstances, v) }) },
      capacity('Requests per second, each', 10, 500, 10),
      { label: 'Cold start', min: 0, max: 15, step: 0.5, unit: 's', get: (c) => c.autoscaling.startupSeconds, set: (c, v) => ({ autoscaling: { ...c.autoscaling, startupSeconds: v } }) },
      latency('Execution time', 1, 3000, 10, 'ms'), timeout('Function timeout', 500, 60_000, 500, 'ms'),
    ],
  },
  sqlDb: {
    note: 'Writes all go to the primary and cost three times a read. Replicas only share the reads.',
    fields: [count('Read replicas', 1, 8), capacity('Queries per second, each server', 100, 5000, 100), knob('connectionPool', 100, 'Connection pool, each server', 5, 500, 5), latency('Query time', 1, 500, 1, 'ms'), timeout('Query timeout', 500, 30_000, 500, 'ms')],
  },
  nosqlDb: {
    scaling: 'Add partitions automatically',
    fields: [count('Partitions'), capacity('Requests per second, each partition', 100, 5000, 100), share('skew', 0, 'Traffic hitting one hot partition'), latency('Response time', 1, 200, 1, 'ms'), timeout('Give up after', 500, 30_000, 500, 'ms')],
  },
  cache: {
    scaling: 'Autoscaling',
    fields: [share('hitRate', 0.8, 'Hit rate'), knob('warmupSeconds', 20, 'Time to warm up after a flush', 1, 120, 1, { unit: 's' }), count('Cache nodes', 0, 12), capacity('Operations per second, each node', 1000, 50_000, 500), latency('Lookup time', 0, 50, 1, 'ms')],
  },
  search: {
    scaling: 'Autoscaling',
    fields: [count('Search nodes'), capacity('Queries per second, each node', 100, 3000, 50), latency('Query time', 1, 500, 1, 'ms'), queue('Queries that can wait, each', 0, 1000, 10), timeout('Query timeout', 500, 30_000, 500, 'ms')],
  },
  objectStore: {
    note: 'Managed storage. There are no servers to add.',
    fields: [capacity('Requests per second', 500, 20_000, 500), latency('Time to first byte', 1, 500, 1, 'ms'), failures, timeout('Give up after', 500, 30_000, 500, 'ms')],
  },
  queue: {
    note: 'Consumers pull at their own pace. Add consumers to drain it faster.',
    fields: [queue('Messages it can hold', 1000, 500_000, 1000), capacity('Messages accepted per second', 100, 20_000, 100), latency('Delivery delay', 1, 500, 1, 'ms')],
  },
  stream: {
    scaling: 'Add partitions automatically',
    fields: [count('Partitions', 0, 6), capacity('Events per second, each partition', 1000, 30_000, 500), queue('Unread events kept, each partition', 1000, 1_000_000, 1000), latency('Delivery delay', 1, 500, 1, 'ms')],
  },
  notifier: {
    scaling: 'Autoscaling',
    fields: [count('Senders', 0, 10), capacity('Messages per second, each sender', 50, 3000, 50), latency('Time to send', 10, 2000, 10, 'ms'), failures],
  },
  rateLimiter: {
    note: 'Requests above the limit are rejected at once, so what is behind stays healthy.',
    fields: [knob('limitPerSecond', 6000, 'Allow, requests per second', 100, 20_000, 100), latency('Added latency', 0, 50, 1, 'ms')],
  },
  circuitBreaker: {
    note: 'When too many calls fail it stops calling, waits, then tries a few again.',
    fields: [share('tripAt', 0.5, 'Opens when this share of calls fail'), knob('openSeconds', 10, 'Stays open for', 1, 60, 1, { unit: 's' })],
  },
  paymentGateway: external('The payment company'),
  mapsService: external('The provider'),
};

const n = (v: number) => v.toLocaleString('en-US');

/** The line under a node's name when nothing is running: what matters for its kind. */
export function caption(node: GraphNode): string {
  const c = node.config;
  const many = (v: number, word: string) => `${v} ${word}${v === 1 ? '' : 's'}`;
  switch (node.kind) {
    case 'users': return 'traffic source';
    case 'cdn': return 'edge network';
    case 'objectStore': return 'managed storage';
    case 'paymentGateway':
    case 'mapsService': return 'external service';
    case 'rateLimiter': return `${n(c.kindConfig?.limitPerSecond ?? 6000)} req/s limit`;
    case 'circuitBreaker': return `trips at ${Math.round((c.kindConfig?.tripAt ?? 0.5) * 100)}%`;
    case 'sqlDb': return c.instances > 1 ? `primary + ${many(c.instances - 1, 'replica')}` : 'primary only';
    case 'nosqlDb':
    case 'stream': return many(c.instances, 'partition');
    case 'queue': return 'message queue';
    default: return many(c.instances, 'instance');
  }
}

/** Kinds drawn without the little squares that count instances. */
export const UNCOUNTED: NodeKind[] = ['users', 'cdn', 'objectStore', 'paymentGateway', 'mapsService', 'rateLimiter', 'circuitBreaker', 'queue'];
