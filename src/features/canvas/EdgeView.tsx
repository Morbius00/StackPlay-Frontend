import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import { useReducedMotion } from '../../lib/ui';
import { useSim } from '../simulation/store';
import { useCanvas } from './store';
import { tourSteps } from './tour';
import { rate } from './NodeView';

/** Layers of one sweep of light: length (out of 100), thickness and opacity. */
const LIGHT = [[46, 11, 0.1], [34, 4.5, 0.3], [24, 1.8, 1]] as const;

/** One sweep goes out as the request, then one comes back as its reply. */
function TourPulse({ path }: { path: string }) {
  return (
    <g fill="none">
      {LIGHT.map(([length, width, opacity]) => (
        <g key={width} strokeWidth={width} strokeOpacity={opacity}>
          <path d={path} pathLength={100} stroke="var(--beam-request)" strokeDasharray={`${length} 300`} strokeDashoffset={length}>
            {/* The layers share a leading edge, so the light thins out behind it. */}
            <animate attributeName="stroke-dashoffset" dur="3s" repeatCount="indefinite" values={`${length};${length - 146};${length - 146}`} keyTimes="0;0.5;1" />
          </path>
          <path d={path} pathLength={100} stroke="var(--beam-reply)" strokeDasharray={`${length} 300`} strokeDashoffset={-100}>
            <animate attributeName="stroke-dashoffset" dur="3s" repeatCount="indefinite" values="-100;-100;46" keyTimes="0;0.5;1" />
          </path>
        </g>
      ))}
    </g>
  );
}

export const EdgeView = memo(function EdgeView(props: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath(props);
  const reduced = useReducedMotion();
  const state = useSim((s) => {
    const e = s.snapshot?.edges[props.id];
    if (!e) return 'rest';
    const target = s.snapshot!.nodes[props.target];
    if (e.blocked && target?.health !== 'down') return 'cut';
    if (target?.health === 'down' || s.snapshot!.nodes[props.source]?.health === 'down') return 'dead';
    return target?.health === 'strained' || target?.health === 'overloaded' ? 'strained' : 'rest';
  });
  const flow = useSim((s) => (reduced ? s.snapshot?.edges[props.id]?.rate : undefined));
  // A link carrying traffic lets its grey line recede, so the light is not dulled by it.
  const lit = useSim((s) => !reduced && (s.snapshot?.edges[props.id]?.rate ?? 0) > 0.5);
  const touring = useCanvas((s) => (s.tour === null ? null : tourSteps(s.graph)[s.tour]?.id === props.id));
  // Links of the hovered component light up; every other link quietens.
  const hot = useCanvas((s) => (s.hovered === null ? undefined : s.hovered === props.source || s.hovered === props.target));
  const { targetX: x, targetY: y } = props;
  return (
    <>
      <BaseEdge id={props.id} path={path} interactionWidth={16} className="track" data-state={state} data-lit={lit || undefined} data-selected={props.selected} data-tour={touring ?? undefined} data-hot={hot} />
      {/* The arrow says which way requests go, even before anything runs. */}
      <path className="arrow" data-tour={touring ?? undefined} data-hot={hot} d={`M ${x - 11} ${y - 5} L ${x - 3} ${y} L ${x - 11} ${y + 5}`} />
      {touring && !reduced && <TourPulse path={path} />}
      {/* With motion reduced, an arrow and a number stand in for the particles. */}
      {reduced && flow !== undefined && (
        <EdgeLabelRenderer>
          <div className="mono pointer-events-none absolute rounded-sm bg-ink-900 px-1 text-[11px] text-slate-300" style={{ transform: `translate(-50%,-50%) translate(${labelX}px,${labelY}px)` }}>
            {rate(flow)}/s →
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
