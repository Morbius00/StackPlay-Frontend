/**
 * The Stackplay simulation engine (Simulation Engine Spec). A fluid model:
 * it moves requests per second through the graph in 0.1 s steps.
 * Plain TypeScript with no browser or React code.
 */
import type { Graph, GraphEdge, GraphNode, NodeKind } from '../../shared/graph';
import type { RunSummary } from '../../shared/run';
import type { ScenarioConfig } from '../../shared/scenario';
import { latencyMultiplier, mulberry32, usersAt } from './traffic';
import {
  DT, TICKS_PER_SECOND, type Action, type BreakerState, type EdgeMetrics, type EngineEvent, type Health,
  type NodeMetrics, type NodeStats, type Snapshot,
} from './types';

const HEALTH_CHECK_TICKS = 30;
const RESTART_TICKS = 80;
/** A person pressing Restore should see the result at once, not after a full cold start. */
const QUICK_RESTART_SECONDS = 3;
const EDGE_LATENCY_MS = 2;
/** A request in a loop loses a little each pass, standing in for a budget of 12 hops. */
const LOOP_DAMPING = 5 / 6;
const BALANCERS: NodeKind[] = ['loadBalancer', 'gateway'];
const QUEUES: NodeKind[] = ['queue', 'stream'];
const CACHES: NodeKind[] = ['cache', 'cdn'];
const EXTERNAL: NodeKind[] = ['paymentGateway', 'mapsService'];

interface Flow { r: number; w: number }
const flow = (r = 0, w = 0): Flow => ({ r, w });
const total = (f: Flow) => f.r + f.w;

interface State {
  running: number;
  starting: number[]; // tick at which each new instance is ready
  queue: number;
  killedUntil: number | null;
  slow: number; // the factor: 1 is normal
  slowUntil: number;
  slowRampFrom: number; // tick when ramping back started, -1 when not
  wipedAt: number | null;
  resizingUntil: number;
  verticalSteps: number;
  readShare: number;

  utilSmooth: number;
  errSmooth: number;
  scaleUtil: number;
  health: Health;
  pending: Health;
  pendingSince: number;

  above: number;
  below: number;
  cooldown: number;
  crossedAt: number | null;

  downSince: number | null;
  breaker: BreakerState;
  breakerSince: number;
  breakerSamples: number[];
  breakerHot: number;

  retries: Flow[]; // pending, by attempt number (index 0 = first retry)
  delayed: Flow[][]; // backoff ring per attempt
  queueRisingSince: number | null;
  stats: NodeStats;

  // values from the last tick
  arrival: number;
  served: number;
  dropped: number;
  err: number;
  util: number;
  latency: number;
  capacity: number;
  hit: number;
  out: Flow;
  success: number;
  pathLatency: number;
}

export interface Options {
  /** Latency jitter and cache noise. Off for exact tests. */
  noise?: boolean;
}

export class Simulation {
  tick = 0;
  readonly scenario: ScenarioConfig;
  readonly events: EngineEvent[] = [];

  private nodes: GraphNode[] = [];
  private edges: GraphEdge[] = [];
  private byId = new Map<string, GraphNode>();
  private outgoing = new Map<string, GraphEdge[]>();
  private order: string[] = [];
  private back = new Set<string>();
  private state = new Map<string, State>();
  private edgeFlow = new Map<string, Flow>();
  private edgeState = new Map<string, EdgeMetrics>();
  private cut = new Map<string, number>(); // edge id -> tick when it heals
  private readonly rng: () => number;
  private readonly noise: boolean;
  private offeredSum = 0;
  private failedSum = 0;
  private latencySum = 0;
  private now = { users: 0, offered: 0, dropped: 0, p95: 0 };

  constructor(graph: Graph, scenario: ScenarioConfig, options: Options = {}) {
    this.scenario = scenario;
    this.noise = options.noise ?? true;
    this.rng = mulberry32(scenario.seed);
    this.setGraph(graph);
  }

  get time() {
    return this.tick / TICKS_PER_SECOND;
  }
  get done() {
    return this.tick >= this.scenario.traffic.durationSeconds * TICKS_PER_SECOND;
  }

  // ---------- graph ----------

  /** Can be called during a run: surviving nodes keep their state. */
  setGraph(graph: Graph) {
    const previous = new Map(this.byId);
    this.nodes = graph.nodes;
    this.byId = new Map(graph.nodes.map((n) => [n.id, n]));
    this.edges = graph.edges.filter((e) => this.byId.has(e.source) && this.byId.has(e.target) && e.source !== e.target);
    this.outgoing = new Map(graph.nodes.map((n) => [n.id, []]));
    for (const e of this.edges) this.outgoing.get(e.source)!.push(e);

    for (const n of this.nodes) {
      const s = this.state.get(n.id);
      if (!s) {
        this.state.set(n.id, this.freshState(n));
        continue;
      }
      const old = previous.get(n.id);
      if (old && old.config.instances !== n.config.instances) {
        s.running = n.config.instances;
        s.starting = [];
      }
      s.running = Math.min(s.running, n.config.maxInstances);
      s.stats.label = n.label;
    }
    for (const id of [...this.state.keys()]) if (!this.byId.has(id)) this.state.delete(id);
    this.sort();
  }

