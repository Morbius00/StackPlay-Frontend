/** Stacky at work: asks for a plan, then builds it on the canvas one visible step at a time. */
import { create } from 'zustand';
import { api, messageOf } from '../../lib/api';
import { toast } from '../../lib/toast';
import { useUi } from '../../lib/ui';
import type { Graph, GraphNode } from '../../shared/graph';
import { LIMITS } from '../../shared/limits';
import { newNode } from '../canvas/catalog';
import { NODE } from '../canvas/geometry';
import { useCanvas } from '../canvas/store';
import { sim, useSim } from '../simulation/store';
import { layout, tidyGroups } from './layout';
import type { BuildStep, Plan } from './types';

type Pt = { x: number; y: number };
export type Box = { x: number; y: number; width: number; height: number };

interface StackyState {
  status: 'idle' | 'thinking' | 'building' | 'done' | 'error';
  /** The prompt panel on a canvas that already has components. */
  open: boolean;
  say: string;
  note: string;
  step: number;
  total: number;
  cursor: Pt | null;
  pressing: boolean;
  /** Where the link being drawn starts. It ends at the cursor. */
  wireFrom: Pt | null;
  /** A request waiting for its new design to open. */
  pending: { id: string; prompt: string } | null;
  /** How fast Stacky works. 1 is the everyday pace; 2 is twice that. */
  speed: 1 | 2;
}

export const useStacky = create<StackyState>(() => ({
  status: 'idle', open: false, say: '', note: '', step: 0, total: 0, cursor: null, pressing: false, wireFrom: null, pending: null, speed: 1,
}));

/** How much longer than the bare animation each move takes at 1x. */
const SLOW = 1.4;

export const busy = () => ['thinking', 'building'].includes(useStacky.getState().status);

/** Set by the canvas, which owns the view. */
export const stage: { mounted: number; fit: (box: Box) => void; centre: () => Pt } = {
  mounted: 0, fit: () => {}, centre: () => ({ x: 0, y: 0 }),
};

let run = 0;
const quiet = { cursor: null, pressing: false, wireFrom: null, say: '' };

export function stopStacky() {
  run++;
  useCanvas.setState({ highlight: null });
  useStacky.setState({ ...quiet, status: 'idle', note: '' });
}

class Stopped extends Error {}

function boxAround(points: Pt[]): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs) - 60;
  const y = Math.min(...ys) - 110;
  const width = Math.max(...xs) + NODE + 60 - x;
  const height = Math.max(...ys) + NODE + 170 - y;
  // A small design is not blown up to fill the screen.
  const w = Math.max(width, 900);
  const h = Math.max(height, 620);
  return { x: x - (w - width) / 2, y: y - (h - height) / 2, width: w, height: h };
}

