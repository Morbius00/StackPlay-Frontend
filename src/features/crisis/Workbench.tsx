/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * The architecture desk: a small canvas where the player rebuilds the running
 * system by hand. Nothing changes in the office until they roll it out, and the
 * incident clock waits while they draw.
 */
import {
  addEdge, Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow,
  type Edge, type Node, type NodeProps,
} from '@xyflow/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Mascot } from '../../app/Mascot';
import { NodeArt } from '../../assets/nodes/NodeArt';
import { api, messageOf } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { Graph, GraphEdge, GraphNode } from '../../shared/graph';
import { DESCRIPTIONS, newNode, NODE_NAMES } from '../canvas/catalog';
import { GROUPS, type Item } from '../canvas/cloud';
import type { CrisisCase } from './cases';
import type { View } from './game';
import { diff, isPrewarmed, maxCopies, PREWARM_SECONDS, problems } from './plan';
import { Coach, type TourStep } from './Guide';
import { play } from './sound';

type PartNode = Node<{ part: GraphNode; health: string; load: string }, 'part'>;

const DRAG = 'application/stackplay-crisis';
/** Traffic sources and other people's services are not yours to add. */
const PALETTE = GROUPS.map((g) => ({ group: g.group, items: g.items.filter((i) => !['users', 'paymentGateway', 'mapsService'].includes(i.kind)) })).filter((g) => g.items.length);

function PartView({ data, selected }: NodeProps<PartNode>) {
  const { part, health, load } = data;
  return (
    <div className="sp-node" data-health={health} data-selected={selected}>
      <div className="sp-body"><NodeArt kind={part.kind} className="sp-art" /></div>
      <div className="sp-ring" />
      {part.kind !== 'users' && part.config.instances > 1 && <span className="mono absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] text-slate-400">×{part.config.instances}</span>}
      <div className="absolute left-1/2 top-[102px] w-[160px] -translate-x-1/2 text-center">
        <div className="label truncate !text-slate-300">{part.label}</div>
        <div className={`mono text-[11px] leading-4 ${health === 'overloaded' || health === 'down' ? 'text-bad' : 'text-slate-400'}`}>{load}</div>
      </div>
      {part.kind !== 'users' && <Handle type="target" position={Position.Left} className="sp-handle" />}
      <Handle type="source" position={Position.Right} className="sp-handle" />
    </div>
  );
}
const nodeTypes = { part: PartView };

const toEdge = (e: GraphEdge): Edge => ({ id: e.id, source: e.source, target: e.target, data: { edge: e }, markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 }, interactionWidth: 28 });

interface Props {
  crisis: CrisisCase;
  view: View;
  onDeploy: (graph: Graph, restarts: string[]) => void;
  onHint: () => void;
  onClose: () => void;
}

export function Workbench(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // The canvas measures itself when it appears, so it waits for the dialog to have a size.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
    setOpen(true);
  }, []);
  return (
    <dialog ref={ref} className="wb" aria-label="Architecture desk" onClose={props.onClose}>
      {open && (
        <ReactFlowProvider>
          <Desk {...props} />
        </ReactFlowProvider>
      )}
    </dialog>
  );
}