  /** Orders nodes from sources to leaves and marks the links that close a loop. */
  private sort() {
    const seen = new Set<string>();
    const stack = new Set<string>();
    const post: string[] = [];
    this.back = new Set();
    const visit = (id: string) => {
      seen.add(id);
      stack.add(id);
      for (const e of this.outgoing.get(id)!) {
        if (stack.has(e.target)) this.back.add(e.id);
        else if (!seen.has(e.target)) visit(e.target);
      }
      stack.delete(id);
      post.push(id);
    };
    for (const n of this.nodes) if (n.kind === 'users' && !seen.has(n.id)) visit(n.id);
    for (const n of this.nodes) if (!seen.has(n.id)) visit(n.id);
    this.order = post.reverse();
  }

  private freshState(n: GraphNode): State {
    const running = Math.min(n.config.instances, n.config.maxInstances);
    return {
      running, starting: [], queue: 0, killedUntil: null, slow: 1, slowUntil: 0, slowRampFrom: -1, wipedAt: null,
      resizingUntil: 0, verticalSteps: 0, readShare: this.scenario.traffic.readRatio,
      utilSmooth: -1, errSmooth: 0, scaleUtil: -1, health: 'idle', pending: 'idle', pendingSince: 0,
      above: 0, below: 0, cooldown: 0, crossedAt: null, downSince: null,
      breaker: 'closed', breakerSince: 0, breakerSamples: [], breakerHot: 0,
      retries: [], delayed: [], queueRisingSince: null,
      stats: {
        nodeId: n.id, kind: n.kind, label: n.label, peakUtilisation: 0, peakErrorRate: 0, peakInstances: running,
        startInstances: running, overloadedSeconds: 0, longestDownSeconds: 0, peakAmplification: 1,
        queueGrowSeconds: 0, peakLatencyMs: 0, scaleLagSeconds: 0, reached: false, verticalSteps: 0,
      },
      arrival: 0, served: 0, dropped: 0, err: 0, util: 0, latency: 0, capacity: 0, hit: 0, out: flow(), success: 1, pathLatency: 0,
    };
  }

  // ---------- failures and manual actions ----------

  private label(id: string) {
    return this.byId.get(id)?.label || id;
  }

  private emit(type: EngineEvent['type'], text: string, nodeId?: string, from?: number, to?: number) {
    this.events.push({ atSecond: this.time, type, nodeId, text, from, to });
  }

  private resolve(target: string | undefined): string | undefined {
    if (!target) return undefined;
    if (target.startsWith('kind:')) return this.nodes.find((n) => n.kind === target.slice(5))?.id;
    return this.byId.has(target) ? target : undefined;
  }

  apply(action: Action, durationSeconds?: number) {
    const until = durationSeconds ? this.tick + Math.round(durationSeconds * TICKS_PER_SECOND) : Infinity;
    switch (action.type) {
      case 'restoreAll':
        for (const n of this.nodes) {
          this.restore(n.id, action.quick);
          const s = this.state.get(n.id)!;
          s.slow = 1;
          s.slowUntil = 0;
          s.slowRampFrom = -1;
        }
        this.cut.clear();
        this.emit('recover', 'All failures cleared');
        return;
      case 'cutLink': {
        const edge = this.edges.find((e) => e.id === action.edgeId);
        if (!edge) return;
        this.cut.set(edge.id, until);
        this.emit('fail', `Link ${this.label(edge.source)} to ${this.label(edge.target)} cut`, edge.target);
        return;
      }
      case 'zoneFail':
        for (const n of this.nodes) if (n.zone === action.zone) this.kill(n.id, until);
        return;
      default: {
        const id = this.resolve(action.nodeId);
        const n = id ? this.byId.get(id) : undefined;
        const s = id ? this.state.get(id) : undefined;
        if (!n || !s) return;
        if (action.type === 'kill') this.kill(n.id, until);
        if (action.type === 'restore') {
          this.restore(n.id, action.quick);
          s.slow = 1;
          s.slowUntil = 0;
          for (const e of this.edges) if (e.source === n.id || e.target === n.id) this.cut.delete(e.id);
        }
        if (action.type === 'cacheWipe' && CACHES.includes(n.kind)) {
          s.wipedAt = this.tick;
          this.emit('fail', `${this.label(n.id)} cache was flushed`, n.id);
        }
        if (action.type === 'slow') {
          s.slow = Math.max(1, action.factor);
          s.slowUntil = until;
          s.slowRampFrom = -1;
          if (s.slow === 1) this.emit('recover', `${this.label(n.id)} latency is back to normal`, n.id);
          else this.emit('fail', `${this.label(n.id)} latency is up ${action.factor}x`, n.id);
        }
        if (action.type === 'vertical') {
          const max = n.config.kindConfig?.maxCapacity ?? n.config.capacityPerInstance * 4;
          if (n.config.capacityPerInstance * 1.5 ** (s.verticalSteps + 1) > max * 1.001) {
            this.emit('note', `${this.label(n.id)} is already at maximum size`, n.id);
            return;
          }
          s.verticalSteps++;
          s.stats.verticalSteps = s.verticalSteps;
          s.resizingUntil = this.tick + RESTART_TICKS;
          this.emit('scaleUp', `${this.label(n.id)} is scaling up vertically`, n.id);
        }
      }
    }
  }

  private kill(id: string, until: number) {
    const s = this.state.get(id)!;
    if (this.byId.get(id)!.kind === 'users') return;
    s.killedUntil = until;
    s.starting = [];
    this.emit('fail', `${this.label(id)} is down`, id);
  }

