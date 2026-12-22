/** Hand-drawn SVG charts: one 1.5px line, an amber threshold, a hover readout. */
import { useState } from 'react';

export function LineChart({ points, max, threshold, format, label, height = 72, colour = 'var(--bone-100)' }: {
  points: { t: number; v: number }[]; max?: number; threshold?: number; format: (v: number) => string; label: string; height?: number; colour?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const top = max ?? Math.max(1, ...points.map((p) => p.v)) * 1.15;
  const end = Math.max(1, points.at(-1)?.t ?? 1);
  const x = (t: number) => (t / end) * 300;
  const y = (v: number) => height - 2 - (Math.min(v, top) / top) * (height - 6);
  const shown = hover === null ? points.at(-1) : points[hover];
  return (
    <figure>
      <figcaption className="flex justify-between">
        <span className="label">{label}</span>
        <span className="mono text-[12px] leading-4 text-bone-100">{shown ? `${format(shown.v)}${hover === null ? '' : ` at ${Math.round(shown.t)}s`}` : '–'}</span>
      </figcaption>
      <svg
        viewBox={`0 0 300 ${height}`} preserveAspectRatio="none" className="mt-1 w-full border-b border-line-soft" style={{ height }} role="img"
        aria-label={`${label} over time${shown ? `, latest ${format(shown.v)}` : ''}`}
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const t = ((e.clientX - box.left) / box.width) * end;
          let best = 0;
          points.forEach((p, i) => Math.abs(p.t - t) < Math.abs(points[best]!.t - t) && (best = i));
          setHover(points.length ? best : null);
        }}
      >
        {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1="0" x2="300" y1={y(top * f)} y2={y(top * f)} stroke="rgba(255,255,255,0.04)" vectorEffect="non-scaling-stroke" />)}
        {threshold !== undefined && <line x1="0" x2="300" y1={y(threshold)} y2={y(threshold)} stroke="var(--signal-warn)" strokeDasharray="4 4" opacity="0.5" vectorEffect="non-scaling-stroke" />}
        {/* A flat wash under the line, so the shape reads at a glance. */}
        {points.length > 1 && <polygon fill={colour} opacity="0.1" points={`0,${height} ${points.map((p) => `${x(p.t)},${y(p.v)}`).join(' ')} ${x(end)},${height}`} />}
        {points.length > 1 && <polyline fill="none" stroke={colour} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={points.map((p) => `${x(p.t)},${y(p.v)}`).join(' ')} />}
        {hover !== null && shown && <line x1={x(shown.t)} x2={x(shown.t)} y1="0" y2={height} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />}
      </svg>
    </figure>
  );
}
