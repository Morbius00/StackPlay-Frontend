import { NodeArt } from '../assets/nodes/NodeArt';
import type { Thumb } from '../lib/repo';
import type { NodeKind } from '../shared/graph';

/** A small map of a design. Light runs along its links on hover. */
export function Thumbnail({ thumb, className = '' }: { thumb: Thumb; className?: string }) {
  if (!thumb.nodes.length) return <div className={`canvas-ground dot-grid-static grid place-items-center ${className}`}><span className="small text-slate-400">Empty</span></div>;
  const xs = thumb.nodes.map((n) => n.x);
  const ys = thumb.nodes.map((n) => n.y);
  const box = [Math.min(...xs) - 60, Math.min(...ys) - 60, Math.max(...xs) - Math.min(...xs) + 216, Math.max(...ys) - Math.min(...ys) + 216];
  const at = new Map(thumb.nodes.map((n) => [n.id, n]));
  return (
    <svg viewBox={box.join(' ')} className={`bg-ink-900 ${className}`} aria-hidden="true">
      {thumb.edges.map((e, i) => {
        const a = at.get(e.source);
        const b = at.get(e.target);
        if (!a || !b) return null;
        const d = `M${a.x + 96},${a.y + 48} C${(a.x + b.x + 96) / 2},${a.y + 48} ${(a.x + b.x + 96) / 2},${b.y + 48} ${b.x},${b.y + 48}`;
        return (
          <g key={i} fill="none">
            <path d={d} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
            {/* Widths are in map units, so they stay fine at any size. Links further right light later. */}
            <g className="thumb-flow" stroke="var(--beam-reply)" style={{ '--delay': `${((a.x - Math.min(...xs)) / (box[2]! - 120)) * 1.6}s` } as React.CSSProperties}>
              <path d={d} pathLength={100} className="thumb-glow" strokeWidth={box[2]! / 55} />
              <path d={d} pathLength={100} className="thumb-core" strokeWidth={box[2]! / 190} />
            </g>
          </g>
        );
      })}
      {thumb.nodes.map((n) => (
        <g key={n.id}>
          <rect x={n.x} y={n.y} width="96" height="96" rx="18" fill="var(--ink-800)" stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
          <g transform={`translate(${n.x + 14} ${n.y + 14})`}><NodeArt kind={n.kind as NodeKind} size={68} /></g>
        </g>
      ))}
    </svg>
  );
}
