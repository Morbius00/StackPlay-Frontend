import type { GraphNode, NodeKind } from '../../shared/graph';
import { NODE_TYPES, defaultConfigOf } from '../presets/nodeTypes';

export const NODE_NAMES = Object.fromEntries(NODE_TYPES.map((t) => [t.id, t.name])) as Record<NodeKind, string>;

export const LIBRARY: { group: string; kinds: NodeKind[] }[] = [
  { group: 'Entry', kinds: ['users', 'cdn', 'gateway', 'loadBalancer'] },
  { group: 'Compute', kinds: ['webServer', 'appService', 'worker', 'serverless'] },
  { group: 'Data', kinds: ['sqlDb', 'nosqlDb', 'cache', 'search', 'objectStore'] },
  { group: 'Messaging', kinds: ['queue', 'stream', 'notifier'] },
  { group: 'Reliability', kinds: ['rateLimiter', 'circuitBreaker'] },
  { group: 'External', kinds: ['paymentGateway', 'mapsService'] },
];

export const DESCRIPTIONS: Record<NodeKind, string> = {
  users: 'Where traffic comes from.',
  cdn: 'Serves static files close to users.',
  gateway: 'The front door to your services.',
  loadBalancer: 'Splits requests across what is behind it.',
  webServer: 'Handles web requests.',
  appService: 'Runs your business logic.',
  worker: 'Does background jobs from a queue.',
  serverless: 'Starts instances only when asked.',
  sqlDb: 'Tables and transactions. Writes cost more.',
  nosqlDb: 'Scales out for simple reads and writes.',
  cache: 'Answers repeat reads from memory.',
  search: 'Full-text search.',
  objectStore: 'Files, images and video.',
  queue: 'Holds work until someone can do it.',
  stream: 'An ordered log of events.',
  notifier: 'Sends push, SMS and email.',
  rateLimiter: 'Rejects traffic above a set rate.',
  circuitBreaker: 'Stops calling something that is failing.',
  paymentGateway: 'Someone else’s service. It cannot scale.',
  mapsService: 'Someone else’s service with a fixed limit.',
};

export function newNode(kind: NodeKind, x: number, y: number, existing: GraphNode[], name?: string): GraphNode {
  const label = name ?? NODE_NAMES[kind];
  const same = name ? existing.filter((n) => n.label === name || n.label.startsWith(`${name} `)).length : existing.filter((n) => n.kind === kind).length;
  let i = 1;
  const taken = new Set(existing.map((n) => n.id));
  const base = kind.toLowerCase();
  while (taken.has(`${base}-${i}`)) i++;
  return {
    id: `${base}-${i}`,
    kind,
    label: same ? `${label} ${same + 1}` : label,
    position: { x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8 },
    config: defaultConfigOf(kind),
  };
}