  private restore(id: string, quick = false) {
    const n = this.byId.get(id)!;
    const s = this.state.get(id)!;
    const seconds = quick ? Math.min(QUICK_RESTART_SECONDS, n.config.autoscaling.startupSeconds) : n.config.autoscaling.startupSeconds;
    const ready = this.tick + Math.round(seconds * TICKS_PER_SECOND);
    if (s.killedUntil === null) {
      // Already on its way back: Restore hurries it up.
      if (quick && s.running === 0) s.starting = s.starting.map((at) => Math.min(at, ready));
      return;
    }
    s.killedUntil = null;
    // Instances come back after their start-up delay.
    const count = s.running || n.config.instances;
    s.running = 0;
    s.starting = Array.from({ length: count }, () => ready);
    this.emit('recover', `${this.label(id)} is restarting`, id);
  }

  /** Seconds until a node that is on its way back can answer again. */
  private restartingIn(s: State): number | undefined {
    if (s.killedUntil !== null) return undefined;
    const until = this.tick < s.resizingUntil ? s.resizingUntil : s.running === 0 && s.starting.length ? Math.min(...s.starting) : 0;
    return until > this.tick ? Math.ceil((until - this.tick) / TICKS_PER_SECOND) : undefined;
  }

  private schedule() {
    for (const f of this.scenario.failures) {
      if (Math.round(f.atSecond * TICKS_PER_SECOND) !== this.tick) continue;
      const nodeId = this.resolve(f.nodeId);
      if (f.type === 'restoreAll') this.apply({ type: 'restoreAll' });
      else if (f.type === 'zoneFail') this.apply({ type: 'zoneFail', zone: f.zone! }, f.durationSeconds);
      else if (f.type === 'cutLink') {
        const edgeId = f.edgeId ?? this.edges.find((e) => e.target === nodeId)?.id;
        if (edgeId) this.apply({ type: 'cutLink', edgeId }, f.durationSeconds);
      } else if (nodeId) {
        if (f.type === 'slow') this.apply({ type: 'slow', nodeId, factor: f.factor ?? 2 }, f.durationSeconds);
        else this.apply({ type: f.type, nodeId }, f.durationSeconds);
      }
    }
    for (const [id, until] of this.cut) if (this.tick >= until) this.cut.delete(id);
    for (const n of this.nodes) {
      const s = this.state.get(n.id)!;
      if (s.killedUntil !== null && this.tick >= s.killedUntil) this.restore(n.id);
      if (s.slow > 1 && s.slowRampFrom < 0 && this.tick >= s.slowUntil) s.slowRampFrom = this.tick;
      if (s.slowRampFrom >= 0 && this.tick - s.slowRampFrom >= 50) {
        s.slow = 1;
        s.slowRampFrom = -1;
        this.emit('recover', `${this.label(n.id)} latency is back to normal`, n.id);
      }
    }
  }

  // ---------- one tick ----------

  private slowNow(s: State) {
    if (s.slowRampFrom < 0) return s.slow;
    return s.slow + (1 - s.slow) * Math.min(1, (this.tick - s.slowRampFrom) / 50);
  }

  private isDown(n: GraphNode, s: State) {
    return s.killedUntil !== null || this.tick < s.resizingUntil || (s.running === 0 && n.kind !== 'serverless');
  }

  private perInstance(n: GraphNode, s: State) {
    const per = (n.config.capacityPerInstance * 1.5 ** s.verticalSteps) / this.slowNow(s);
    // A database holds one connection for as long as a query takes, so slow queries use up the pool.
    const pool = n.kind === 'sqlDb' ? n.config.kindConfig?.connectionPool : undefined;
    const seconds = (n.config.baseLatencyMs * this.slowNow(s)) / 1000;
    return pool && seconds > 0 ? Math.min(per, pool / seconds) : per;
  }

  private capacityOf(n: GraphNode, s: State) {
    return this.isDown(n, s) ? 0 : s.running * this.perInstance(n, s);
  }

  step() {
    if (this.done) return;
    this.startInstances();
    this.schedule();

    const inflow = new Map<string, Flow>(this.nodes.map((n) => [n.id, flow()]));
    const add = (id: string, f: Flow) => {
      const into = inflow.get(id)!;
      into.r += f.r;
      into.w += f.w;
    };
    // Loop links deliver what they carried on the previous tick.
    for (const e of this.edges) {
      if (!this.back.has(e.id)) continue;
      const f = this.edgeFlow.get(e.id);
      if (f) add(e.target, flow(f.r * LOOP_DAMPING, f.w * LOOP_DAMPING));
    }
    this.edgeState.clear();

    const users = usersAt(this.scenario.traffic, this.time);
    const directByNode = new Map<string, Flow>();
    let offered = 0;

    for (const id of this.order) {
      const n = this.byId.get(id)!;
      const s = this.state.get(id)!;
      const direct = inflow.get(id)!;
      if (n.kind === 'users') {
        const rate = users * this.scenario.traffic.requestsPerUserPerSec;
        offered += rate;
        const read = this.scenario.traffic.readRatio;
        s.arrival = s.served = rate;
        s.dropped = s.err = s.util = s.latency = 0;
        this.distribute(n, s, flow(rate * read, rate * (1 - read)), add);
        continue;
      }
      directByNode.set(id, { ...direct });
      for (const [attempt, pending] of this.dueRetries(s).entries()) {
        direct.r += pending.r;
        direct.w += pending.w;
        s.retries[attempt] = pending;
      }
      this.process(n, s, direct, add);
    }

    this.paths();
    this.queueRetries(directByNode);
    this.autoscale();
    this.observe(offered);
    this.account(users, offered);
    this.tick++;
  }

