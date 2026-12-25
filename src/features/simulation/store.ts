/** Run status and live metrics, fed by the worker. */
import { create } from 'zustand';
import type { Graph } from '../../shared/graph';
import type { RunSummary } from '../../shared/run';
import type { ScenarioConfig } from '../../shared/scenario';
import type { Hint } from './hints';
import type { Action, EngineEvent, Snapshot } from './types';
import type { ToWorker } from './worker';
import type { Traffic } from './traffic';

export interface Point {
  t: number;
  users: number;
  rps: number;
  dropped: number;
  p95: number;
  pods: number;
  util: Record<string, number>;
}

export interface Finished {
  runId: number;
  summary: RunSummary;
  hints: Hint[];
  graph: Graph;
  scenario: ScenarioConfig;
  scenarioId: string | null;
}

export interface ScenarioChoice {
  id: string;
  title: string;
  story: string;
  question: string;
  config: ScenarioConfig;
}

export const DEFAULT_TRAFFIC: Traffic = { kind: 'steady', durationSeconds: 60, peakUsers: 1000, requestsPerUserPerSec: 0.2, readRatio: 0.8 };

export type Status = 'idle' | 'running' | 'paused' | 'finished' | 'error';

interface SimState {
  status: Status;
  speed: number;
  traffic: Traffic;
  scenario: ScenarioChoice | null;
  snapshot: Snapshot | null;
  history: Point[];
  events: EngineEvent[];
  result: Finished | null;
  error: string | null;
  /** The traffic the current run started with, to tell when the settings have moved on. */
  runTraffic: Traffic | null;
  /** The latest run this person started, so collaborators can be offered it. */
  started: { title: string; config: ScenarioConfig; share: boolean } | null;
  setTraffic: (patch: Partial<Traffic>) => void;
  chooseScenario: (scenario: ScenarioChoice | null) => void;
}

export const useSim = create<SimState>((set) => ({
  status: 'idle',
  speed: 1,
  traffic: DEFAULT_TRAFFIC,
  scenario: null,
  snapshot: null,
  history: [],
  events: [],
  result: null,
  error: null,
  runTraffic: null,
  started: null,
  setTraffic: (patch) =>
    set((s) => {
      const traffic = { ...s.traffic, ...patch };
      // A drawn curve is stored in users, so it has to grow and shrink with the peak.
      if (patch.peakUsers !== undefined && !patch.points && traffic.points && s.traffic.peakUsers > 0) {
        const ratio = patch.peakUsers / s.traffic.peakUsers;
        traffic.points = traffic.points.map((p) => ({ ...p, users: Math.round(p.users * ratio) }));
      }
      return { traffic, scenario: null };
    }),
  chooseScenario: (scenario) => set((s) => ({ scenario, traffic: scenario ? scenario.config.traffic : s.traffic })),
}));

let worker: Worker | null = null;
let currentRun = 0;
let running: { scenario: ScenarioConfig; scenarioId: string | null } | null = null;
let hiddenPause = false;

const send = (message: ToWorker) => worker?.postMessage(message);

function spawn() {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => {
    if (data.runId !== currentRun) return;
    if (data.type === 'reset') useSim.setState({ history: [], events: [] });
    if (data.type === 'snapshot') {
      const snapshot: Snapshot = data.snapshot;
      useSim.setState((s) => {
        const lastT = s.history.at(-1)?.t ?? -1;
        const point = snapshot.t - lastT >= 1 || snapshot.t >= snapshot.durationSeconds
          ? {
              t: snapshot.t, users: snapshot.totals.users, rps: snapshot.totals.offeredRps, dropped: snapshot.totals.droppedPercent,
              p95: snapshot.totals.p95LatencyMs, pods: snapshot.totals.pods,
              util: Object.fromEntries(Object.values(snapshot.nodes).map((n) => [n.nodeId, n.utilisation])),
            }
          : null;
        return {
          snapshot,
          history: point ? [...s.history, point] : s.history,
          events: data.events.length ? [...s.events, ...data.events] : s.events,
        };
      });
    }
    if (data.type === 'finished' && running) {
      useSim.setState({ status: 'finished', result: { runId: data.runId, summary: data.summary, hints: data.hints, graph: data.graph, ...running } });
    }
    if (data.type === 'error') useSim.setState({ status: 'error', error: data.message });
  };
  w.onerror = (e) => {
    useSim.setState({ status: 'error', error: e.message || 'The simulation worker crashed.' });
    w.terminate();
    worker = null;
  };
  return w;
}

export const sim = {
  start(graph: Graph, options: { loop?: boolean; config?: ScenarioConfig; quiet?: boolean } = {}) {
    const { traffic, scenario, speed } = useSim.getState();
    const config: ScenarioConfig = options.config ?? {
      traffic,
      failures: scenario?.config.failures ?? [],
      seed: scenario?.config.seed ?? 1,
    };
    worker ??= spawn();
    currentRun++;
    // Built-in scenarios used offline have ids the server does not know.
    running = { scenario: config, scenarioId: scenario && /^[0-9a-f-]{36}$/.test(scenario.id) ? scenario.id : null };
    useSim.setState({ started: { title: scenario?.title ?? 'a run', config, share: !options.quiet && !options.loop }, status: 'running', runTraffic: traffic, result: null, error: null, snapshot: null, history: [], events: [] });
    send({ type: 'start', graph, scenario: config, speed, runId: currentRun, loop: options.loop });
  },
  pause() {
    send({ type: 'pause' });
    useSim.setState({ status: 'paused' });
  },
  resume() {
    send({ type: 'resume' });
    useSim.setState({ status: 'running' });
  },
  reset() {
    send({ type: 'stop' });
    currentRun++;
    running = null;
    useSim.setState({ status: 'idle', snapshot: null, history: [], events: [], result: null, error: null });
  },
  setSpeed(speed: number) {
    useSim.setState({ speed });
    send({ type: 'speed', speed });
  },
  setGraph(graph: Graph) {
    if (useSim.getState().status !== 'idle') send({ type: 'graph', graph });
  },
  inject(action: Action) {
    send({ type: 'inject', action });
  },
  /** Replays the run up to second t using the same seed, then pauses there. */
  seek(t: number) {
    if (useSim.getState().status === 'idle') return;
    send({ type: 'seek', t });
    useSim.setState({ status: 'paused' });
  },
};

// A hidden tab would distort a run, so it pauses and carries on when you return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    const { status } = useSim.getState();
    if (document.hidden && status === 'running') {
      hiddenPause = true;
      sim.pause();
    } else if (!document.hidden && hiddenPause) {
      hiddenPause = false;
      if (useSim.getState().status === 'paused') sim.resume();
    }
  });
}

/** A hand-drawn traffic curve is stretched or squeezed to the new length. */
export function setRunLength(seconds: number) {
  const { traffic, setTraffic } = useSim.getState();
  setTraffic({ durationSeconds: seconds, points: traffic.points?.map((p) => ({ ...p, t: (p.t / traffic.durationSeconds) * seconds })) });
}
