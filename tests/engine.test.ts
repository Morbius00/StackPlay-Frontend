/** The 20 tests and worked examples from section 7 of the Simulation Engine Spec. */
import { describe, expect, it } from 'vitest';
import { findHints } from '../src/features/simulation/hints';
import { Simulation } from '../src/features/simulation/engine';
import { latencyMultiplier } from '../src/features/simulation/traffic';
import { detailed } from '../src/features/presets/details';
import { PRESETS } from '../src/features/presets/presets';
import { GLOBAL_SCENARIOS } from '../src/features/presets/scenarios';
import { defaultConfigOf } from '../src/features/presets/nodeTypes';
import type { Graph, NodeConfig, NodeKind } from '../src/shared/graph';
import type { ScenarioConfig } from '../src/shared/scenario';

type Spec = [string, NodeKind, Partial<NodeConfig>?];
const make = (specs: Spec[], edges: [string, string, number?][]): Graph => ({
  schemaVersion: 1,
  nodes: specs.map(([id, kind, over], i) => ({ id, kind, label: id, position: { x: i * 200, y: 0 }, config: { ...defaultConfigOf(kind), ...over } })),
  edges: edges.map(([source, target, weight]) => ({ id: `${source}-${target}`, source, target, ...(weight === undefined ? {} : { weight }) })),
});
const chain = (...specs: Spec[]) => make(specs, specs.slice(1).map((s, i) => [specs[i]![0], s[0]]));

/** `rps` requests per second at a steady rate. */
const steady = (rps: number, seconds = 30, extra: Partial<ScenarioConfig> = {}, readRatio = 0.8): ScenarioConfig => ({
  traffic: { kind: 'steady', durationSeconds: seconds, peakUsers: rps * 5, requestsPerUserPerSec: 0.2, readRatio },
  failures: [], seed: 1, ...extra,
});
const fixed = (instances: number, capacity = 300) => ({
  instances, minInstances: instances, maxInstances: instances, capacityPerInstance: capacity,
  autoscaling: { ...defaultConfigOf('appService').autoscaling, enabled: false },
});
const run = (graph: Graph, scenario: ScenarioConfig, seconds = scenario.traffic.durationSeconds) => {
  const sim = new Simulation(graph, scenario, { noise: false });
  for (let i = 0; i < seconds * 10; i++) sim.step();
  return sim;
};
const at = (sim: Simulation, id: string) => sim.snapshot().nodes[id]!;
const simple = (over: Partial<NodeConfig> = fixed(1)) => chain(['u', 'users'], ['s', 'appService', over]);

