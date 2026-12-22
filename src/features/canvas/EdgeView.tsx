import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import { useReducedMotion } from '../../lib/ui';
import { useSim } from '../simulation/store';
import { useCanvas } from './store';
import { tourSteps } from './tour';
import { rate } from './NodeView';

/** One beam goes out as the request, then one comes back as its reply. */
function TourPulse({ path }: { path: string }) {
  const beam = (colour: string) => (
    <>
      <rect x="-26" y="-4" width="30" height="8" rx="4" fill={colour} opacity="0.2" />
      <rect x="-24" y="-1.5" width="26" height="3" rx="1.5" fill={colour} />
    </>
  );
  return (
    <g>
      <g>
        {beam('var(--beam-request)')}
        <animateMotion dur="3s" repeatCount="indefinite" rotate="auto" path={path} keyPoints="0;1;1" keyTimes="0;0.5;1" calcMode="linear" />
        <animate attributeName="opacity" dur="3s" repeatCount="indefinite" values="1;0" keyTimes="0;0.5" calcMode="discrete" />
      </g>
      <g>
        {beam('var(--beam-reply)')}
        <animateMotion dur="3s" repeatCount="indefinite" rotate="auto-reverse" path={path} keyPoints="1;1;0" keyTimes="0;0.5;1" calcMode="linear" />
        <animate attributeName="opacity" dur="3s" repeatCount="indefinite" values="0;1" keyTimes="0;0.5" calcMode="discrete" />
      </g>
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
  const touring = useCanvas((s) => (s.tour === null ? null : tourSteps(s.graph)[s.tour]?.id === props.id));
  // Links of the hovered component light up; every other link quietens.
  const hot = useCanvas((s) => (s.hovered === null ? undefined : s.hovered === props.source || s.hovered === props.target));
  const { targetX: x, targetY: y } = props;
  return (
    <>
      <BaseEdge id={props.id} path={path} interactionWidth={16} className="track" data-state={state} data-selected={props.selected} data-tour={touring ?? undefined} data-hot={hot} />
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
