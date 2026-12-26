/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
import { describe, expect, it } from 'vitest';
import { newNode } from '../src/features/canvas/catalog';
import { CASES, TRAINING, type CrisisCase } from '../src/features/crisis/cases';
import { createGame, scoreOf, TIME_LIMIT } from '../src/features/crisis/game';
import { diff, problems } from '../src/features/crisis/plan';
import { best, rankOf } from '../src/features/crisis/progress';
import { explain, progressOf } from '../src/features/crisis/report';
import { SOLUTIONS } from '../src/features/crisis/solutions';
import { graphSchema, type Graph, type GraphNode, type NodeKind } from '../src/shared/graph';

type Edit = (g: Graph) => Graph;
const change = (id: string, patch: (n: GraphNode) => Partial<GraphNode['config']>): Edit => (g) => ({
  ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, config: { ...n.config, ...patch(n) } } : n)),
});
const copies = (id: string, count: number) => change(id, (n) => ({ instances: count, maxInstances: Math.max(count, n.config.maxInstances) }));
const part = (kind: NodeKind, id: string, config: Partial<GraphNode['config']> = {}): GraphNode => {
  const n = newNode(kind, 0, 0, []);
  return { ...n, id, config: { ...n.config, ...config } };
};
const between = (from: string, to: string, ...added: GraphNode[]): Edit => (g) => {
  const ids = [from, ...added.map((n) => n.id), to];
  return {
    ...g,
    nodes: [...g.nodes, ...added],
    edges: [...g.edges.filter((e) => !(e.source === from && e.target === to)), ...ids.slice(1).map((target, i) => ({ id: `${ids[i]}-${target}`, source: ids[i]!, target }))],
  };
};
const link = (source: string, added: GraphNode): Edit => (g) => ({ ...g, nodes: [...g.nodes, added], edges: [...g.edges, { id: `${source}-${added.id}`, source, target: added.id }] });

/** Plays a case to the end, rolling out one change eight seconds after trouble starts. */
function play(crisis: CrisisCase, edit?: Edit, restarts: string[] = []) {
  const game = createGame(crisis);
  let view = game.view();
  let done = false;
  for (let i = 0; i < TIME_LIMIT + 10 && view.phase !== 'won' && view.phase !== 'lost'; i++) {
    view = game.step();
    if (!done && (edit || restarts.length) && view.t >= crisis.incidentAt + 8) {
      done = true;
      view = game.deploy(edit ? edit(view.graph) : view.graph, restarts);
    }
  }
  return view;
}

const cold = (hitRate: number) => ({ kindConfig: { hitRate, warmupSeconds: 900 } });
const both = (...edits: Edit[]): Edit => (g) => edits.reduce((now, edit) => edit(now), g);
const limit = (id: string, perSecond: number) => change(id, () => ({ kindConfig: { limitPerSecond: perSecond } }));
const without = (from: string, to: string): Edit => (g) => ({ ...g, edges: g.edges.filter((e) => !(e.source === from && e.target === to)) });
const cache = (id: string) => part('cache', id);
/** One cache after `from`, in front of everything listed. */
const shared = (from: string, ...targets: string[]): Edit => (g) => ({
  ...g,
  nodes: [...g.nodes, cache('shared')],
  edges: [...g.edges.filter((e) => !(e.source === from && targets.includes(e.target))), { id: 'in', source: from, target: 'shared' }, ...targets.map((t) => ({ id: `out-${t}`, source: 'shared', target: t }))],
});
/** A balancer in front of both banks. */
const failover: Edit = (g) => ({
  ...without('pay', 'banka')(g),
  nodes: [...g.nodes, part('loadBalancer', 'choose')],
  edges: [...without('pay', 'banka')(g).edges, { id: 'p', source: 'pay', target: 'choose' }, { id: 'a', source: 'choose', target: 'banka' }, { id: 'b', source: 'choose', target: 'bankb' }],
});