  private startInstances() {
    for (const n of this.nodes) {
      const s = this.state.get(n.id)!;
      if (!s.starting.length) continue;
      const ready = s.starting.filter((at) => at <= this.tick).length;
      if (!ready) continue;
      s.starting = s.starting.filter((at) => at > this.tick);
      s.running = Math.min(n.config.maxInstances, s.running + ready);
      s.stats.peakInstances = Math.max(s.stats.peakInstances, s.running);
      if (s.crossedAt !== null) {
        s.stats.scaleLagSeconds = Math.max(s.stats.scaleLagSeconds, (this.tick - s.crossedAt) / TICKS_PER_SECOND);
        s.crossedAt = null;
      }
    }
  }

  private dueRetries(s: State): Flow[] {
    const due = s.retries.map((f) => ({ ...f }));
    s.delayed.forEach((ring, attempt) => {
      const next = ring.shift();
      if (!next) return;
      due[attempt] ??= flow();
      due[attempt]!.r += next.r;
      due[attempt]!.w += next.w;
    });
    s.retries = [];
    return Array.from({ length: due.length }, (_, i) => due[i] ?? flow());
  }

  private process(n: GraphNode, s: State, incoming: Flow, add: (id: string, f: Flow) => void) {
    const arrival = total(incoming);
    if (arrival > 0) s.readShare = incoming.r / arrival;
    const down = this.isDown(n, s);
    const per = this.perInstance(n, s);
    const capacity = down ? 0 : s.running * per;
    s.arrival = arrival;
    s.capacity = capacity;
    s.hit = 0;

    if (QUEUES.includes(n.kind)) return this.processQueue(n, s, incoming, capacity, add);

    let admitted = arrival;
    let rejected = 0;
    const limit = n.kind === 'rateLimiter' || n.kind === 'gateway' ? n.config.kindConfig?.limitPerSecond : undefined;
    if (limit !== undefined && admitted > limit) {
      rejected = admitted - limit;
      admitted = limit;
    }
    if (n.kind === 'circuitBreaker') {
      this.updateBreaker(n, s);
      const share = s.breaker === 'closed' ? 1 : s.breaker === 'half' ? 0.1 : 0;
      rejected += admitted * (1 - share);
      admitted *= share;
    }

    // Some nodes spend more than one unit of capacity per request.
    let units = 1;
    let utilisation = capacity > 0 ? admitted / capacity : 0;
    if (n.kind === 'sqlDb' && capacity > 0 && admitted > 0) {
      const r = admitted * s.readShare;
      const w = admitted - r;
      // Writes stay on the primary; replicas only share the reads.
      utilisation = Math.max((3 * w) / per, (r + 3 * w) / capacity);
      units = (utilisation * capacity) / admitted;
    }
    const skew = n.kind === 'nosqlDb' ? (n.config.kindConfig?.skew ?? 0) : 0;
    if (skew > 0 && capacity > 0 && admitted > 0) {
      utilisation = (admitted * skew + (admitted * (1 - skew)) / s.running) / per;
      units = (utilisation * capacity) / admitted;
    }

    const arrivalUnits = admitted * units;
    const servedUnits = Math.min(capacity, arrivalUnits + s.queue / DT);
    s.queue = Math.max(0, s.queue + (arrivalUnits - servedUnits) * DT);
    let droppedUnits = 0;
    const room = this.queueRoom(n, s);
    if (s.queue > room) {
      droppedUnits += (s.queue - room) / DT;
      s.queue = room;
    }
    const inTime = (capacity * n.config.timeoutMs) / 1000;
    if (capacity > 0 && s.queue > inTime) {
      droppedUnits += (s.queue - inTime) / DT;
      s.queue = inTime;
    }

    let served = servedUnits / units;
    let dropped = droppedUnits / units + rejected;

    const jitter = this.noise ? 1 + (this.rng() - 0.5) * 0.16 : 1;
    const nothing = capacity === 0;
    const rho = nothing ? 0 : arrivalUnits / capacity;
    let latency = nothing ? 0 : n.config.baseLatencyMs * this.slowNow(s) * latencyMultiplier(Math.max(rho, utilisation));
    // Too slow to answer in time counts as an error.
    if (latency > n.config.timeoutMs && n.config.timeoutMs > 0) {
      dropped += served;
      served = 0;
      latency = n.config.timeoutMs;
    }
    if (!nothing) latency += (s.queue / capacity) * 1000;
    if (n.kind === 'serverless' && s.starting.length) latency += 400 * (s.starting.length / (s.running + s.starting.length));

    const flaky = n.config.kindConfig?.flakiness ?? 0;
    if (flaky > 0 && served > 0) {
      const failed = served * Math.min(1, flaky * (this.noise ? this.rng() * 2 : 1));
      served -= failed;
      dropped += failed;
    }

    s.served = served;
    s.dropped = dropped;
    s.err = arrival > 0 ? Math.min(1, dropped / arrival) : 0;
    s.util = capacity > 0 ? utilisation : arrival > 0 || (down && n.kind !== 'serverless') ? 2 : 0;
    s.latency = latency * jitter;

    let out = flow(served * s.readShare, served * (1 - s.readShare));
    if (CACHES.includes(n.kind)) {
      const target = n.config.kindConfig?.hitRate ?? (n.kind === 'cdn' ? 0.9 : 0.8);
      const warmup = n.config.kindConfig?.warmupSeconds ?? 20;
      const warm = s.wipedAt === null ? 1 : Math.min(1, (this.tick - s.wipedAt) / TICKS_PER_SECOND / Math.max(0.1, warmup));
      if (warm >= 1) s.wipedAt = null;
      const wobble = this.noise ? (this.rng() - 0.5) * 0.04 : 0;
      s.hit = Math.max(0, Math.min(1, target * warm + wobble * warm));
      out = flow(out.r * (1 - s.hit), out.w);
    }
    this.distribute(n, s, out, add);
  }

