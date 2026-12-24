import {
  MiniMap, ReactFlow, ViewportPortal, useReactFlow, useViewport,
  type Edge, type Node, type OnEdgesChange, type OnNodesChange, type ReactFlowInstance,
} from '@xyflow/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { sendCursor } from '../../lib/live';
import { useReducedMotion, useUi } from '../../lib/ui';
import { NODE_KINDS, type GraphNode, type NodeKind } from '../../shared/graph';
import { BeamLayer } from '../effects/BeamLayer';
import { Presence } from './Collaborators';
import { sim, useSim } from '../simulation/store';
import { EdgeView } from './EdgeView';
import { edgeCurve, NODE, toPath } from './geometry';
import { NodeView } from './NodeView';
import { Guide } from './Guide';
import { InfoCard } from './InfoCard';
import { QuickPanel } from './QuickPanel';
import { useCanvas } from './store';

const nodeTypes = { sp: NodeView };
const edgeTypes = { sp: EdgeView };
export const FRAME = { padding: { top: '88px', bottom: '132px', left: '48px', right: '48px' }, maxZoom: 1.1, duration: 400 } as const;
export const DRAG_TYPE = 'application/stackplay-node';
/** The service or block name, when it differs from the kind's own. */
export const DRAG_NAME = 'application/stackplay-name';

/** React Flow keeps measurements on the object, so reuse it while nothing changed. */
const cache = new WeakMap<GraphNode, Node>();

type Menu = { x: number; y: number; node?: string; edge?: string };