/** Designs a sensible engineer might build, and tempting ones that do not hold. */
const PLAYS: Record<string, { wins: [string, Edit][]; loses: [string, Edit | undefined, string[]?][] }> = {
  'zomato-new-year': {
    wins: [['a queue and more order servers', both(between('order', 'notify', part('queue', 'q')), copies('order', 10))]],
    loses: [['only the queue', between('order', 'notify', part('queue', 'q'))], ['only more servers', copies('order', 10)]],
  },
  'swiggy-ipl': {
    wins: [['one cache for both stores', shared('find', 'search', 'menus')], ['a cache each', both(between('find', 'search', cache('a')), between('find', 'menus', cache('b')))]],
    loses: [['caching search only', between('find', 'search', cache('a'))], ['caching menus only', between('find', 'menus', cache('b'))], ['more discovery servers', copies('find', 20)]],
  },
  'bookmyshow-tour': {
    wins: [['servers, a cache and a second copy', both(copies('booking', 8), between('booking', 'seats', cache('c')), copies('seats', 2))]],
    loses: [['only servers', copies('booking', 8)], ['only a cache', between('booking', 'seats', cache('c'))], ['servers and every database copy', both(copies('booking', 8), copies('seats', 5))]],
  },
  'razorpay-bank': {
    wins: [['a balancer in front of both banks', failover]],
    loses: [['the spare wired directly', (g) => ({ ...g, edges: [...g.edges, { id: 's', source: 'pay', target: 'bankb' }] })], ['more payment servers', copies('pay', 12)]],
  },
  'paytm-hotkey': {
    wins: [['a cache and more servers', both(between('wallet', 'store', cache('c')), copies('wallet', 10))]],
    loses: [['more store machines', both(copies('wallet', 10), copies('store', 8))], ['only a cache', between('wallet', 'store', cache('c'))]],
  },
  'phonepe-diwali': {
    wins: [['a higher limit and more servers', both(limit('limit', 3000), copies('upi', 8))], ['no limiter and more servers', both((g) => ({ ...g, nodes: g.nodes.filter((n) => n.id !== 'limit'), edges: [...g.edges.filter((e) => e.source !== 'limit' && e.target !== 'limit'), { id: 'd', source: 'users', target: 'door' }] }), copies('upi', 8))]],
    loses: [['only raising the limit', limit('limit', 3000)], ['only more servers', copies('upi', 8)]],
  },
  'uber-midnight': {
    wins: [['a queue and more servers', both(between('loc', 'geo', part('queue', 'q')), copies('loc', 10))]],
    loses: [['more store machines', both(copies('loc', 10), copies('geo', 8))], ['a cache', both(copies('loc', 10), between('loc', 'geo', cache('c')))], ['only a queue', between('loc', 'geo', part('queue', 'q'))]],
  },
  'netflix-premiere': {
    wins: [['a CDN and database copies', both(between('users', 'lb', part('cdn', 'edge')), copies('profile', 3))], ['a CDN and a profile cache', both(between('users', 'lb', part('cdn', 'edge')), between('api', 'profile', cache('c')))]],
    loses: [['only a CDN', between('users', 'lb', part('cdn', 'edge'))], ['every server there is', both(copies('api', 20), copies('profile', 3), copies('video', 20))]],
  },
  'flipkart-sale': {
    wins: [['all four changes', both(copies('shop', 14), copies('checkout', 8), between('shop', 'catalog', cache('c')), between('checkout', 'pay', part('queue', 'q')))]],
    loses: [
      ['no queue', both(copies('shop', 14), copies('checkout', 8), between('shop', 'catalog', cache('c')))],
      ['no cache', both(copies('shop', 14), copies('checkout', 8), between('checkout', 'pay', part('queue', 'q')))],
      ['no extra servers', both(between('shop', 'catalog', cache('c')), between('checkout', 'pay', part('queue', 'q')))],
    ],
  },
  'zerodha-bell': {
    wins: [['more senders and a cache', both(copies('sender', 10), between('folio', 'holdings', cache('c')))], ['more senders and database copies', both(copies('sender', 10), copies('holdings', 3))]],
    loses: [['only senders', copies('sender', 10)], ['only the database', copies('holdings', 3)], ['swapping in a much bigger queue', both((g) => ({ ...g, nodes: [...g.nodes.filter((n) => n.id !== 'pending'), part('queue', 'huge')], edges: [...g.edges.filter((e) => e.source !== 'pending' && e.target !== 'pending'), { id: 'i', source: 'orders', target: 'huge' }, { id: 'o', source: 'huge', target: 'sender' }] }), copies('holdings', 3))]],
  },
  'dinner-rush': {
    wins: [
      ['fill the cache', change('cache', () => ({ kindConfig: { hitRate: 0.85, warmupSeconds: 3 } }))],
      ['two more database copies', copies('db', 3)],
    ],
    loses: [
      ['more menu servers', copies('menu', 8)],
      ['restart the database', undefined, ['db']],
      ['swap in a new, empty cache', (g) => between('menu', 'db', part('cache', 'fresh', cold(0.85)))({ ...g, nodes: g.nodes.filter((n) => n.id !== 'cache'), edges: g.edges.filter((e) => e.source !== 'cache' && e.target !== 'cache').concat({ id: 'menu-db', source: 'menu', target: 'db' }) })],
    ],
  },
  'salary-day': {
    wins: [
      ['a queue before the bank', between('pay', 'network', part('queue', 'q'))],
      ['a queue and a sender', between('pay', 'network', part('queue', 'q'), part('worker', 'w', { instances: 4 }))],
    ],
    loses: [
      ['a circuit breaker', between('pay', 'network', part('circuitBreaker', 'b'))],
      ['more payment servers', copies('pay', 8)],
      ['retries', change('pay', () => ({ retries: { enabled: true, retryShare: 1, maxAttempts: 3 } }))],
    ],
  },
  'ticket-sale': {
    wins: [
      ['autoscaling', change('booking', (n) => ({ autoscaling: { ...n.config.autoscaling, enabled: true } }))],
      ['eight more servers', copies('booking', 10)],
    ],
    loses: [['a cache', between('booking', 'seats', part('cache', 'c'))], ['restart booking', undefined, ['booking']]],
  },
  'viral-post': {
    wins: [
      ['a cache', between('feed', 'db', part('cache', 'c', { kindConfig: { hitRate: 0.9, warmupSeconds: 10 } }))],
      ['three more database copies', copies('db', 4)],
    ],
    loses: [['more feed servers', copies('feed', 12)], ['restart the database', undefined, ['db']]],
  },
};

