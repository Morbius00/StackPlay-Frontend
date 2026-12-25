/** The design being edited. The single source for what is drawn. */
import { create } from 'zustand';
import { emptyGraph, type Graph, type GraphNode, type NodeConfig, type NodeKind } from '../../shared/graph';
import { LIMITS } from '../../shared/limits';
import { applyOps, type Op } from '../../shared/ops';
import { toast } from '../../lib/toast';
import { newNode } from './catalog';

interface CanvasState {
  graph: Graph;
  /** Bumped on every change that should be saved. */
  version: number;
  /** Bumped when a different design is put on the canvas, so the view can frame it. */
  loads: number;
  selected: string[];
  selectedEdges: string[];
  past: Graph[];
  future: Graph[];
  locked: string[];
  readOnly: boolean;
  /** The real design while an older version is being shown over it. */
  held: Graph | null;
  /** Other people may be editing, so new ids must not collide with theirs. */
  shared: boolean;
  panelFor: string | null;
  highlight: string | null;
  /** The component the pointer is over: its links light up and the rest of the canvas quietens. */
  hovered: string | null;
  diff: Record<string, 'added' | 'removed' | 'changed'>;
  shake: string | null;
  clipboard: Graph | null;
  /** The component whose plain-language explanation is open. */
  info: NodeKind | null;
  /** Step of the walkthrough, or null when it is closed. */
  tour: number | null;

  load: (graph: Graph, readOnly?: boolean) => void;
  /** Saves an undo point, then applies the change. */
  edit: (change: (g: Graph) => Graph) => void;
  checkpoint: () => void;
  move: (positions: Record<string, { x: number; y: number }>) => void;
  select: (ids: string[], edgeIds?: string[]) => void;
  addNode: (kind: NodeKind, x: number, y: number, spliceEdge?: string, name?: string) => string | null;
  connect: (source: string, target: string) => boolean;
  remove: (ids: string[], edgeIds?: string[]) => void;
  setConfig: (id: string, patch: Partial<NodeConfig>) => void;
  rename: (id: string, label: string) => void;
  copy: () => void;
  paste: () => void;
  group: (ids: string[]) => void;
  /** Nodes waiting for a group name. */
  naming: string[] | null;
  /** Puts nodes in the named group, or takes them out of theirs with null. */
  setGroup: (ids: string[], name: string | null) => void;
  toggleLock: (ids: string[]) => void;
  undo: () => void;
  redo: () => void;
  beginPreview: (graph: Graph, marks: CanvasState['diff']) => void;
  endPreview: () => void;
  /** Other people's changes, with `mine` (not yet seen by the server) on top. */
  applyRemote: (remote: Op[], mine: Op[]) => void;
}

const randomTail = () => Math.random().toString(36).slice(2, 6);

