import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo, useEffect, useRef, useState } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import type { GraphNode } from '../../shared/graph';
import { useSim } from '../simulation/store';
import type { NodeMetrics } from '../simulation/types';
import { NODE_NAMES } from './catalog';
import { InfoButton } from './InfoCard';
import { caption, UNCOUNTED } from './settings';
import { tourSteps } from './tour';
import { useCanvas } from './store';

const WORDS = { idle: 'Idle', healthy: 'Healthy', strained: 'Strained', overloaded: 'Overloaded', down: 'Down' };

export const rate = (v: number) => (v >= 10_000 ? `${(v / 1000).toFixed(0)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`);

/** Past the limit, the exact percentage stops meaning anything to a reader. */
export const busy = (u: number) => (u > 1.005 ? 'saturated' : `${Math.round(u * 100)}% util`);

function metricLine(node: GraphNode, m: NodeMetrics | undefined) {
  if (node.kind === 'users') return m ? `${rate(m.arrivalRate)} req/s` : caption(node);
  if (!m) return caption(node);
  const copies = caption({ ...node, config: { ...node.config, instances: m.instancesRunning } });
  if (m.restartingIn !== undefined) return `restarting, ${m.restartingIn}s`;
  if (m.health === 'down') return 'down';
  if (m.breaker && m.breaker !== 'closed') return m.breaker === 'open' ? 'blocking calls' : 'testing calls';
  if (node.kind === 'queue' || node.kind === 'stream') return `${rate(m.queueDepth)} queued`;
  if (m.slow !== undefined) return `high latency, ${busy(m.utilisation)}`;
  if (m.warming) return 'warming up';
  return `${copies}, ${busy(m.utilisation)}`;
}

/** Tiny squares, one per instance. New ones fade in over their start-up time. */
function Pips({ running, starting, startup }: { running: number; starting: number; startup: number }) {
  const speed = useSim((s) => s.speed);
  const shown = Math.min(running, 16);
  const pending = Math.min(starting, 16 - shown);
  const hidden = running + starting - shown - pending;
  return (
    <div className="absolute -top-[15px] left-1/2 flex -translate-x-1/2 items-center gap-[2px]">
      {Array.from({ length: shown }, (_, i) => <span key={i} className="sp-pip" />)}
      {Array.from({ length: pending }, (_, i) => (
        <span key={`s${i}`} className="sp-pip" data-starting="true" style={{ '--startup': `${startup / speed}s` } as React.CSSProperties} />
      ))}
      {hidden > 0 && <span className="mono ml-1 text-[9px] leading-none text-slate-400">+{hidden}</span>}
    </div>
  );
}