describe.each(CASES)('$title', (crisis) => {
  const { wins, loses } = PLAYS[crisis.id]!;

  it('starts from an acceptable design and is lost if nothing is done', () => {
    expect(problems(crisis, crisis.graph)).toEqual([]);
    expect(play(crisis).phase).toBe('lost');
  });

  it.each(wins)('is solved by %s', (_name, edit) => {
    const view = play(crisis, edit);
    expect(view.phase).toBe('won');
    expect(view.deploys).toBe(1);
    expect(scoreOf(view)).toBeGreaterThanOrEqual(60);
    expect(() => graphSchema.parse(view.graph)).not.toThrow();
  });

  it.each(loses)('is not solved by %s', (_name, edit, restarts) => {
    const view = play(crisis, edit, restarts);
    expect(view.deploys).toBe(1);
    expect(view.phase).toBe('lost');
  });

  it.each(wins)('counts every step as done for %s', (_name, edit) => {
    expect(explain(crisis, play(crisis, edit)).steps.filter((s) => !s.done)).toEqual([]);
  });

  it.each(loses)('says what is missing after %s', (_name, edit, restarts) => {
    const report = explain(crisis, play(crisis, edit, restarts));
    expect(report.steps.some((s) => !s.done)).toBe(true);
    expect(report.did).toContain('rolled out once');
  });

  it('explains a game where nothing was tried', () => {
    const report = explain(crisis, play(crisis));
    expect(report.steps).toHaveLength(SOLUTIONS[crisis.id]!.length);
    expect(report.steps.every((s) => !s.done)).toBe(true);
    expect(report.troubles.length).toBeGreaterThan(0);
    expect(report.did).toContain('never rolled out');
  });

  it('counts problems from none fixed to all fixed', () => {
    const game = createGame(crisis);
    expect(progressOf(crisis, game.view()).filter((p) => p.fixed)).toEqual([]);
    expect(progressOf(crisis, play(crisis, wins[0]![1])).filter((p) => !p.fixed)).toEqual([]);
  });

  it('refuses designs that only look fixed', () => {
    // A step someone waits on, leading to a part that keeps its own data.
    const { from, to } = crisis.needs.find((n) => n.answer && n.from !== 'users') ?? crisis.needs[0]!;
    // A queue where someone waits for the answer.
    expect(problems(crisis, between(from, to, part('queue', 'q'))(crisis.graph))).not.toEqual([]);
    // A box that soaks up traffic and does nothing with it.
    expect(problems(crisis, link(from, part('objectStore', 'sink'))(crisis.graph)).join()).toContain('go nowhere');
    // Removing the thing that is struggling.
    expect(problems(crisis, { ...crisis.graph, nodes: crisis.graph.nodes.filter((n) => n.id !== to) }).join()).toContain('cannot be removed');
    expect(problems(crisis, { ...crisis.graph, edges: crisis.graph.edges.filter((e) => e.target !== to) })).not.toEqual([]);
  });
});