  private queueRoom(n: GraphNode, s: State) {
    if (EXTERNAL.includes(n.kind) || n.kind === 'rateLimiter' || n.kind === 'circuitBreaker') return 0;
    if (this.isDown(n, s)) return 0;
    const copies = n.kind === 'serverless' ? Math.max(1, s.running + s.starting.length) : s.running;
    return n.config.queueLimit * copies;
  }

  /** Accepts quickly; consumers pull at their own pace. */
  private processQueue(n: GraphNode, s: State, incoming: Flow, capacity: number, add: (id: string, f: Flow) => void) {
    const arrival = total(incoming);
    const accepted = Math.min(arrival, capacity);
    s.queue += accepted * DT;
    let dropped = arrival - accepted;

    const consumers = (this.outgoing.get(n.id) ?? []).filter((e) => !this.cut.has(e.id));
    const spare = consumers.map((e) => {
      const c = this.byId.get(e.target)!;
      const cs = this.state.get(e.target)!;
      const others = Math.max(0, cs.arrival - total(this.edgeFlow.get(e.id) ?? flow()));
      return Math.max(0, this.capacityOf(c, cs) * 0.95 - others);
    });
    const room = spare.reduce((a, b) => a + b, 0);
    const pulled = capacity > 0 ? Math.min(s.queue / DT, room) : 0;
    s.queue = Math.max(0, s.queue - pulled * DT);
    const max = n.config.queueLimit * Math.max(1, s.running);
    if (s.queue > max) {
      dropped += (s.queue - max) / DT;
      s.queue = max;
    }

    s.served = accepted;
    s.dropped = dropped;
    s.err = arrival > 0 ? Math.min(1, dropped / arrival) : 0;
    s.util = capacity > 0 ? arrival / capacity : arrival > 0 ? 2 : 0;
    s.latency = capacity > 0 ? n.config.baseLatencyMs * this.slowNow(s) * latencyMultiplier(s.util) : 0;
    s.out = flow(pulled * s.readShare, pulled * (1 - s.readShare));

    consumers.forEach((e, i) => {
      const part = room > 0 ? spare[i]! / room : 0;
      this.send(e, flow(s.out.r * part, s.out.w * part), add);
    });
  }

  private updateBreaker(n: GraphNode, s: State) {
    const tripAt = n.config.kindConfig?.tripAt ?? 0.5;
    const openFor = (n.config.kindConfig?.openSeconds ?? 10) * TICKS_PER_SECOND;
    const children = (this.outgoing.get(n.id) ?? []).map((e) => this.state.get(e.target)!);
    const busy = children.filter((c) => c.arrival > 0);
    if (s.breaker !== 'open' && busy.length) {
      s.breakerSamples.push(busy.reduce((a, c) => a + c.err, 0) / busy.length);
      if (s.breakerSamples.length > 50) s.breakerSamples.shift();
    }
    const window = s.breakerSamples.slice(s.breaker === 'half' ? -30 : -50);
    const rate = window.length ? window.reduce((a, b) => a + b, 0) / window.length : 0;
    const to = (state: BreakerState, text: string) => {
      s.breaker = state;
      s.breakerSince = this.tick;
      s.breakerSamples = [];
      s.breakerHot = 0;
      this.emit('breaker', `${this.label(n.id)} ${text}`, n.id);
    };
    if (s.breaker === 'closed') {
      s.breakerHot = rate >= tripAt && window.length ? s.breakerHot + 1 : 0;
      if (s.breakerHot >= 30) to('open', 'opened: calls now fail fast');
    } else if (s.breaker === 'open') {
      if (this.tick - s.breakerSince >= openFor) to('half', 'is letting a few calls through');
    } else if (this.tick - s.breakerSince >= 30) {
      if (rate < 0.2) to('closed', 'closed again');
      else to('open', 'opened again');
    }
  }

  /** Splits traffic over the outgoing links by weight. */
  private distribute(n: GraphNode, s: State, out: Flow, add: (id: string, f: Flow) => void) {
    s.out = out;
    let edges = this.outgoing.get(n.id) ?? [];
    if (BALANCERS.includes(n.kind)) {
      // Health checks take 3 seconds to stop sending to a dead target.
      const alive = edges.filter((e) => {
        const t = this.state.get(e.target)!;
        return t.downSince === null || this.tick - t.downSince < HEALTH_CHECK_TICKS;
      });
      for (const e of edges) if (!alive.includes(e)) this.send(e, flow(), add);
      if (alive.length) edges = alive;
    }
    const sum = edges.reduce((a, e) => a + (e.weight ?? 1), 0);
    let lost = 0;
    for (const e of edges) {
      const part = sum > 0 ? (e.weight ?? 1) / sum : 0;
      const f = flow(out.r * part, out.w * part);
      if (this.cut.has(e.id)) {
        lost += total(f);
        this.edgeFlow.set(e.id, flow());
        this.edgeState.set(e.id, { rate: 0, blocked: true, cacheHitRate: 0, droppedRate: total(f) });
      } else this.send(e, f, add);
    }
    if (lost > 0 && n.kind !== 'users') {
      s.dropped += lost;
      s.err = s.arrival > 0 ? Math.min(1, s.dropped / s.arrival) : 0;
    }
  }

