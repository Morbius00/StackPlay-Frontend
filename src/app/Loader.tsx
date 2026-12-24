/**
 * A request travelling through a small system: client, load balancer, three
 * services. Shown while something is on its way.
 */
const BRANCHES = [14, 40, 66];

export function Loader({ label = 'Loading…', fill }: { label?: string; fill?: boolean }) {
  return (
    <div className={`loader ${fill ? 'loader-fill' : ''}`} role="status">
      <svg width="168" height="88" viewBox="0 0 168 80" fill="none" aria-hidden="true">
        <path className="loader-link" d="M30 40H66" />
        <path className="loader-pulse" d="M30 40H66" pathLength="100" />
        {BRANCHES.map((y, i) => {
          const path = `M90 40C112 40 112 ${y} 134 ${y}`;
          return (
            <g key={y} style={{ '--branch': i } as React.CSSProperties}>
              <path className="loader-link" d={path} />
              <path className="loader-pulse loader-out" d={path} pathLength="100" />
              <g className="loader-node loader-leaf">
                <rect x="134" y={y - 10} width="24" height="20" rx="5" />
                <path d={`M140 ${y - 3}h12M140 ${y + 3}h12`} />
              </g>
            </g>
          );
        })}
        <g className="loader-node loader-client">
          <rect x="6" y="28" width="24" height="24" rx="6" />
          <circle cx="18" cy="37" r="3" />
          <path d="M12.5 46c1-6 10-6 11 0" />
        </g>
        <g className="loader-node loader-hub">
          <rect x="66" y="28" width="24" height="24" rx="6" />
          <path d="M72 40h5l7-6M77 40h7M77 40l7 6" />
        </g>
      </svg>
      <span className="small text-slate-400">{label}</span>
    </div>
  );
}