const freshId = (base: string, taken: Set<string>) => {
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`.slice(-64);
  return id;
};

export const useCanvas = create<CanvasState>((set, get) => ({
  graph: emptyGraph(),
  version: 0,
  loads: 0,
  selected: [],
  selectedEdges: [],
  past: [],
  future: [],
  locked: [],
  readOnly: false,
  held: null,
  shared: false,
  panelFor: null,
  highlight: null,
  hovered: null,
  diff: {},
  shake: null,
  clipboard: null,
  info: null,
  tour: null,

  load: (graph, readOnly = false) =>
    set((s) => ({ loads: s.loads + 1, graph: structuredClone(graph), readOnly, held: null, shared: false, past: [], future: [], selected: [], selectedEdges: [], locked: [], panelFor: null, diff: {}, highlight: null, info: null, tour: null, version: 0 })),

  checkpoint: () => set((s) => ({ past: [...s.past.slice(-49), s.graph], future: [] })),

  edit: (change) => {
    if (get().readOnly) return;
    get().checkpoint();
    set((s) => ({ graph: change(s.graph), version: s.version + 1 }));
  },

  move: (positions) => {
    if (get().readOnly) return;
    set((s) => ({
      version: s.version + 1,
      graph: {
        ...s.graph,
        nodes: s.graph.nodes.map((n) => (positions[n.id] && !s.locked.includes(n.id) ? { ...n, position: positions[n.id]! } : n)),
      },
    }));
  },

  select: (selected, selectedEdges = []) => set({ selected, selectedEdges }),

  addNode: (kind, x, y, spliceEdge, name) => {
    const { graph, readOnly, edit } = get();
    if (readOnly) return null;
    if (graph.nodes.length >= LIMITS.graph.maxNodes) {
      toast(`A design can have at most ${LIMITS.graph.maxNodes} nodes.`, 'error');
      return null;
    }
    const node = newNode(kind, x, y, graph.nodes, name);
    if (get().shared) node.id = `${node.id}-${randomTail()}`;
    edit((g) => {
      const edge = g.edges.find((e) => e.id === spliceEdge);
      let edges = g.edges;
      // Dropping onto a link puts the node between its two ends.
      if (edge && kind !== 'users') {
        edges = [
          ...g.edges.filter((e) => e.id !== edge.id),
          { ...edge, id: freshId(`${edge.source}-${node.id}`, new Set(g.edges.map((e) => e.id))), target: node.id },
          { id: `${node.id}-${edge.target}`.slice(-64), source: node.id, target: edge.target },
        ];
      }
      return { ...g, nodes: [...g.nodes, node], edges };
    });
    if (get().graph.nodes.length === 60) toast('Large design. The limit is 100 nodes.');
    set({ selected: [node.id], selectedEdges: [] });
    return node.id;
  },

  connect: (source, target) => {
    const { graph, edit, readOnly } = get();
    if (readOnly) return false;
    const to = graph.nodes.find((n) => n.id === target);
    const why =
      source === target ? 'A node cannot call itself.'
      : to?.kind === 'users' ? 'Users send traffic. Nothing connects into them.'
      : graph.edges.some((e) => e.source === source && e.target === target) ? 'Those two are already connected.'
      : graph.edges.length >= LIMITS.graph.maxEdges ? 'This design has the most links it can hold.'
      : null;
    if (why) {
      toast(why, 'error');
      set({ shake: target });
      setTimeout(() => set({ shake: null }), 350);
      return false;
    }
    edit((g) => ({ ...g, edges: [...g.edges, { id: freshId(`${source}-${target}`.slice(-60), new Set(g.edges.map((e) => e.id))), source, target }] }));
    return true;
  },

  remove: (ids, edgeIds = []) => {
    const { locked, edit } = get();
    const gone = new Set(ids.filter((id) => !locked.includes(id)));
    if (!gone.size && !edgeIds.length) return;
    edit((g) => ({
      ...g,
      nodes: g.nodes.filter((n) => !gone.has(n.id)),
      edges: g.edges.filter((e) => !gone.has(e.source) && !gone.has(e.target) && !edgeIds.includes(e.id)),
    }));
    set({ selected: [], selectedEdges: [], panelFor: null });
  },

  setConfig: (id, patch) =>
    get().edit((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, config: { ...n.config, ...patch } } : n)) })),

  rename: (id, label) =>
    get().edit((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, label: label.replace(/[<>]/g, '').trim().slice(0, 80) || n.label } : n)) })),

  copy: () => {
    const { graph, selected } = get();
    if (!selected.length) return;
    const ids = new Set(selected);
    set({
      clipboard: structuredClone({
        schemaVersion: 1 as const,
        nodes: graph.nodes.filter((n) => ids.has(n.id)),
        edges: graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      }),
    });
  },

  paste: () => {
    const { clipboard, graph, readOnly, edit } = get();
    if (!clipboard || readOnly || graph.nodes.length + clipboard.nodes.length > LIMITS.graph.maxNodes) return;
    const taken = new Set(graph.nodes.map((n) => n.id));
    const map = new Map<string, string>();
    const nodes: GraphNode[] = clipboard.nodes.map((n) => {
      const id = freshId(get().shared ? `${n.id.slice(0, 55)}-${randomTail()}` : n.id, taken);
      taken.add(id);
      map.set(n.id, id);
      return { ...structuredClone(n), id, position: { x: n.position.x + 40, y: n.position.y + 40 } };
    });
    const edgeIds = new Set(graph.edges.map((e) => e.id));
    const edges = clipboard.edges.map((e) => {
      const id = freshId(e.id, edgeIds);
      edgeIds.add(id);
      return { ...e, id, source: map.get(e.source)!, target: map.get(e.target)! };
    });
    edit((g) => ({ ...g, nodes: [...g.nodes, ...nodes], edges: [...g.edges, ...edges] }));
    set({ selected: nodes.map((n) => n.id), clipboard: { schemaVersion: 1, nodes, edges } });
  },

  /** Groups nodes into a zone, which can fail together. Grouping a whole zone again removes it. */
  group: (ids) => {
    const { graph, edit } = get();
    const chosen = graph.nodes.filter((n) => ids.includes(n.id));
    if (!chosen.length) return;
    const ungroup = chosen.every((n) => n.zone);
    let zone = 'zone-a';
    const used = new Set(graph.nodes.map((n) => n.zone));
    for (let i = 0; used.has(zone); i++) zone = `zone-${String.fromCharCode(98 + i)}`;
    edit((g) => ({ ...g, nodes: g.nodes.map((n) => (ids.includes(n.id) ? { ...n, zone: ungroup ? undefined : zone } : n)) }));
  },

  naming: null,

  setGroup: (ids, name) => {
    const { readOnly, edit } = get();
    if (readOnly) return;
    edit((g) => ({ ...g, nodes: g.nodes.map((n) => (ids.includes(n.id) ? { ...n, group: name?.trim().slice(0, 40) || undefined } : n)) }));
  },

  toggleLock: (ids) =>
    set((s) => ({ locked: ids.every((id) => s.locked.includes(id)) ? s.locked.filter((id) => !ids.includes(id)) : [...new Set([...s.locked, ...ids])] })),

  undo: () =>
    set((s) => {
      const previous = s.past.at(-1);
      if (!previous || s.readOnly) return s;
      return { graph: previous, past: s.past.slice(0, -1), future: [s.graph, ...s.future], version: s.version + 1, panelFor: null };
    }),
  redo: () =>
    set((s) => {
      const next = s.future[0];
      if (!next || s.readOnly) return s;
      return { graph: next, past: [...s.past, s.graph], future: s.future.slice(1), version: s.version + 1, panelFor: null };
    }),

  beginPreview: (graph, diff) => set((s) => ({ held: s.held ?? s.graph, graph, diff, readOnly: true, panelFor: null })),
  endPreview: () => set((s) => (s.held ? { graph: s.held, held: null, diff: {}, readOnly: false } : s)),

  // Undo points get the remote changes too, so undo only ever takes back your own.
  applyRemote: (remote, mine) =>
    set((s) => {
      const apply = (g: Graph) => applyOps(g, remote);
      const current = applyOps(apply(s.held ?? s.graph), mine);
      return { ...(s.held ? { held: current } : { graph: current }), past: s.past.map(apply), future: s.future.map(apply) };
    }),
}));