  private send(e: GraphEdge, f: Flow, add: (id: string, f: Flow) => void) {
    this.edgeFlow.set(e.id, f);
    this.edgeState.set(e.id, { rate: total(f), blocked: false, cacheHitRate: 0, droppedRate: 0 });
    if (!this.back.has(e.id)) add(e.target, f);
  }

  /** Walks back from the leaves to get end to end success and latency. */
  private paths() {
    for (let i = this.order.length - 1; i >= 0; i--) {
      const id = this.order[i]!;
      const n = this.byId.get(id)!;
      const s = this.state.get(id)!;
      const edges = (this.outgoing.get(id) ?? []).filter((e) => !this.back.has(e.id) && !this.cut.has(e.id));
      const flows = edges.map((e) => total(this.edgeFlow.get(e.id) ?? flow()));
      const sum = flows.reduce((a, b) => a + b, 0);
      let childSuccess = 0;
      let childLatency = 0;
      edges.forEach((e, k) => {
        const child = this.state.get(e.target)!;
        const share = sum > 0 ? flows[k]! / sum : 1 / edges.length;
        childSuccess += share * child.success;
        childLatency += share * ((e.latencyMs ?? EDGE_LATENCY_MS) + child.pathLatency);
      });
      // How much of what this node serves waits on something further down.
      const waits = QUEUES.includes(n.kind) || !edges.length ? 0 : CACHES.includes(n.kind) && s.served > 0 ? Math.min(1, total(s.out) / s.served) : 1;
      if (n.kind === 'users') {
        const linked = (this.outgoing.get(id) ?? []).length > 0;
        const lost = (this.outgoing.get(id) ?? []).some((e) => this.cut.has(e.id));
        s.success = !linked ? 0 : edges.length ? childSuccess * (lost ? sum / Math.max(sum, s.arrival) : 1) : 0;
        s.pathLatency = childLatency;
      } else {
        s.success = (1 - s.err) * (1 - waits + waits * childSuccess);
        s.pathLatency = s.latency + waits * childLatency;
      }
    }
    // Cache hits are drawn bouncing back along the links into the cache.
    for (const e of this.edges) {
      const target = this.state.get(e.target)!;
      const state = this.edgeState.get(e.id);
      if (!state) continue;
      if (target.hit > 0 && target.arrival > 0) state.cacheHitRate = state.rate * target.hit * target.readShare;
      state.droppedRate += target.arrival > 0 ? state.rate * target.err : 0;
      state.blocked ||= state.rate > 0 && target.capacity === 0;
    }
  }

  private queueRetries(direct: Map<string, Flow>) {
    for (const [id, first] of direct) {
      const n = this.byId.get(id)!;
      const s = this.state.get(id)!;
      const policy = n.config.retries;
      const byAttempt = [first, ...s.retries];
      s.retries = [];
      const base = total(first);
      if (base > 0) s.stats.peakAmplification = Math.max(s.stats.peakAmplification, s.arrival / base);
      if (!policy?.enabled) {
        s.delayed = [];
        continue;
      }
      const failing = 1 - s.success;
      for (let attempt = 0; attempt < policy.maxAttempts - 1; attempt++) {
        const from = byAttempt[attempt];
        if (!from) break;
        const retry = flow(from.r * failing * policy.retryShare, from.w * failing * policy.retryShare);
        if (policy.backoff) {
          // Spread over the next 3 seconds instead of landing all at once.
          const ring = (s.delayed[attempt] ??= []);
          for (let i = 0; i < 30; i++) {
            ring[i] ??= flow();
            ring[i]!.r += retry.r / 30;
            ring[i]!.w += retry.w / 30;
          }
        } else s.retries[attempt] = retry;
      }
    }
  }

