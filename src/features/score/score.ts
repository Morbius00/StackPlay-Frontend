/**
 * Rates a design from 0 to 100 with a few rules of thumb. A check that does not
 * apply (no database, no outside service) is left out instead of given for free.
 */
import type { Graph, GraphNode, NodeKind } from '../../shared/graph';
import type { RunSummary } from '../../shared/run';

export interface Check {
  id: string;
  title: string;
  points: number;
  earned: number;
  /** What to do, when points are missing. */
  tip?: string;
  /** The parts that lost the points, to point at on the canvas. */
  nodeIds: string[];
}

export interface DesignScore {
  score: number;
  grade: 'weak' | 'fair' | 'strong';
  checks: Check[];
  /** What a test run held the score down to, or null when it did not. */
  cap: number | null;
}

const DATABASES: NodeKind[] = ['sqlDb', 'nosqlDb', 'search'];
const COMPUTE: NodeKind[] = ['webServer', 'appService', 'worker', 'serverless'];
const ASYNC: NodeKind[] = ['queue', 'stream'];
const DATA: NodeKind[] = [...DATABASES, 'cache', 'objectStore'];
const EXTERNAL: NodeKind[] = ['paymentGateway', 'mapsService'];
const FRONT: NodeKind[] = ['loadBalancer', 'gateway', 'rateLimiter'];
/** Run by a provider, or not something you add copies of. */
const NOT_YOURS: NodeKind[] = ['cdn', 'objectStore', 'queue', 'rateLimiter', 'circuitBreaker', 'serverless', ...EXTERNAL];

/** Null until Users are linked to something: there is nothing to rate yet. */
export function scoreDesign(graph: Graph, run?: RunSummary | null): DesignScore | null {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = new Map(graph.nodes.map((n) => [n.id, [] as GraphNode[]]));
  const into = new Map(graph.nodes.map((n) => [n.id, [] as GraphNode[]]));
  for (const e of graph.edges) {
    const from = byId.get(e.source);
    const to = byId.get(e.target);
    if (!from || !to) continue;
    out.get(from.id)!.push(to);
    into.get(to.id)!.push(from);
  }

  const reached = new Set<string>();
  const stack = graph.nodes.filter((n) => n.kind === 'users').map((n) => n.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (reached.has(id)) continue;
    reached.add(id);
    stack.push(...out.get(id)!.map((n) => n.id));
  }
  const parts = graph.nodes.filter((n) => n.kind !== 'users');
  const live = parts.filter((n) => reached.has(n.id));
  if (!live.length) return null;

  const checks: Check[] = [];
  /** Points in proportion to how many of `items` pass. */
  const check = (id: string, title: string, points: number, items: GraphNode[], passes: (n: GraphNode) => boolean, tip: string) => {
    if (!items.length) return;
    const failed = items.filter((n) => !passes(n));
    checks.push({
      id, title, points,
      earned: (points * (items.length - failed.length)) / items.length,
      nodeIds: failed.map((n) => n.id),
      ...(failed.length && { tip }),
    });
  };
  const whole = (id: string, title: string, points: number, passed: boolean, tip: string) =>
    checks.push({ id, title, points, earned: passed ? points : 0, nodeIds: [], ...(!passed && { tip }) });

  check('connected', 'Everything is connected', 10, parts, (n) => reached.has(n.id), 'Link the parts that get no traffic, or remove them.');
  whole('data', 'Data is kept somewhere', 15, live.some((n) => DATA.includes(n.kind)), 'Add a database or storage for what users create.');
  check('copies', 'No single point of failure', 25, live.filter((n) => !NOT_YOURS.includes(n.kind)), (n) => n.config.instances >= 2, 'Run at least 2 copies of these.');
  check('scaling', 'Services grow when traffic grows', 10, live.filter((n) => COMPUTE.includes(n.kind)), (n) => n.config.autoscaling.enabled, 'Turn on autoscaling for these.');
  whole('front', 'A front door shares the traffic', 15, live.some((n) => FRONT.includes(n.kind)), 'Put a load balancer or API gateway in front of your services.');

  const cached = (db: GraphNode) =>
    into.get(db.id)!.every((p) => p.kind === 'cache' || p.kind === 'worker' || ASYNC.includes(p.kind) || out.get(p.id)!.some((s) => s.kind === 'cache'));
  check('cache', 'Databases are shielded by a cache', 15, live.filter((n) => DATABASES.includes(n.kind) && n.kind !== 'search'), cached, 'Add a cache next to these to take the repeat reads.');
  check('external', 'Outside services are protected', 10, live.filter((n) => EXTERNAL.includes(n.kind)), (n) => into.get(n.id)!.every((p) => p.kind === 'circuitBreaker' || p.kind === 'rateLimiter' || p.kind === 'worker' || ASYNC.includes(p.kind)), 'Put a circuit breaker, rate limiter or queue in front of these.');

  // The longest line of services waiting on each other. A queue ends the wait.
  const depth = new Map<string, number>();
  const chain = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    const n = byId.get(id)!;
    if (seen.has(id) || ASYNC.includes(n.kind)) return 0;
    seen.add(id);
    const value = Math.max(0, ...out.get(id)!.map((c) => chain(c.id, seen))) + (COMPUTE.includes(n.kind) ? 1 : 0);
    seen.delete(id);
    depth.set(id, value);
    return value;
  };
  whole('chain', 'No long chain of waiting services', 10, graph.nodes.filter((n) => n.kind === 'users').every((u) => chain(u.id, new Set()) < 4), 'Move a slow step behind a queue.');

  const points = checks.reduce((a, c) => a + c.points, 0);
  const design = Math.round((checks.reduce((a, c) => a + c.earned, 0) / points) * 100);
  // A design that broke in a test cannot be called strong, whatever it looks like.
  const limit = run?.verdict === 'failed' ? 45 : run?.verdict === 'degraded' ? 70 : 100;
  const score = Math.min(design, limit);
  return { score, grade: score >= 75 ? 'strong' : score >= 50 ? 'fair' : 'weak', checks, cap: design > limit ? limit : null };
}
