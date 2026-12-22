/** Runs the engine off the main thread. Messages are plain JSON. */
import type { Graph } from '../../shared/graph';
import type { ScenarioConfig } from '../../shared/scenario';
import { Simulation } from './engine';
import { findHints } from './hints';
import type { Action } from './types';

export type ToWorker =
  | { type: 'start'; graph: Graph; scenario: ScenarioConfig; speed: number; runId: number; loop?: boolean }
  | { type: 'pause' | 'resume' | 'stop' }
  | { type: 'speed'; speed: number }
  | { type: 'graph'; graph: Graph }
  | { type: 'inject'; action: Action }
  | { type: 'seek'; t: number };

let sim: Simulation | null = null;
let graph: Graph;
let scenario: ScenarioConfig;
let speed = 1;
let runId = 0;
let loop = false;
let timer: ReturnType<typeof setInterval> | undefined;
let carry = 0;
let last = 0;
let sent = 0;
let finished = false;
/** Manual actions, kept so a replay includes them. */
let log: { tick: number; action: Action }[] = [];

function post() {
  if (!sim) return;
  self.postMessage({ type: 'snapshot', runId, snapshot: sim.snapshot(), events: sim.events.slice(sent) });
  sent = sim.events.length;
}

function advance() {
  if (!sim) return;
  if (sim.done) {
    if (loop) {
      begin();
      return;
    }
    stopTimer();
    post();
    // Scrubbing back and forth must not record the same run twice.
    if (!finished) {
      finished = true;
      const summary = sim.summary();
      self.postMessage({ type: 'finished', runId, summary, hints: findHints(graph, { summary, stats: sim.stats() }), graph });
    }
    return;
  }
  for (const entry of log) if (entry.tick === sim.tick) sim.apply(entry.action);
  sim.step();
}

function frame() {
  try {
    const now = performance.now();
    carry += (Math.min(250, now - last) / 100) * speed;
    last = now;
    const ticks = Math.floor(carry);
    carry -= ticks;
    for (let i = 0; i < ticks && timer !== undefined; i++) advance();
    if (ticks && timer !== undefined) post();
  } catch (error) {
    stopTimer();
    self.postMessage({ type: 'error', runId, message: error instanceof Error ? error.message : 'The simulation stopped.' });
  }
}

function startTimer() {
  stopTimer();
  last = performance.now();
  timer = setInterval(frame, 33);
}
function stopTimer() {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
}

function begin() {
  sim = new Simulation(graph, scenario);
  sent = 0;
  carry = 0;
  self.postMessage({ type: 'reset', runId });
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    switch (message.type) {
      case 'start':
        ({ graph, scenario, speed, runId } = message);
        loop = !!message.loop;
        log = [];
        finished = false;
        begin();
        startTimer();
        break;
      case 'pause':
        stopTimer();
        post();
        break;
      case 'resume':
        if (sim && !sim.done) startTimer();
        break;
      case 'stop':
        stopTimer();
        sim = null;
        break;
      case 'speed':
        speed = message.speed;
        break;
      case 'graph':
        graph = message.graph;
        sim?.setGraph(graph);
        if (timer === undefined) post();
        break;
      case 'inject':
        if (!sim || sim.done) break;
        log.push({ tick: sim.tick, action: message.action });
        sim.apply(message.action);
        post();
        break;
      case 'seek': {
        if (!sim) break;
        stopTimer();
        const target = Math.round(message.t * 10);
        sim = new Simulation(graph, scenario);
        sent = 0;
        self.postMessage({ type: 'reset', runId });
        // Send a point each second so the charts are rebuilt up to here.
        while (sim.tick < target && !sim.done) {
          for (const entry of log) if (entry.tick === sim.tick) sim.apply(entry.action);
          sim.step();
          if (sim.tick % 10 === 0) post();
        }
        post();
        break;
      }
    }
  } catch (error) {
    stopTimer();
    self.postMessage({ type: 'error', runId, message: error instanceof Error ? error.message : 'The simulation stopped.' });
  }
};