  private autoscale() {
    for (const n of this.nodes) {
      const rules = n.config.autoscaling;
      const s = this.state.get(n.id)!;
      if (n.kind === 'users' || !rules.enabled || s.killedUntil !== null || this.tick < s.resizingUntil) continue;
      s.scaleUtil = s.scaleUtil < 0 ? s.util : s.scaleUtil + (s.util - s.scaleUtil) * (DT / 2);
      const u = s.scaleUtil;
      const all = s.running + s.starting.length;

      if (n.kind === 'serverless') {
        const wanted = Math.min(n.config.maxInstances, Math.ceil(s.arrival / Math.max(1, this.perInstance(n, s) * rules.scaleUpAt)));
        if (wanted > all) {
          const ready = this.tick + Math.round(rules.startupSeconds * TICKS_PER_SECOND);
          for (let i = all; i < wanted; i++) s.starting.push(ready);
          this.emit('scaleUp', `${this.label(n.id)} is starting ${wanted - all} instances`, n.id, all, wanted);
          s.cooldown = rules.cooldownSeconds * TICKS_PER_SECOND;
          continue;
        }
      }

      const high = u >= rules.scaleUpAt - 1e-9;
      s.above = high ? s.above + 1 : 0;
      s.below = u <= rules.scaleDownAt ? s.below + 1 : 0;
      if (high && s.crossedAt === null && all < n.config.maxInstances) s.crossedAt = this.tick;
      if (!high && !s.starting.length) s.crossedAt = null;
      if (s.cooldown > 0) {
        s.cooldown--;
        continue;
      }
      const sustain = rules.sustainSeconds * TICKS_PER_SECOND;
      if (s.above >= sustain && all < n.config.maxInstances && n.kind !== 'serverless') {
        const add = Math.min(rules.step, n.config.maxInstances - all);
        const ready = this.tick + Math.round(rules.startupSeconds * TICKS_PER_SECOND);
        for (let i = 0; i < add; i++) s.starting.push(ready);
        s.cooldown = rules.cooldownSeconds * TICKS_PER_SECOND;
        s.above = 0;
        this.emit('scaleUp', `${this.label(n.id)} is adding ${add}: ${all} to ${all + add}`, n.id, all, all + add);
      } else if (s.below >= sustain * 3 && s.running > n.config.minInstances) {
        const remove = Math.min(rules.step, s.running - n.config.minInstances);
        s.running -= remove;
        s.cooldown = rules.cooldownSeconds * TICKS_PER_SECOND;
        s.below = 0;
        this.emit('scaleDown', `${this.label(n.id)} removed ${remove}: ${all} to ${all - remove}`, n.id, all, all - remove);
      }
    }
  }

  private observe(offered: number) {
    const reached = this.reachable();
    for (const n of this.nodes) {
      const s = this.state.get(n.id)!;
      const users = n.kind === 'users';
      const down = !users && (this.isDown(n, s) || (n.kind === 'serverless' && s.running === 0 && s.arrival > 0));
      if (down) s.downSince ??= this.tick;
      else s.downSince = null;

      s.utilSmooth = s.utilSmooth < 0 ? s.util : s.utilSmooth + (s.util - s.utilSmooth) * DT;
      s.errSmooth = this.tick === 0 ? s.err : s.errSmooth + (s.err - s.errSmooth) * DT;

      const room = n.config.queueLimit * s.running;
      const next: Health = users
        ? offered > 0 ? 'healthy' : 'idle'
        : down ? 'down'
        : s.errSmooth > 0.05 || s.utilSmooth >= 0.999 ? 'overloaded'
        : s.utilSmooth >= 0.75 || (room > 0 && s.queue > room * 0.4) ? 'strained'
        : s.arrival > 0 ? 'healthy' : 'idle';
      // A state must hold for a second before the ring changes.
      if (next !== s.pending) {
        s.pending = next;
        s.pendingSince = this.tick;
      }
      // Going down and coming back are both shown at once; only the finer states wait.
      if (this.tick === 0 || next === 'down' || s.health === 'down' || this.tick - s.pendingSince >= 10) s.health = next;

      const st = s.stats;
      st.reached = reached.has(n.id);
      if (!users) {
        if (!down) st.peakUtilisation = Math.max(st.peakUtilisation, s.utilSmooth);
        st.peakErrorRate = Math.max(st.peakErrorRate, s.errSmooth);
        st.peakLatencyMs = Math.max(st.peakLatencyMs, s.latency);
      }
      if (s.health === 'overloaded') {
        st.firstOverloadedAt ??= this.time;
        st.overloadedSeconds += DT;
      }
      if (s.downSince !== null) st.longestDownSeconds = Math.max(st.longestDownSeconds, (this.tick - s.downSince + 1) / TICKS_PER_SECOND);
      if (QUEUES.includes(n.kind) && s.queue > 1) {
        s.queueRisingSince ??= this.tick;
        st.queueGrowSeconds = Math.max(st.queueGrowSeconds, (this.tick - s.queueRisingSince) / TICKS_PER_SECOND);
      } else s.queueRisingSince = null;
    }
  }