describe('engine spec tests', () => {
  it('1. under capacity', () => {
    const s = at(run(simple(), steady(20)), 's');
    expect(s.utilisation).toBeCloseTo(0.067, 2);
    expect(s.droppedRate).toBe(0);
    expect(s.health).toBe('healthy');
  });

  it('2. exactly at capacity', () => {
    const s = at(run(simple(), steady(300)), 's');
    expect(s.utilisation).toBeCloseTo(1, 5);
    expect(s.droppedRate).toBe(0);
    expect(['strained', 'overloaded']).toContain(s.health);
  });

  it('3. overload drops settle at arrival minus capacity', () => {
    const s = at(run(simple(fixed(2)), steady(2000)), 's');
    expect(s.droppedRate).toBeCloseTo(1400, 0);
  });

  it('4. the queue fills in about 0.21 seconds', () => {
    const sim = new Simulation(simple(fixed(2)), steady(2000), { noise: false });
    sim.step();
    sim.step();
    expect(at(sim, 's').queueDepth).toBeCloseTo(280, 0);
    sim.step();
    expect(at(sim, 's').queueDepth).toBe(300);
  });

  it('5. latency curve matches the table', () => {
    for (const [u, m] of [[0.3, 1.03], [0.5, 1.12], [0.7, 1.41], [0.85, 2.2], [0.95, 5.51], [0.98, 13.0], [3, 13.0]] as const) {
      expect(latencyMultiplier(u)).toBeCloseTo(m, 1);
    }
  });

  it('6. a cache passes 36% of traffic on', () => {
    const g = chain(['u', 'users'], ['c', 'cache'], ['d', 'nosqlDb']);
    expect(at(run(g, steady(1000)), 'd').arrivalRate).toBeCloseTo(360, 0);
  });

  it('7. a cold cache warms up linearly', () => {
    const g = chain(['u', 'users'], ['c', 'cache'], ['d', 'nosqlDb']);
    const sim = run(g, steady(1000, 60, { failures: [{ atSecond: 5, type: 'cacheWipe', nodeId: 'c' }] }), 5.1);
    expect(at(sim, 'c').hitRate).toBeCloseTo(0, 2);
    for (let i = 0; i < 100; i++) sim.step();
    expect(at(sim, 'c').hitRate).toBeCloseTo(0.4, 2);
    for (let i = 0; i < 110; i++) sim.step();
    expect(at(sim, 'c').hitRate).toBeCloseTo(0.8, 2);
  });

  it('8. a load balancer moves a dead target’s share within 3 seconds', () => {
    const g = make(
      [['u', 'users'], ['lb', 'loadBalancer'], ['a', 'appService'], ['b', 'appService'], ['c', 'appService']],
      [['u', 'lb'], ['lb', 'a'], ['lb', 'b'], ['lb', 'c']],
    );
    const sim = run(g, steady(300, 30, { failures: [{ atSecond: 5, type: 'kill', nodeId: 'a' }] }), 8.2);
    expect(at(sim, 'a').arrivalRate).toBe(0);
    expect(at(sim, 'b').arrivalRate).toBeCloseTo(150, 0);
  });

  const scaling = (over: Partial<NodeConfig> = {}) => simple({ ...fixed(1), maxInstances: 20, autoscaling: defaultConfigOf('appService').autoscaling, ...over });

  it('9. new capacity arrives about 25 seconds after sustained load', () => {
    const sim = run(scaling(), steady(270, 60), 24.9);
    expect(at(sim, 's').instancesRunning).toBe(1);
    sim.step();
    sim.step();
    sim.step();
    expect(at(sim, 's').instancesRunning).toBe(2);
  });

  it('10. no scale-down before three sustain periods', () => {
    const g = simple({ ...fixed(4), minInstances: 1, maxInstances: 8, autoscaling: defaultConfigOf('appService').autoscaling });
    const sim = run(g, steady(30, 120), 29);
    expect(at(sim, 's').instancesRunning).toBe(4);
    for (let i = 0; i < 20; i++) sim.step();
    expect(at(sim, 's').instancesRunning).toBe(3);
  });

  it('11. scale-ups are at least a cooldown apart', () => {
    const sim = run(scaling(), steady(3000, 120));
    const times = sim.events.filter((e) => e.type === 'scaleUp').map((e) => e.atSecond);
    expect(times.length).toBeGreaterThan(2);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(20);
  });

  it('12. a circuit breaker opens after 3 seconds, then half-opens', () => {
    const g = chain(['u', 'users'], ['b', 'circuitBreaker'], ['s', 'appService', fixed(1, 400)]);
    g.nodes[2]!.config.queueLimit = 0;
    const sim = run(g, steady(1000, 60), 2.9);
    expect(at(sim, 'b').breaker).toBe('closed');
    for (let i = 0; i < 4; i++) sim.step();
    expect(at(sim, 'b').breaker).toBe('open');
    for (let i = 0; i < 101; i++) sim.step();
    expect(at(sim, 'b').breaker).toBe('half');
  });

  it('13. retries amplify load by the expected amount', () => {
    const g = simple({ ...fixed(1), queueLimit: 0, retries: { enabled: true, retryShare: 0.5, maxAttempts: 3 } });
    const sim = run(g, steady(900, 30));
    const s = at(sim, 's');
    const f = 1 - 300 / s.arrivalRate;
    expect(s.arrivalRate).toBeCloseTo(900 * (1 + 0.5 * f + (0.5 * f) ** 2), -1);
    expect(s.arrivalRate).toBeGreaterThan(1300);
  });

  it('14. a rate limiter shields what is behind it', () => {
    const g = chain(['u', 'users'], ['r', 'rateLimiter'], ['s', 'appService', fixed(10, 1000)]);
    const sim = run(g, steady(8000));
    expect(at(sim, 's').arrivalRate).toBeCloseTo(6000, 0);
    expect(at(sim, 'r').droppedRate).toBeCloseTo(2000, 0);
  });

  it('15. SQL writes cost three units', () => {
    const g = chain(['u', 'users'], ['d', 'sqlDb']);
    expect(at(run(g, steady(200, 10, {}, 0.5)), 'd').utilisation).toBeCloseTo(1, 3);
  });

  it('16. a loop finishes without growing forever', () => {
    const g = make([['u', 'users'], ['a', 'appService'], ['b', 'appService']], [['u', 'a'], ['a', 'b'], ['b', 'a']]);
    const sim = run(g, steady(100, 60));
    expect(sim.done).toBe(true);
    expect(at(sim, 'a').arrivalRate).toBeLessThan(700);
  });

  it('17. the same inputs give identical results', () => {
    const p = PRESETS[0]!;
    const go = () => {
      const sim = new Simulation(p.graph, p.scenarios[0]!.config);
      while (!sim.done) sim.step();
      return JSON.stringify(sim.summary());
    };
    expect(go()).toBe(go());
  });

  it('18. a node with no inbound path is idle', () => {
    const g = make([['u', 'users'], ['a', 'appService'], ['x', 'search']], [['u', 'a']]);
    const x = at(run(g, steady(50)), 'x');
    expect(x.arrivalRate).toBe(0);
    expect(x.health).toBe('idle');
  });

  it('19. empty and no-Users graphs get a readable message', () => {
    expect(findHints(make([['a', 'appService']], []))[0]!.message).toBe('Add a Users node to start a run.');
    expect(findHints(make([], []))).toEqual([]);
  });

  it('20. 100 nodes and 100,000 users run in under 2 seconds', () => {
    const specs: Spec[] = [['u', 'users'], ...Array.from({ length: 99 }, (_, i) => [`n${i}`, 'appService'] as Spec)];
    const edges: [string, string][] = Array.from({ length: 99 }, (_, i) => [i < 3 ? 'u' : `n${Math.floor(i / 3) - 1}`, `n${i}`]);
    const started = performance.now();
    run(make(specs, edges), steady(20_000, 60));
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('worked examples', () => {
  const graph = (autoscale: boolean) =>
    chain(
      ['u', 'users'], ['lb', 'loadBalancer'],
      ['s', 'appService', autoscale ? { autoscaling: { ...defaultConfigOf('appService').autoscaling, step: 2 } } : fixed(2)],
      ['d', 'sqlDb'],
    );

  it('A: an under-sized service drops 70% and the database stays calm', () => {
    const sim = run(graph(false), steady(2000));
    const s = at(sim, 's');
    expect(s.utilisation).toBeCloseTo(3.33, 1);
    expect(s.errorRate).toBeCloseTo(0.7, 2);
    expect(s.latencyMs).toBeCloseTo(1280, -1);
    expect(at(sim, 'd').arrivalRate).toBeCloseTo(600, 0);
    expect(sim.summary().verdict).toBe('failed');
    expect(sim.summary().bottleneckNodeId).toBe('s');
  });

  it('B: autoscaling helps, but too slowly for a sudden spike', () => {
    const sim = run(graph(true), steady(2000, 150));
    const first = sim.events.find((e) => e.type === 'scaleUp')!;
    expect(first.atSecond).toBeCloseTo(10, 0);
    expect(at(sim, 's').instancesRunning).toBeGreaterThanOrEqual(8);
  });

  it('C: a cache fixes reads, not writes', () => {
    const without = run(chain(['u', 'users'], ['d', 'sqlDb']), steady(2000, 10));
    expect(at(without, 'd').utilisation).toBeCloseTo(7, 1);
    const withCache = run(chain(['u', 'users'], ['c', 'cache'], ['d', 'sqlDb']), steady(2000, 10));
    expect(at(withCache, 'd').utilisation).toBeCloseTo(3.8, 1);
    expect(at(withCache, 'd').arrivalRate).toBeCloseTo(720, 0);
  });
});

describe('presets', () => {
  it('every preset scenario runs to the end with finite numbers', () => {
    const results: string[] = [];
    for (const p of PRESETS) {
      for (const sc of p.scenarios) {
        const sim = new Simulation(p.graph, sc.config);
        while (!sim.done) sim.step();
        const s = sim.summary();
        expect(Number.isFinite(s.p95LatencyMs + s.droppedPercent), `${p.slug}/${sc.key}`).toBe(true);
        results.push(`${p.slug}/${sc.key}: ${s.verdict} ${s.droppedPercent}% p95 ${s.p95LatencyMs} at ${s.bottleneckNodeId ?? '-'}`);
      }
    }
    for (const sc of GLOBAL_SCENARIOS) {
      const sim = new Simulation(PRESETS[0]!.graph, sc.config);
      while (!sim.done) sim.step();
      results.push(`global/${sc.key}: ${sim.summary().verdict} ${sim.summary().droppedPercent}%`);
    }
    console.log(results.join('\n'));
  });
});

describe('detailed presets', () => {
  it('add components without clashing with the simple design', () => {
    for (const p of PRESETS.map(detailed)) {
      const unique = (values: string[]) => expect(new Set(values).size, p.slug).toBe(values.length);
      const ids = p.graph.nodes.map((n) => n.id);
      unique(ids);
      unique(p.graph.nodes.map((n) => `${n.position.x},${n.position.y}`));
      unique(p.graph.edges.map((e) => e.id));
      for (const e of p.graph.edges) expect(ids, `${p.slug}/${e.id}`).toEqual(expect.arrayContaining([e.source, e.target]));
      expect(p.graph.nodes.length, p.slug).toBeGreaterThan(PRESETS.find((s) => s.slug === p.slug)!.graph.nodes.length + 3);
    }
  });

  it('run every scenario', () => {
    const results: string[] = [];
    for (const p of PRESETS.map(detailed)) {
      for (const sc of p.scenarios) {
        const sim = new Simulation(p.graph, sc.config);
        while (!sim.done) sim.step();
        const s = sim.summary();
        expect(Number.isFinite(s.p95LatencyMs + s.droppedPercent), `${p.slug}/${sc.key}`).toBe(true);
        results.push(`D ${p.slug}/${sc.key}: ${s.verdict} ${s.droppedPercent}%`);
      }
    }
    console.log(results.join('\n'));
  });
});