function Desk({ crisis, view, onDeploy, onHint, onClose }: Props) {
  const live = view.graph;
  const flow = useReactFlow();
  const measured = (part: GraphNode): PartNode => ({ id: part.id, type: 'part', position: part.position, data: { part, health: 'idle', load: '' }, width: 96, height: 96 });
  const [nodes, setNodes, onNodesChange] = useNodesState<PartNode>(live.nodes.map(measured));
  const [edges, setEdges, onEdgesChange] = useEdgesState(live.edges.map(toEdge));
  const [restarts, setRestarts] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  const draft = useMemo<Graph>(() => ({
    schemaVersion: 1,
    nodes: nodes.map((n) => ({ ...n.data.part, position: n.position })),
    edges: edges.map((e) => ({ ...(e.data?.edge as GraphEdge | undefined), id: e.id, source: e.source, target: e.target })),
  }), [nodes, edges]);
  const wrong = problems(crisis, draft);
  const change = diff(live, draft, restarts);
  const broken = view.phase === 'crisis';

  // Each part wears what it is doing right now, so the trouble can be seen on the drawing.
  const shown = nodes.map((n) => {
    const m = view.nodes[n.id];
    const health = m?.health ?? 'idle';
    const load = n.data.part.kind === 'users' ? (m ? `${Math.round(m.arrivalRate)} req/s` : '') : m ? `${m.utilisation > 1.005 ? 'saturated' : `${Math.round(m.utilisation * 100)}% busy`}` : 'new';
    return { ...n, data: { ...n.data, health, load } };
  });

  const chosen = nodes.find((n) => n.selected);
  const link = edges.find((e) => e.selected);
  // In the tutorial: choose the full server, give it more copies, roll out.
  const web = draft.nodes.find((n) => n.id === 'web');
  const tour: TourStep | null = !crisis.training || !broken ? null
    : (web?.config.instances ?? 0) >= 5 ? { at: 6, title: 'Roll it out', text: 'Your change and its cost are listed here. Press “Roll it out”.', target: '[data-tour="rollout"]' }
    : chosen?.id !== 'web' ? { at: 5, title: 'This is your design', text: 'Each box is a part of the system, and red is in trouble. Click “Web Server”.', target: '.wb .react-flow__node[data-id="web"]' }
    : { at: 5, title: 'Give it more copies', text: 'Press + next to “Copies” until it shows 5.', target: '[data-tour="more-Copies"]' };
  const removable = (id: string) => id !== 'users' && !crisis.core.includes(id);
  const patch = (id: string, config: Partial<GraphNode['config']>) => setNodes((list) => list.map((n) => (n.id === id ? { ...n, data: { ...n.data, part: { ...n.data.part, config: { ...n.data.part.config, ...config } } } } : n)));
  const connect = (source: string, target: string): GraphEdge => ({ id: `${source}-${target}`, source, target });

  function add(item: Item, position?: { x: number; y: number }) {
    const parts = draft.nodes;
    const [from, to] = link ? [nodes.find((n) => n.id === link.source)!, nodes.find((n) => n.id === link.target)!] : [];
    const lowest = Math.max(...parts.map((n) => n.position.y));
    const spot = position
      ?? (from && to ? { x: (from.position.x + to.position.x) / 2, y: (from.position.y + to.position.y) / 2 + 140 } : { x: 216 + (parts.length % 3) * 200, y: lowest + 170 });
    const made = newNode(item.kind, spot.x, spot.y, parts, item.extra ? item.name : undefined);
    // A new cache starts empty and fills at this company's own pace.
    if (made.kind === 'cache') made.config.kindConfig = { ...made.config.kindConfig, warmupSeconds: crisis.coldWarmup };
    setNodes((list) => [...list.map((n) => ({ ...n, selected: false })), { ...measured(made), selected: true }]);
    play('add');
    // With a link selected, the new part goes in the middle of it.
    if (link) setEdges((list) => [...list.filter((e) => e.id !== link.id), toEdge(connect(link.source, made.id)), toEdge(connect(made.id, link.target))]);
  }

  function reset() {
    setNodes(live.nodes.map(measured));
    setEdges(live.edges.map(toEdge));
    setRestarts([]);
  }

  const query = search.trim().toLowerCase();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2">
        <h2 className="text-[15px] font-medium text-bone-100">Architecture desk · {crisis.company}</h2>
        <span className="label !text-warn">{broken ? '❚❚ Clock paused while you design' : 'Looking around. Nothing is broken yet.'}</span>
        <span className="flex-1" />
        <button className="btn btn-ghost !h-8" onClick={reset} disabled={!change.lines.length}>Undo my changes</button>
        <button className="btn btn-secondary !h-8" onClick={onClose}>Back to the office</button>
      </header>

      {tour && <Coach step={tour} className="tour-desk" />}
      <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-y-auto">
        <aside className="wb-palette" aria-label="Components">
          <input className="input !h-8 flex-none max-lg:!w-32" placeholder="Search parts" aria-label="Search parts" value={search} onChange={(e) => setSearch(e.target.value)} />
          {PALETTE.map((g) => {
            const items = g.items.filter((i) => `${i.name} ${g.group}`.toLowerCase().includes(query));
            if (!items.length) return null;
            return (
              <div key={g.group} className="max-lg:contents">
                <p className="label mb-1 mt-3 max-lg:hidden">{g.group}</p>
                {items.map((item) => (
                  <button
                    key={item.name} className="wb-part" draggable onClick={() => add(item)} title={item.extra ? item.name : DESCRIPTIONS[item.kind]}
                    onDragStart={(e) => e.dataTransfer.setData(DRAG, item.name)}
                  >
                    <NodeArt kind={item.kind} className="h-7 w-7 flex-none" />
                    <span className="truncate">{item.name}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </aside>

        <div
          className="canvas-ground relative min-h-0 min-w-0 flex-1 max-lg:h-[46vh] max-lg:flex-none"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const item = PALETTE.flatMap((g) => g.items).find((i) => i.name === e.dataTransfer.getData(DRAG));
            if (item) add(item, flow.screenToFlowPosition({ x: e.clientX - 48, y: e.clientY - 48 }));
          }}
        >
          <ReactFlow
            nodes={shown} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: { top: '64px', bottom: '64px', left: '44px', right: '44px' }, maxZoom: 1 }} minZoom={0.2} maxZoom={1.6}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} deleteKeyCode={['Backspace', 'Delete']} proOptions={{ hideAttribution: true }}
            onConnect={(c) => {
              if (c.source === c.target || edges.some((e) => e.source === c.source && e.target === c.target)) return;
              play('connect');
              setEdges((list) => addEdge(toEdge(connect(c.source, c.target)), list));
            }}
            onNodeClick={() => play('select')} onEdgeClick={() => play('select')}
            onBeforeDelete={async ({ nodes: doomed, edges: cut }) => {
              const gone = doomed.filter((n) => removable(n.id));
              const ids = new Set(gone.map((n) => n.id));
              if (gone.length || cut.some((e) => e.selected)) play('remove');
              return { nodes: gone, edges: cut.filter((e) => e.selected || ids.has(e.source) || ids.has(e.target)) };
            }}
          >
            <Background gap={24} />
            <Controls showInteractive={false} />
          </ReactFlow>
          <p className="small pointer-events-none absolute left-3 top-2 max-w-[420px] text-slate-400">
            Drag from a part’s right dot to another’s left dot to connect. Select a link, then pick a part to put it in the middle.
          </p>
          {link && (
            <button className="btn btn-danger absolute bottom-3 left-1/2 -translate-x-1/2" onClick={() => { play('remove'); setEdges((list) => list.filter((e) => e.id !== link.id)); }}>Remove this link</button>
          )}
        </div>

        <aside className="flex w-[320px] flex-none flex-col border-l border-line-soft bg-ink-850 max-lg:w-full max-lg:border-l-0 max-lg:border-t" aria-label="Details">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 max-lg:overflow-visible">
            {chosen ? (
              <Inspector
                crisis={crisis} view={view} part={chosen.data.part} was={live.nodes.find((n) => n.id === chosen.id)} patch={(c) => patch(chosen.id, c)}
                restarting={restarts.includes(chosen.id)} onRestart={() => setRestarts((r) => (r.includes(chosen.id) ? r.filter((x) => x !== chosen.id) : [...r, chosen.id]))}
                removable={removable(chosen.id)}
                onRemove={() => {
                  play('remove');
                  setNodes((list) => list.filter((n) => n.id !== chosen.id));
                  setEdges((list) => list.filter((e) => e.source !== chosen.id && e.target !== chosen.id));
                }}
              />
            ) : <p className="small text-slate-400">Select a part to see what it is doing and to change its settings.</p>}
            <StackyHelp crisis={crisis} view={view} draft={draft} wrong={wrong} onHint={onHint} />
          </div>

          <div className="flex-none border-t border-line-soft p-4 max-lg:sticky max-lg:bottom-0 max-lg:bg-ink-850">
            {change.lines.length ? (
              <>
                <ul className="small mb-2 max-h-24 overflow-y-auto text-bone-100">{change.lines.map((l, i) => <li key={i}>• {l}</li>)}</ul>
                <p className="small mb-2 flex justify-between text-slate-400"><span>Cost <b className="mono font-medium text-bone-100">${change.cost.toLocaleString('en-US')}</b></span><span>Takes <b className="mono font-medium text-bone-100">{change.seconds}s</b></span></p>
              </>
            ) : <p className="small mb-2 text-slate-400">No changes yet.</p>}
            <button className="btn btn-primary w-full" data-tour="rollout" disabled={!broken || !change.lines.length || !!wrong.length || !!view.working} onClick={() => onDeploy(draft, restarts)}>
              {view.working ? 'The team is still rolling out' : 'Roll it out'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="small">{label}</span>
      <span className="flex items-center gap-1">
        <button className="btn btn-secondary btn-icon" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => { play('click'); onChange(Math.max(min, value - step)); }}>−</button>
        <span className="mono min-w-8 text-center text-bone-100">{value.toLocaleString('en-US')}</span>
        <button className="btn btn-secondary btn-icon" aria-label={`More ${label}`} data-tour={`more-${label}`} disabled={value >= max} onClick={() => { play('click'); onChange(Math.min(max, value + step)); }}>+</button>
      </span>
    </div>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="small">{label}</span>
      <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => { play('click'); onClick(); }} />
    </div>
  );
}