  private reachable() {
    const seen = new Set<string>();
    const queue = this.nodes.filter((n) => n.kind === 'users').map((n) => n.id);
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const e of this.outgoing.get(id) ?? []) queue.push(e.target);
    }
    return seen;
  }

  private account(users: number, offered: number) {
    let success = 0;
    let latency = 0;
    for (const n of this.nodes) {
      if (n.kind !== 'users') continue;
      const s = this.state.get(n.id)!;
      success += s.arrival * s.success;
      latency += s.arrival * s.pathLatency;
    }
    const failed = Math.max(0, offered - success);
    this.offeredSum += offered * DT;
    this.failedSum += failed * DT;
    this.latencySum += latency * DT;
    this.now = { users, offered, dropped: offered > 0 ? (failed / offered) * 100 : 0, p95: offered > 0 ? (latency / offered) * 1.6 : 0 };
  }

  // ---------- results ----------

  snapshot(): Snapshot {
    const nodes: Record<string, NodeMetrics> = {};
    let pods = 0;
    for (const n of this.nodes) {
      const s = this.state.get(n.id)!;
      if (n.kind !== 'users') pods += s.running;
      const room = n.config.queueLimit * Math.max(1, s.running);
      nodes[n.id] = {
        nodeId: n.id,
        instancesRunning: s.killedUntil !== null ? 0 : s.running,
        instancesStarting: s.starting.length,
        arrivalRate: s.arrival,
        servedRate: s.served,
        droppedRate: s.dropped,
        queueDepth: s.queue,
        queueFill: room > 0 ? Math.min(1, s.queue / room) : 0,
        utilisation: s.utilSmooth < 0 ? 0 : s.utilSmooth,
        latencyMs: s.latency,
        errorRate: s.errSmooth,
        health: s.health,
        verticalSteps: s.verticalSteps,
        ...(CACHES.includes(n.kind) ? { hitRate: s.hit } : {}),
        ...(n.kind === 'circuitBreaker' ? { breaker: s.breaker } : {}),
        ...(this.tick < s.resizingUntil ? { resizing: true } : {}),
        ...(this.restartingIn(s) !== undefined ? { restartingIn: this.restartingIn(s) } : {}),
        ...(s.slow > 1 ? { slow: s.slow } : {}),
        ...(s.wipedAt !== null ? { warming: true } : {}),
        ...(n.config.capacityPerInstance * 1.5 ** (s.verticalSteps + 1) > (n.config.kindConfig?.maxCapacity ?? n.config.capacityPerInstance * 4) * 1.001 ? { largest: true } : {}),
      };
    }
    return {
      t: this.time,
      durationSeconds: this.scenario.traffic.durationSeconds,
      nodes,
      edges: Object.fromEntries(this.edgeState),
      totals: { users: this.now.users, offeredRps: this.now.offered, droppedPercent: this.now.dropped, p95LatencyMs: this.now.p95, pods },
    };
  }

  stats(): NodeStats[] {
    return this.nodes.map((n) => this.state.get(n.id)!.stats);
  }

  /** True when the users cannot reach any end of the design without this node. */
  private isCritical(skip: string): boolean {
    const leaves = this.nodes.filter((n) => !this.outgoing.get(n.id)!.length).map((n) => n.id);
    const seen = new Set<string>([skip]);
    const queue = this.nodes.filter((n) => n.kind === 'users').map((n) => n.id);
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const e of this.outgoing.get(id) ?? []) queue.push(e.target);
    }
    return !leaves.some((l) => l !== skip && seen.has(l));
  }

  singlePointsOfFailure(): string[] {
    const managed: NodeKind[] = ['users', 'cdn', 'objectStore'];
    return this.nodes
      .filter((n) => !managed.includes(n.kind))
      .filter((n) => {
        const st = this.state.get(n.id)!.stats;
        return st.reached && st.peakInstances <= 1;
      })
      .map((n) => n.id);
  }

  /** The earliest node to overload; ties go to the busier one. */
  private bottleneck(degraded: boolean): string | undefined {
    const stats = this.stats().filter((s) => s.kind !== 'users');
    const over = stats
      .filter((s) => s.firstOverloadedAt !== undefined)
      .sort((a, b) => a.firstOverloadedAt! - b.firstOverloadedAt! || b.peakUtilisation - a.peakUtilisation);
    if (over.length) return over[0]!.nodeId;
    return degraded ? stats.sort((a, b) => b.peakUtilisation - a.peakUtilisation)[0]?.nodeId : undefined;
  }

  summary(): RunSummary {
    const dropped = this.offeredSum > 0 ? (this.failedSum / this.offeredSum) * 100 : 0;
    const p95 = this.offeredSum > 0 ? (this.latencySum / this.offeredSum) * 1.6 : 0;
    const stats = this.stats();
    const failed = dropped >= 10 || stats.some((s) => s.longestDownSeconds >= 10 && this.isCritical(s.nodeId));
    const degraded = dropped >= 1 || p95 > 1000 || stats.some((s) => s.overloadedSeconds >= 5);
    const verdict = failed ? 'failed' : degraded ? 'degraded' : 'healthy';
    const firstBad = this.events.find((e) => e.type === 'fail' && e.nodeId);
    const over = stats.filter((s) => s.firstOverloadedAt !== undefined).sort((a, b) => a.firstOverloadedAt! - b.firstOverloadedAt!)[0];
    const first =
      over && (!firstBad || over.firstOverloadedAt! <= firstBad.atSecond)
        ? { nodeId: over.nodeId, atSecond: over.firstOverloadedAt! }
        : firstBad ? { nodeId: firstBad.nodeId!, atSecond: firstBad.atSecond } : undefined;
    const bottleneck = this.bottleneck(verdict !== 'healthy');
    return {
      verdict,
      durationSeconds: this.time,
      totalRequests: Math.round(this.offeredSum),
      droppedPercent: Math.min(100, Math.round(dropped * 100) / 100),
      p95LatencyMs: Math.round(p95),
      ...(first ? { firstFailure: first } : {}),
      ...(bottleneck ? { bottleneckNodeId: bottleneck } : {}),
      peakUtilisation: Object.fromEntries(stats.filter((s) => s.kind !== 'users').map((s) => [s.nodeId, Math.round(s.peakUtilisation * 1000) / 1000])),
      scalingEvents: this.events
        .filter((e) => (e.type === 'scaleUp' || e.type === 'scaleDown') && e.from !== undefined)
        .slice(0, 500)
        .map((e) => ({ nodeId: e.nodeId!, atSecond: e.atSecond, from: e.from!, to: e.to! })),
      singlePointsOfFailure: this.singlePointsOfFailure(),
    };
  }
}