describe('the first day', () => {
  it('is solved by adding servers, and cannot be lost', () => {
    expect(play(TRAINING, copies('web', 5)).phase).toBe('won');
    expect(play(TRAINING).phase).toBe('crisis');
  });
});

describe('talking during an incident', () => {
  const crisis = CASES.find((c) => c.id === 'dinner-rush')!;
  const started = () => {
    const game = createGame(crisis);
    while (game.view().t < crisis.incidentAt + 12) game.step();
    return game;
  };

  it('rewards the truth and punishes claiming it is fixed', () => {
    const game = started();
    const before = game.view().trust;
    expect(game.reply('support', 0).trust).toBeGreaterThan(before);
    expect(game.post('resolved').trust).toBeLessThan(before);
  });

  it('accepts a cause only after someone has looked at it', () => {
    const guess = started();
    const before = guess.view().trust;
    expect(guess.post('identified').trust).toBeLessThan(before);
    const looked = started();
    looked.inspect(crisis.culprit);
    expect(looked.post('identified').trust).toBeGreaterThanOrEqual(before);
  });

  it('charges for hints and rollouts, not for drawing', () => {
    expect(diff(crisis.graph, crisis.graph)).toEqual({ cost: 0, seconds: 0, lines: [] });
    const game = started();
    expect(game.deploy(game.view().graph).deploys).toBe(0);
    expect(game.hint().hints).toBe(1);
  });
});

describe('ranks', () => {
  it('climbs with points and keeps only the best play', () => {
    expect(rankOf([]).rank.name).toBe('Rookie');
    const solves = best([{ caseId: 'a', score: 60, seconds: 1 }], [{ caseId: 'a', score: 90, seconds: 2 }, { caseId: 'b', score: 80, seconds: 3 }]);
    expect(solves).toHaveLength(2);
    expect(rankOf(solves)).toMatchObject({ points: 170, rank: { name: 'Pro System Engineer' } });
    expect(rankOf(CASES.slice(0, 6).map((c) => ({ caseId: c.id, score: 90, seconds: 1 }))).rank.name).toBe('Master System Engineer');
    const all = CASES.map((c) => ({ caseId: c.id, score: 90, seconds: 1 }));
    expect(rankOf(all).rank.name).toBe('Elite System Engineer');
    expect(rankOf(all).next).toBeUndefined();
  });
});