function Inspector({ crisis, view, part, was, patch, restarting, onRestart, removable, onRemove }: {
  crisis: CrisisCase; view: View; part: GraphNode; was?: GraphNode; patch: (c: Partial<GraphNode['config']>) => void;
  restarting: boolean; onRestart: () => void; removable: boolean; onRemove: () => void;
}) {
  const m = view.nodes[part.id];
  const foreign = crisis.external?.includes(part.id);
  const c = part.config;
  const fixed = part.kind === 'users' || foreign;
  const scales = ['webServer', 'appService', 'worker', 'serverless', 'nosqlDb'].includes(part.kind);
  const calls = ['webServer', 'appService', 'worker', 'serverless'].includes(part.kind);
  return (
    <section className="surface space-y-2.5 p-3" aria-label={part.label}>
      <div>
        <p className="text-[14px] font-medium text-bone-100">{part.label}</p>
        <p className="small text-slate-400">{NODE_NAMES[part.kind]}. {DESCRIPTIONS[part.kind]}</p>
      </div>
      {m && part.kind !== 'users' && (
        <p className="mono text-[11px] text-slate-300">{m.utilisation > 1.005 ? 'saturated' : `${Math.round(m.utilisation * 100)}% busy`} · {Math.round(m.errorRate * 100)}% failing · {Math.round(m.arrivalRate).toLocaleString('en-US')} req/s</p>
      )}
      {view.phase === 'crisis' && crisis.clues[part.id] && <p className="small text-bone-100">{crisis.clues[part.id]}</p>}
      {foreign && <p className="small text-warn">Somebody else runs this. You can only change what connects to it.</p>}
      {!fixed && (
        <>
          {maxCopies(part.kind) > 1 && <Stepper label="Copies" value={c.instances} min={1} max={maxCopies(part.kind)} onChange={(v) => patch({ instances: v, minInstances: Math.min(v, c.minInstances), maxInstances: Math.max(v, c.maxInstances) })} />}
          {part.kind === 'rateLimiter' && (
            <Stepper label="Requests allowed a second" step={600} value={c.kindConfig?.limitPerSecond ?? 6000} min={600} max={12_000} onChange={(v) => patch({ kindConfig: { ...c.kindConfig, limitPerSecond: v } })} />
          )}
          {scales && <Toggle label="Autoscaling" on={c.autoscaling.enabled} onClick={() => patch({ autoscaling: { ...c.autoscaling, enabled: !c.autoscaling.enabled } })} />}
          {calls && <Toggle label="Retry failed calls" on={!!c.retries?.enabled} onClick={() => patch({ retries: c.retries?.enabled ? { ...c.retries, enabled: false } : { enabled: true, retryShare: 1, maxAttempts: 3 } })} />}
          {part.kind === 'cache' && (
            <Toggle
              label="Fill it now (pre-warm)" on={isPrewarmed(part)}
              onClick={() => patch({ kindConfig: { ...c.kindConfig, warmupSeconds: isPrewarmed(part) ? (was && !isPrewarmed(was) ? was.config.kindConfig?.warmupSeconds ?? crisis.coldWarmup : crisis.coldWarmup) : PREWARM_SECONDS } })}
            />
          )}
          {was && <Toggle label="Restart on roll out" on={restarting} onClick={onRestart} />}
        </>
      )}
      {removable && !foreign ? <button className="btn btn-danger !h-8 w-full" onClick={onRemove}>Remove this part</button> : <p className="small text-slate-500">The business needs this one, so it stays.</p>}
    </section>
  );
}