export function Canvas({ children }: { children?: React.ReactNode }) {
  const graph = useCanvas((s) => s.graph);
  const selected = useCanvas((s) => s.selected);
  const selectedEdges = useCanvas((s) => s.selectedEdges);
  const readOnly = useCanvas((s) => s.readOnly);
  const locked = useCanvas((s) => s.locked);
  const reduced = useReducedMotion();
  const lowEffects = useUi((s) => s.lowEffects);
  const live = useSim((s) => s.status === 'running' || s.status === 'paused');
  const flow = useReactFlow();
  const [instance, setInstance] = useState<ReactFlowInstance<any, any> | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [dropping, setDropping] = useState(false);

  useEffect(() => sim.setGraph(graph), [graph]);

  // Frame a design when it is first put on the canvas. An empty canvas is left alone,
  // so nothing moves under the pointer while the first components are being placed.
  const loads = useCanvas((s) => s.loads);
  useEffect(() => {
    if (!useCanvas.getState().graph.nodes.length) return;
    const timer = setTimeout(() => void flow.fitView(FRAME), 80);
    return () => clearTimeout(timer);
  }, [loads, instance]);

  const nodes = useMemo(
    () =>
      graph.nodes.map((n) => {
        const isSelected = selected.includes(n.id);
        const draggable = !readOnly && !locked.includes(n.id);
        const hit = cache.get(n);
        if (hit && hit.selected === isSelected && hit.draggable === draggable) return hit;
        const made: Node = {
          id: n.id, type: 'sp', position: n.position, data: {}, selected: isSelected, draggable,
          width: NODE, height: NODE, measured: hit?.measured, ariaLabel: `${n.label}. Press Enter for settings.`,
        };
        cache.set(n, made);
        return made;
      }),
    [graph.nodes, selected, readOnly, locked],
  );
  const edges = useMemo<Edge[]>(
    () => graph.edges.map((e) => ({ id: e.id, source: e.source, target: e.target, type: 'sp', selected: selectedEdges.includes(e.id) })),
    [graph.edges, selectedEdges],
  );

  const onNodesChange = useCallback((changes: Parameters<OnNodesChange>[0]) => {
    const store = useCanvas.getState();
    const moved: Record<string, { x: number; y: number }> = {};
    const chosen = new Set(store.selected);
    let selectionChanged = false;
    for (const c of changes) {
      if (c.type === 'position' && c.position) moved[c.id] = c.position;
      if (c.type === 'select') {
        selectionChanged = true;
        if (c.selected) chosen.add(c.id);
        else chosen.delete(c.id);
      }
    }
    if (Object.keys(moved).length) store.move(moved);
    if (selectionChanged) store.select([...chosen], store.selectedEdges);
  }, []);

  const onEdgesChange = useCallback((changes: Parameters<OnEdgesChange>[0]) => {
    const store = useCanvas.getState();
    const chosen = new Set(store.selectedEdges);
    let changed = false;
    for (const c of changes) {
      if (c.type !== 'select') continue;
      changed = true;
      if (c.selected) chosen.add(c.id);
      else chosen.delete(c.id);
    }
    if (changed) store.select(store.selected, [...chosen]);
  }, []);

  function drop(event: React.DragEvent) {
    event.preventDefault();
    setDropping(false);
    const kind = event.dataTransfer.getData(DRAG_TYPE) as NodeKind;
    if (!NODE_KINDS.includes(kind)) return;
    const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const at = new Map(graph.nodes.map((n) => [n.id, n.position]));
    const onEdge = graph.edges.find((e) => {
      const path = toPath(edgeCurve(at.get(e.source)!, at.get(e.target)!));
      for (let s = 0; s <= path.length; s += 8) {
        const p = path.at(s);
        if (Math.hypot(p.x - point.x, p.y - point.y) < 24) return true;
      }
      return false;
    });
    const name = event.dataTransfer.getData(DRAG_NAME).slice(0, 60);
    useCanvas.getState().addNode(kind, point.x - NODE / 2, point.y - NODE / 2, onEdge?.id, name || undefined);
  }

  const zones = [...new Set(graph.nodes.flatMap((n) => (n.zone ? [n.zone] : [])))];
  const openMenu = (event: React.MouseEvent, target: Pick<Menu, 'node' | 'edge'>) => {
    event.preventDefault();
    const box = (event.currentTarget as HTMLElement).closest('.canvas-ground')!.getBoundingClientRect();
    setMenu({ x: Math.min(event.clientX - box.left, box.width - 180), y: Math.min(event.clientY - box.top, box.height - 200), ...target });
  };
  const item = (label: string, action: () => void, danger = false) => (
    <button key={label} role="menuitem" className={`btn btn-ghost !h-8 w-full !justify-start ${danger ? '!text-bad' : ''}`} onClick={() => { action(); setMenu(null); }}>
      {label}
    </button>
  );

  const store = useCanvas.getState();
  const targets = menu?.node ? (selected.includes(menu.node) ? selected : [menu.node]) : [];

  return (
    <div
      className={`canvas-ground relative h-full min-w-0 overflow-hidden ${connecting ? 'connecting' : ''}`}
      onDragOver={(e) => {
        if (readOnly || !e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={drop}
      onPointerMove={(e) => sendCursor(flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }, { snapToGrid: false }))}
      onPointerLeave={() => sendCursor(null)}
    >
      {/* Dot grid, then light, then the React Flow lines and nodes on top. */}
      <DotGrid />
      {!reduced && <BeamLayer flow={instance} />}
      <ReactFlow
        className="!absolute !inset-0"
        nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        onInit={setInstance}
        onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
        onNodeDragStart={() => useCanvas.getState().checkpoint()}
        onSelectionDragStart={() => useCanvas.getState().checkpoint()}
        onConnect={(c) => store.connect(c.source, c.target)}
        onConnectStart={() => setConnecting(true)}
        onConnectEnd={(_e, state) => {
          setConnecting(false);
          // A refused link gets no onConnect, so explain it here.
          if (state.isValid === false && state.fromNode && state.toNode) store.connect(state.fromNode.id, state.toNode.id);
        }}
        isValidConnection={(c) => c.source !== c.target && graph.nodes.find((n) => n.id === c.target)?.kind !== 'users' && !graph.edges.some((e) => e.source === c.source && e.target === c.target)}
        onNodeClick={(e, n) => {
          setMenu(null);
          if (!e.shiftKey && !e.metaKey && !e.ctrlKey) useCanvas.setState({ panelFor: n.id });
        }}
        onPaneClick={() => { setMenu(null); useCanvas.setState({ panelFor: null, info: null }); }}
        onNodeContextMenu={(e, n) => openMenu(e, { node: n.id })}
        onEdgeContextMenu={(e, edge) => openMenu(e, { edge: edge.id })}
        onMoveStart={() => setMenu(null)}
        nodesConnectable={!readOnly}
        deleteKeyCode={null}
        disableKeyboardA11y
        snapToGrid snapGrid={[8, 8]}
        selectionOnDrag={!readOnly} panOnDrag={readOnly ? true : [1, 2]} panOnScroll zoomOnDoubleClick={false}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        minZoom={0.2} maxZoom={2}
        onlyRenderVisibleElements={graph.nodes.length > 60}
      >
        <ViewportPortal>
          <Presence />
        </ViewportPortal>
        {zones.length > 0 && (
          <ViewportPortal>
            {zones.map((zone) => {
              const members = graph.nodes.filter((n) => n.zone === zone);
              const x = Math.min(...members.map((n) => n.position.x)) - 40;
              const y = Math.min(...members.map((n) => n.position.y)) - 48;
              const w = Math.max(...members.map((n) => n.position.x)) + NODE + 40 - x;
              const h = Math.max(...members.map((n) => n.position.y)) + NODE + 48 - y;
              return (
                <div key={zone} className="pointer-events-none absolute rounded-2xl border border-dashed border-line-strong/70" style={{ left: x, top: y, width: w, height: h, zIndex: -1 }}>
                  <ZoneButton zone={zone} members={members.map((n) => n.id)} live={live} />
                </div>
              );
            })}
          </ViewportPortal>
        )}
        {graph.nodes.length > 6 && <MiniMap className="max-md:!hidden" pannable zoomable style={{ width: 152, height: 96 }} maskColor="rgba(7,9,12,0.65)" nodeColor="var(--line-strong)" nodeBorderRadius={14} />}
      </ReactFlow>
      <div className="vignette absolute inset-0" />
      {!lowEffects && <div className="grain absolute inset-0" />}
      {dropping && <div className="pointer-events-none absolute inset-2 rounded-2xl border border-dashed border-focus/50 bg-ink-950/20" />}

      {menu && (
        <div role="menu" className="popover absolute z-30 w-44 p-1" style={{ left: menu.x, top: menu.y }}>
          {menu.node && !readOnly && item('Duplicate', () => { store.select(targets); useCanvas.getState().copy(); useCanvas.getState().paste(); })}
          {menu.node && !readOnly && item(graph.nodes.filter((n) => targets.includes(n.id)).every((n) => n.zone) ? 'Remove from zone' : 'Group into zone', () => store.group(targets))}
          {menu.node && !readOnly && item(targets.every((id) => locked.includes(id)) ? 'Unlock' : 'Lock position', () => store.toggleLock(targets))}
          {menu.node && live && item('Terminate', () => targets.forEach((nodeId) => sim.inject({ type: 'kill', nodeId })))}
          {menu.node && live && item('Restore', () => targets.forEach((nodeId) => sim.inject({ type: 'restore', nodeId, quick: true })))}
          {menu.edge && live && item('Cut this link', () => sim.inject({ type: 'cutLink', edgeId: menu.edge! }))}
          {menu.edge && live && item('Restore all failures', () => sim.inject({ type: 'restoreAll', quick: true }))}
          {!readOnly && item('Delete', () => (menu.node ? store.remove(targets) : store.remove([], [menu.edge!])), true)}
          {readOnly && !live && <p className="small px-3 py-1 text-slate-400">Read-only. Press Run to try failures.</p>}
        </div>
      )}
      {children}
      <Inspector />
      <InfoCard />
      <Guide />
    </div>
  );
}

/** Fails a whole zone, and brings it back once something in it is down. */
function ZoneButton({ zone, members, live }: { zone: string; members: string[]; live: boolean }) {
  const down = useSim((s) => live && members.some((id) => s.snapshot?.nodes[id]?.health === 'down'));
  return (
    <button
      className="label pointer-events-auto absolute left-3 top-1.5 enabled:hover:!text-bone-100" disabled={!live}
      title={live ? (down ? 'Restore this zone' : 'Fail this zone') : 'Zones can be failed during a run'}
      onClick={() => (down ? members.forEach((nodeId) => sim.inject({ type: 'restore', nodeId, quick: true })) : sim.inject({ type: 'zoneFail', zone }))}
    >
      {zone}{live ? (down ? ', restore' : ', fail') : ''}
    </button>
  );
}

/**
 * The controls of the clicked component. It sits on the side of the canvas away from
 * that component, so it is always fully on screen and never hides what it controls.
 */
function Inspector() {
  const node = useCanvas((s) => s.graph.nodes.find((n) => n.id === s.panelFor));
  const { x, zoom } = useViewport();
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  useLayoutEffect(() => {
    const width = ref.current?.parentElement?.clientWidth;
    if (node && width) setLeft(x + (node.position.x + NODE / 2) * zoom > width / 2);
  }, [node?.id, node?.position.x, x, zoom]);
  if (!node) return null;
  return (
    <div ref={ref} className={`absolute top-20 z-30 flex max-h-[calc(100%-96px)] ${left ? 'left-5' : 'right-5'}`}>
      <QuickPanel key={node.id} node={node} />
    </div>
  );
}

/** Its own layer, under the beams, that follows the camera. */
function DotGrid() {
  const { x, y, zoom } = useViewport();
  return <div className="dot-grid absolute inset-0" style={{ backgroundSize: `${24 * zoom}px ${24 * zoom}px`, backgroundPosition: `${x - 12 * zoom}px ${y - 12 * zoom}px` }} />;
}