export async function askStacky(prompt: string) {
  const token = ++run;
  const loads = useCanvas.getState().loads;
  const alive = () => token === run && stage.mounted > 0 && useCanvas.getState().loads === loads && !useCanvas.getState().readOnly;
  const check = () => {
    if (!alive()) throw new Stopped();
  };
  // Waits for a frame, so nothing is built while the tab is hidden and unwatched.
  const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
  /** Runs for `ms` of 1x time, telling `step` how far along it is. The speed can be changed part way. */
  const tween = async (ms: number, step?: (t: number) => void) => {
    let done = 0;
    let last = performance.now();
    while (done < ms * SLOW) {
      await frame();
      check();
      const now = performance.now();
      // A long gap means the tab was away, so it does not count.
      done += Math.min(100, now - last) * useStacky.getState().speed;
      last = now;
      step?.(Math.min(1, done / (ms * SLOW)));
    }
  };
  const wait = (ms: number) => tween(ms);
  const moveTo = async (to: Pt, ms = 520) => {
    const from = useStacky.getState().cursor ?? stage.centre();
    // With motion reduced the pointer jumps instead of gliding. The steps still take their time.
    if (useUi.getState().motion === 'reduced' || useUi.getState().systemReduced) {
      useStacky.setState({ cursor: to });
      return wait(ms);
    }
    await tween(ms, (t) => {
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      useStacky.setState({ cursor: { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e } });
    });
  };
  const press = async () => {
    useStacky.setState({ pressing: true });
    await wait(150);
    useStacky.setState({ pressing: false });
  };

  useStacky.setState({ ...quiet, status: 'thinking', note: '', step: 0, total: 0, open: false, pending: null });
  try {
    const graph = useCanvas.getState().graph;
    const plan = await api<Plan>('/coach/build', {
      method: 'POST', timeoutMs: 90_000, slowAfterMs: 20_000,
      body: {
        prompt,
        graph: {
          nodes: graph.nodes.map((n) => ({ id: n.id, kind: n.kind, label: n.label, instances: n.config.instances, group: n.group })),
          edges: graph.edges.map((e) => ({ source: e.source, target: e.target })),
        },
      },
    });
    check();
    if (!plan.steps.length) return void useStacky.setState({ status: 'done', note: plan.reply || 'I have nothing to change.' });
    await play(plan);
  } catch (error) {
    if (error instanceof Stopped || token !== run) {
      if (token === run) stopStacky();
      return;
    }
    useCanvas.setState({ highlight: null });
    useStacky.setState({ ...quiet, status: 'error', note: messageOf(error) });
    toast(messageOf(error), 'error');
  }

  async function play(plan: Plan) {
    const start = useCanvas.getState().graph;
    const places = layout(start, plan.steps);
    const drawn = tidyGroups(start, plan.steps, places);
    const groupOf = (name?: string) => (name && drawn.has(name) ? name : undefined);
    if (useSim.getState().status !== 'idle') sim.reset();
    // One undo takes back the whole build.
    useCanvas.getState().checkpoint();
    useCanvas.setState({ panelFor: null, info: null, selected: [], selectedEdges: [] });
    stage.fit(boxAround([...start.nodes.map((n) => n.position), ...places.values()]));

    const change = (to: (g: Graph) => Graph) => useCanvas.setState((s) => ({ graph: to(s.graph), version: s.version + 1 }));
    /** Stacky's ids to the canvas's. */
    const ids = new Map(start.nodes.map((n) => [n.id, n.id]));
    const node = (ref: string) => useCanvas.getState().graph.nodes.find((n) => n.id === ids.get(ref));
    const patch = (id: string, to: (n: GraphNode) => GraphNode) => change((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === id ? to(n) : n)) }));
    const middle = (n: GraphNode) => ({ x: n.position.x + NODE / 2, y: n.position.y + NODE / 2 });
    const scale = async (ref: string, instances?: number) => {
      const n = node(ref);
      if (!n || !instances || n.kind === 'users' || n.config.instances === instances) return;
      await press();
      patch(n.id, (x) => ({ ...x, config: { ...x.config, instances, minInstances: Math.min(x.config.minInstances, instances), maxInstances: Math.max(x.config.maxInstances, instances) } }));
      useStacky.setState({ say: `${n.label}: ${instances} instance${instances === 1 ? '' : 's'}` });
      await wait(420);
    };

    useStacky.setState({ status: 'building', total: plan.steps.length, say: plan.reply, cursor: stage.centre() });
    await wait(900);

    for (const [index, s] of plan.steps.entries()) {
      const name = (ref: string) => node(ref)?.label ?? plan.steps.flatMap((x) => (x.op === 'add' && x.id === ref ? [x.label ?? x.kind] : []))[0] ?? ref;
      const fallback = s.op === 'connect' ? `Connecting ${name(s.from)} to ${name(s.to)}.` : s.op === 'disconnect' ? `Removing the link from ${name(s.from)} to ${name(s.to)}.` : '';
      useStacky.setState({ step: index + 1, say: s.say || fallback });
      if (s.op === 'add') await add(s);
      else if (s.op === 'connect') await connect(s);
      else if (s.op === 'disconnect') {
        const source = ids.get(s.from);
        const target = ids.get(s.to);
        const n = node(s.to);
        if (!n) continue;
        await moveTo(middle(n));
        await press();
        change((g) => ({ ...g, edges: g.edges.filter((e) => e.source !== source || e.target !== target) }));
      } else {
        const n = node(s.id);
        if (!n) continue;
        await moveTo(middle(n));
        useCanvas.setState({ highlight: n.id });
        if (s.op === 'remove') {
          await press();
          change((g) => ({ ...g, nodes: g.nodes.filter((x) => x.id !== n.id), edges: g.edges.filter((e) => e.source !== n.id && e.target !== n.id) }));
        } else {
          if (s.label || groupOf(s.group)) {
            await press();
            patch(n.id, (x) => ({ ...x, label: s.label || x.label, group: groupOf(s.group) ?? x.group }));
          }
          await scale(s.id, s.instances);
        }
      }
      await wait(380);
    }

    useCanvas.setState({ highlight: null });
    if (plan.users) {
      useSim.setState({ scenario: null });
      useSim.getState().setTraffic({ peakUsers: plan.users });
    }
    stage.fit(boxAround(useCanvas.getState().graph.nodes.map((n) => n.position)));
    useStacky.setState({ ...quiet, status: 'done', note: plan.done || 'Your design is ready. Press Run to try it.' });
    if (start.nodes.length) markChanges(start);

    async function add(s: Extract<BuildStep, { op: 'add' }>) {
      const at = places.get(s.id);
      const nodes = useCanvas.getState().graph.nodes;
      if (!at || nodes.length >= LIMITS.graph.maxNodes) return;
      await moveTo({ x: at.x + NODE / 2, y: at.y + NODE / 2 });
      await press();
      const made = newNode(s.kind, at.x, at.y, nodes, undefined);
      // Someone else may be editing, so the id must not collide with theirs.
      if (useCanvas.getState().shared) made.id = `${made.id}-${Math.random().toString(36).slice(2, 6)}`;
      if (s.label) made.label = s.label;
      if (groupOf(s.group)) made.group = s.group;
      ids.set(s.id, made.id);
      change((g) => ({ ...g, nodes: [...g.nodes, made] }));
      useCanvas.setState({ highlight: made.id });
      await wait(220);
      await scale(s.id, s.instances);
    }

    async function connect(s: { from: string; to: string }) {
      const a = node(s.from);
      const b = node(s.to);
      if (!a || !b) return;
      const from = { x: a.position.x + NODE, y: a.position.y + NODE / 2 };
      useCanvas.setState({ highlight: null });
      await moveTo(from, 420);
      await press();
      useStacky.setState({ wireFrom: from });
      await moveTo({ x: b.position.x, y: b.position.y + NODE / 2 }, 480);
      useStacky.setState({ wireFrom: null });
      change((g) =>
        g.edges.some((e) => e.source === a.id && e.target === b.id) || g.edges.length >= LIMITS.graph.maxEdges
          ? g
          : { ...g, edges: [...g.edges, { id: `${a.id}-${b.id}`.slice(-64), source: a.id, target: b.id }] },
      );
    }
  }
}

/** Outlines what a change added or altered, until its summary is closed. */
function markChanges(before: Graph) {
  const was = new Map(before.nodes.map((n) => [n.id, n]));
  const marks: Record<string, 'added' | 'changed'> = {};
  for (const n of useCanvas.getState().graph.nodes) {
    const old = was.get(n.id);
    if (!old) marks[n.id] = 'added';
    else if (old.label !== n.label || old.config.instances !== n.config.instances) marks[n.id] = 'changed';
  }
  useCanvas.setState({ diff: marks });
  const off = useStacky.subscribe((s) => {
    if (s.status === 'done') return;
    off();
    // A version preview has its own marks.
    if (!useCanvas.getState().held) useCanvas.setState({ diff: {} });
  });
}