/** Stacky nudges, checks the drawing, and answers questions. The building is the player's job. */
function StackyHelp({ crisis, view, draft, wrong, onHint }: { crisis: CrisisCase; view: View; draft: Graph; wrong: string[]; onHint: () => void }) {
  const user = useAuth((s) => s.user);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const hints = crisis.hints.slice(0, view.hints);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim() || asking) return;
    setAsking(true);
    const label = (id: string) => draft.nodes.find((n) => n.id === id)?.label ?? id;
    const situation = [
      `Incident at ${crisis.company}: ${crisis.brief}`,
      `${Math.round(view.failing)}% of requests are failing.`,
      `Running parts: ${view.graph.nodes.map((n) => { const m = view.nodes[n.id]; return `${n.label} x${n.config.instances}${m ? ` (${Math.round(m.utilisation * 100)}% busy, ${Math.round(m.errorRate * 100)}% failing)` : ''}`; }).join('; ')}.`,
      `The player's draft links: ${draft.edges.map((e) => `${label(e.source)} to ${label(e.target)}`).join('; ')}.`,
    ].join('\n').slice(0, 2900);
    try {
      const { reply } = await api<{ reply: string | null }>('/coach/ask', { method: 'POST', body: { situation, question: question.trim() } });
      setAnswer(reply ?? 'I cannot think straight right now. Try a hint instead.');
    } catch (error) {
      setAnswer(messageOf(error));
    } finally {
      setAsking(false);
    }
  }

  return (
    <section className="ai-card space-y-2" aria-label="Stacky’s help" aria-busy={asking}>
      <header className="flex items-center gap-2">
        <Mascot pose={asking ? 'think' : 'hello'} className="h-10" />
        <span className="text-[13px] font-medium text-bone-100">Stacky</span>
      </header>
      <p className="small">{wrong.length ? 'That would not be accepted yet:' : 'You build it, I will watch. Ask if you are stuck.'}</p>
      {wrong.length > 0 && <ul className="small space-y-1 text-warn" role="status">{wrong.map((w) => <li key={w}>• {w}</li>)}</ul>}
      {hints.map((h, i) => <p key={h} className="small border-l-2 border-focus pl-2 text-bone-100"><span className="label">Hint {i + 1}</span><br />{h}</p>)}
      {view.hints < crisis.hints.length && <button className="btn btn-secondary !h-8 w-full" onClick={onHint}>{view.hints ? 'Another hint' : 'Give me a hint'} (−3 points)</button>}
      {user ? (
        <form className="flex gap-1.5" onSubmit={ask}>
          <input className="input !h-8" maxLength={500} placeholder="Ask Stacky anything" aria-label="Ask Stacky" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn btn-secondary !h-8" disabled={asking || !question.trim()}>Ask</button>
        </form>
      ) : <p className="small text-slate-400"><Link to="/login" className="text-bone-100 underline underline-offset-4">Sign in</Link> to ask Stacky your own questions.</p>}
      {answer && <p className="small whitespace-pre-wrap text-bone-100" role="status">{answer}</p>}
    </section>
  );
}
