import { useMemo } from 'react';
import type { Graph } from '../../shared/graph';
import { useCanvas } from '../canvas/store';
import { useSim } from '../simulation/store';
import { scoreDesign } from './score';

const COLOUR = { weak: 'var(--signal-bad)', fair: 'var(--signal-warn)', strong: 'var(--signal-ok)' } as const;
const WORD = { weak: 'Weak', fair: 'Fair', strong: 'Strong' } as const;

/** What a test run depends on: moving or renaming a box does not undo its result. */
const shape = (g: Graph) => JSON.stringify([g.nodes.map((n) => [n.id, n.kind, n.config]), g.edges.map((e) => [e.source, e.target, e.weight])]);

/** A half dial from red through yellow to green, with a needle at the score. */
function Dial({ score, width }: { score: number; width: number }) {
  return (
    <svg viewBox="0 0 100 56" width={width} height={width * 0.56} aria-hidden="true">
      <defs>
        <linearGradient id="meter-scale" x1="8" x2="92" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0.1" style={{ stopColor: 'var(--signal-bad)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--signal-warn)' }} />
          <stop offset="0.9" style={{ stopColor: 'var(--signal-ok)' }} />
        </linearGradient>
      </defs>
      <path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke="url(#meter-scale)" strokeWidth="9" strokeLinecap="round" />
      <g style={{ transform: `rotate(${score * 1.8 - 90}deg)`, transformOrigin: '50px 50px', transition: 'transform 0.6s ease' }}>
        <path d="M50 16l3 34h-6z" className="fill-bone-50" />
      </g>
      <circle cx="50" cy="50" r="5" className="fill-bone-50" />
    </svg>
  );
}

export function DesignMeter() {
  const graph = useCanvas((s) => s.graph);
  const result = useSim((s) => s.result);
  const tested = useMemo(() => !!result && shape(result.graph) === shape(graph), [result, graph]);
  const rating = useMemo(() => scoreDesign(graph, tested ? result!.summary : null), [graph, result, tested]);
  if (!rating) return null;

  const point = (id: string | null) => useCanvas.setState({ highlight: id });
  const missing = rating.checks.filter((c) => c.tip).sort((a, b) => b.points - b.earned - (a.points - a.earned));

  return (
    <section className="mb-3 border-b border-line pb-3" aria-label="Design score">
      <p className="label">Design score</p>
      <div className="mt-2 flex flex-col items-center" role="img" aria-label={`${rating.score} out of 100, ${WORD[rating.grade].toLowerCase()}`}>
        <Dial score={rating.score} width={112} />
        <p className="mt-1 text-[17px] font-semibold leading-6 text-bone-50">{rating.score}<span className="text-[13px] font-normal text-slate-400"> / 100</span></p>
        <p className="text-[13px] font-medium" style={{ color: COLOUR[rating.grade] }}>{WORD[rating.grade]}</p>
      </div>
      <p className="small mt-2 text-center text-slate-400">
        {!tested ? 'Run traffic to test it. A design that breaks scores lower.'
          : rating.cap !== null ? `Held at ${rating.cap} because it ${result!.summary.verdict === 'failed' ? 'broke' : 'lost requests'} in your last run.`
          : 'Includes your last run.'}
      </p>
      {missing.length > 0 && <p className="label mt-3">To score higher</p>}
      <ul>
        {missing.map((c) => (
          <li key={c.id} className="border-b border-line-soft py-2 last:border-0" tabIndex={c.nodeIds.length ? 0 : -1}
            onMouseEnter={() => point(c.nodeIds[0] ?? null)} onMouseLeave={() => point(null)} onFocus={() => point(c.nodeIds[0] ?? null)} onBlur={() => point(null)}>
            <p className="flex justify-between gap-2 text-[13px] text-bone-100"><span>{c.title}</span><span className="mono text-slate-400">+{Math.max(1, Math.round(c.points - c.earned))}</span></p>
            <p className="small">{c.tip}{c.nodeIds.length > 0 && ` (${c.nodeIds.slice(0, 3).map((id) => graph.nodes.find((n) => n.id === id)?.label).join(', ')}${c.nodeIds.length > 3 ? ` and ${c.nodeIds.length - 3} more` : ''})`}</p>
          </li>
        ))}
      </ul>
      {rating.checks.length > missing.length && <p className="small mt-2 text-slate-400">Passing: {rating.checks.filter((c) => !c.tip).map((c) => c.title.toLowerCase()).join(', ')}.</p>}
      <p className="small mt-2 text-slate-400">A rule of thumb, not proof. Real designs have good reasons to skip some of these.</p>
    </section>
  );
}
