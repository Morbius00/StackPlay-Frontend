/** A placeholder for the community, drawn as a system still being wired up. */
import { Link } from 'react-router';

const PEOPLE: [x: number, y: number][] = [[70, 46], [44, 130], [76, 214], [490, 46], [516, 130], [484, 214]];
const HUB = [280, 130] as const;

const PLANS: [string, string][] = [
  ['Publish a design', 'Put your architecture where others can run it.'],
  ['Break each other’s systems', 'Send traffic at a design and share what gave way.'],
  ['Learn from reviews', 'Comments on the exact component they are about.'],
];

export default function Community() {
  return (
    <div className="enter text-center">
      <span className="docs-pill">Coming soon</span>
      <h1 className="h2 mt-4">
        The <span className="font-[family-name:var(--font-accent)] font-normal italic">community</span> is being wired up
      </h1>
      <p className="mx-auto mt-2 max-w-[440px] text-slate-400">A place to share designs, stress each other’s systems and learn from how other people build.</p>

      <svg className="soon-map mx-auto mt-8 w-full max-w-[560px]" viewBox="0 0 560 260" fill="none" role="img" aria-label="People connecting to a shared hub">
        <circle className="soon-ring" cx={HUB[0]} cy={HUB[1]} r="44" />
        <circle className="soon-ring soon-ring-late" cx={HUB[0]} cy={HUB[1]} r="44" />
        {PEOPLE.map(([x, y], i) => {
          const bend = (x + HUB[0]) / 2;
          const path = `M${x} ${y}C${bend} ${y} ${bend} ${HUB[1]} ${HUB[0]} ${HUB[1]}`;
          return (
            <g key={i} style={{ '--i': i } as React.CSSProperties}>
              <path className="loader-link soon-link" d={path} />
              <path className="soon-pulse" d={path} pathLength="100" />
              <g className="soon-float">
                <rect className="soon-node" x={x - 20} y={y - 20} width="40" height="40" rx="10" />
                <circle className="soon-ink" cx={x} cy={y - 5} r="5" />
                <path className="soon-ink" d={`M${x - 9} ${y + 11}c2-10 16-10 18 0`} />
              </g>
            </g>
          );
        })}
        <rect className="soon-hub" x={HUB[0] - 34} y={HUB[1] - 34} width="68" height="68" rx="16" />
        <path className="soon-ink" d="M265 118h30v10h-30zM265 133h30v10h-30zM271 123h.01M271 138h.01" />
      </svg>

      <ul className="mt-8 grid gap-3 text-left sm:grid-cols-3">
        {PLANS.map(([title, text]) => (
          <li key={title} className="profile-card p-4">
            <p className="text-[14px] text-bone-100">{title}</p>
            <p className="small mt-1 text-slate-400">{text}</p>
          </li>
        ))}
      </ul>
      <Link to="/explore" className="btn btn-secondary mt-6">Explore ready-made designs meanwhile</Link>
    </div>
  );
}
