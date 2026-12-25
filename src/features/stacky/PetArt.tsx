/** Drawn over Stacky's pictures: the parachute, and the knocks of a hard landing. */

export function Chute() {
  return (
    <svg className="pet-chute" viewBox="0 0 100 86" aria-hidden="true">
      <path d="M6 36 38 82M28 40 44 82M72 40 56 82M94 36 62 82" stroke="#9aa7c4" strokeWidth="1.3" fill="none" />
      <path d="M4 36C4 16 24 3 50 3s46 13 46 33c-6-6-17-6-23 0-6-6-17-6-23 0-6-6-17-6-23 0-6-6-17-6-23 0Z" fill="#4f7dff" />
      <path d="M50 3C36 3 27 17 27 36c6-6 17-6 23 0 6-6 17-6 23 0 0-19-9-33-23-33Z" fill="#eef2ff" />
      <path d="M50 3c-7 0-11 14-11 30 4-2 8 0 11 3 3-3 7-5 11-3C61 17 57 3 50 3Z" fill="#4f7dff" />
    </svg>
  );
}

export function Hurt() {
  return (
    <svg className="pet-hurt" viewBox="0 0 76 65" aria-hidden="true">
      {/* A plaster across the forehead, a bump, and a tear. */}
      <g transform="rotate(-22 47 17)">
        <rect x="38" y="13.5" width="18" height="7" rx="3.5" fill="#f2c9a0" />
        <rect x="43.5" y="13.5" width="7" height="7" fill="#dfae80" />
      </g>
      <ellipse cx="29" cy="7" rx="6" ry="4.5" fill="#ff7d8c" />
      <path className="pet-tear" d="M27 29c2 3 3 4.500 3 6a3 3 0 0 1-6 0c0-1.500 1-3 3-6Z" fill="#8fe3ff" />
      <g className="pet-stars" fill="#ffd45e">
        {['pet-star', 'pet-star late', 'pet-star later'].map((name) => (
          <path key={name} className={name} d="M0-4 1.200-1.200 4 0 1.200 1.200 0 4-1.200 1.200-4 0-1.200-1.200Z" />
        ))}
      </g>
    </svg>
  );
}

/** The rocket pack, drawn behind Stacky so only the tanks and flames show. */
export function Rocket() {
  return (
    <svg className="pet-rocket" viewBox="0 0 76 65" aria-hidden="true">
      {[18, 50].map((x) => (
        <g key={x}>
          <path className="pet-flame" d={`M${x + 1} 56h6c2 8-1 14-3 20-2-6-5-12-3-20Z`} fill="#ff9f43" />
          <path className="pet-flame" d={`M${x + 2.5} 56h3c1 4 0 8-1.500 11-1.500-3-2.500-7-1.500-11Z`} fill="#ffe58a" />
          <rect x={x} y="34" width="8" height="21" rx="4" fill="#8d9bbd" />
          <rect x={x} y="40" width="8" height="3" fill="#4f7dff" />
          <path d={`M${x} 53h8l1 4h-10Z`} fill="#5d6884" />
        </g>
      ))}
    </svg>
  );
}

const HEART = 'M0 4C-7-1-5-7-2-7-1-7 0-6 0-4 0-6 1-7 2-7 5-7 7-1 0 4Z';
const CONFETTI = ['#4f7dff', '#ffd45e', '#ff7d8c', '#5ee6b0', '#eef2ff'];

/** What floats around Stacky when they are loved, celebrating or asleep. */
export function Cheer({ kind }: { kind: 'love' | 'party' | 'nap' }) {
  return (
    <span className={`pet-cheer pet-${kind}`} aria-hidden="true">
      {kind === 'nap' && ['z', 'z', 'Z'].map((z, i) => <i key={i} style={{ '--i': i } as React.CSSProperties}>{z}</i>)}
      {kind === 'love' && Array.from({ length: 7 }, (_, i) => (
        <i key={i} style={{ '--i': i, '--x': `${[-70, 64, -38, 40, -84, 80, 4][i]}px` } as React.CSSProperties}>
          <svg viewBox="-7 -8 14 13"><path d={HEART} fill="#ff6f8e" /></svg>
        </i>
      ))}
      {kind === 'party' && Array.from({ length: 28 }, (_, i) => (
        // Thrown out in a ring, then falling.
        <i key={i} style={{ '--x': `${Math.round(Math.cos(i * 2.4) * (60 + (i % 5) * 22))}px`, '--y': `${Math.round(Math.sin(i * 2.4) * 70 - 40)}px`, '--i': i % 4, background: CONFETTI[i % 5] } as React.CSSProperties} />
      ))}
    </span>
  );
}