export const NodeView = memo(function NodeView({ id, selected }: NodeProps) {
  const node = useCanvas((s) => s.graph.nodes.find((n) => n.id === id));
  const open = useCanvas((s) => s.panelFor === id);
  const highlight = useCanvas((s) => s.highlight === id);
  const diff = useCanvas((s) => s.diff[id]);
  const shake = useCanvas((s) => s.shake === id);
  // While another component is hovered, this one stays bright only if it is directly linked to it.
  const dim = useCanvas((s) => s.hovered !== null && s.hovered !== id && !s.graph.edges.some((e) => (e.source === s.hovered && e.target === id) || (e.target === s.hovered && e.source === id)));
  const locked = useCanvas((s) => s.locked.includes(id));
  const orphan = useCanvas((s) => {
    if (!s.graph.nodes.some((n) => n.kind === 'users')) return false;
    const seen = new Set<string>();
    const stack = s.graph.nodes.filter((n) => n.kind === 'users').map((n) => n.id);
    while (stack.length) {
      const current = stack.pop()!;
      if (seen.has(current)) continue;
      seen.add(current);
      for (const e of s.graph.edges) if (e.source === current) stack.push(e.target);
    }
    return !seen.has(id);
  });
  const m = useSim((s) => s.snapshot?.nodes[id]);
  // In the walk-through only the two ends of the current step stay bright.
  const touring = useCanvas((s) => {
    if (s.tour === null) return undefined;
    const step = tourSteps(s.graph)[s.tour];
    return step?.source === id || step?.target === id ? 'on' : 'off';
  });
  const [renaming, setRenaming] = useState(false);
  const [ripple, setRipple] = useState(0);
  const previous = useRef(m?.instancesRunning ?? 0);
  const running = m?.instancesRunning;

  useEffect(() => {
    if (running === undefined) return;
    if (running > previous.current && previous.current > 0) setRipple((r) => r + 1);
    previous.current = running;
  }, [running]);

  if (!node) return null;
  const isUsers = node.kind === 'users';
  const health = m?.health ?? 'idle';

  return (
    <div
      className="sp-node" data-health={health} data-selected={selected} data-highlight={highlight} data-dim={dim || undefined}
      data-orphan={orphan && !isUsers} data-diff={diff} data-shake={shake} data-tour={touring} data-restarting={m?.restartingIn !== undefined}
      onPointerEnter={() => useCanvas.setState({ hovered: id })}
      onPointerLeave={() => useCanvas.setState((s) => (s.hovered === id ? { hovered: null } : {}))}
      onPointerMove={(e) => {
        // A soft sheen on the glass follows the pointer.
        const box = e.currentTarget.getBoundingClientRect();
        const zoom = box.width / e.currentTarget.offsetWidth || 1;
        e.currentTarget.style.setProperty('--mx', `${(e.clientX - box.left) / zoom}px`);
        e.currentTarget.style.setProperty('--my', `${(e.clientY - box.top) / zoom}px`);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!useCanvas.getState().readOnly) setRenaming(true);
      }}
    >
      <div className="sp-body" style={m?.resizing ? { transform: 'scale(1.08)' } : undefined}>
        <NodeArt kind={node.kind} className="sp-art" cracked={health === 'down' && m?.restartingIn === undefined} fill={node.kind === 'queue' || node.kind === 'stream' ? m?.queueFill : undefined} />
        {locked && <span className="absolute right-1.5 top-1 text-[9px] text-slate-400">locked</span>}
        {!!m?.verticalSteps && <span className="absolute left-1.5 top-1 text-[11px] leading-none text-bone-100" aria-label="scaled up">↑</span>}
      </div>
      <div className="sp-ring" />
      <InfoButton kind={node.kind} label={node.label} className="sp-info" />
      {ripple > 0 && <span key={ripple} className="sp-ripple" />}
      {!open && (
        <div className="tip" role="tooltip">
          {m && !isUsers ? (
            <>
              <span className="block">{m.restartingIn !== undefined ? 'Restarting' : WORDS[health]}</span>
              <span className="block text-slate-300">Click for controls</span>
            </>
          ) : orphan && !isUsers ? 'No traffic reaches this node.' : NODE_NAMES[node.kind]}
        </div>
      )}
      {!UNCOUNTED.includes(node.kind) && <Pips running={running ?? node.config.instances} starting={m?.instancesStarting ?? 0} startup={node.config.autoscaling.startupSeconds} />}

      <div className="sp-label absolute left-1/2 top-[104px] w-[168px] -translate-x-1/2 text-center">
        {renaming ? (
          <input
            autoFocus defaultValue={node.label} maxLength={80} aria-label="Node name"
            className="nodrag input !h-6 text-center !text-[11px]"
            onBlur={(e) => {
              useCanvas.getState().rename(id, e.target.value);
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setRenaming(false);
            }}
          />
        ) : (
          <div className="label truncate !text-slate-300">{node.label}</div>
        )}
        <div className={`mono whitespace-nowrap text-[12px] leading-4 ${health === 'overloaded' || health === 'down' ? 'text-bad' : 'text-slate-400'}`}>
          {orphan && !m && !isUsers ? 'no traffic' : metricLine(node, m)}
        </div>
      </div>

      {node.kind !== 'users' && <Handle type="target" position={Position.Left} className="sp-handle" />}
      {isUsers && <Handle type="target" position={Position.Left} className="sp-handle !pointer-events-none !invisible" />}
      <Handle type="source" position={Position.Right} className="sp-handle" />
    </div>
  );
});
