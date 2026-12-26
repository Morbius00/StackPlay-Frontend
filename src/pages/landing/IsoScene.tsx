/** The pictures for "How it works" and Crisis mode: small isometric scenes, drawn in SVG so they stay sharp and weigh next to nothing. */
import { useEffect, useState } from 'react';
import { useReducedMotion } from '../../lib/ui';

const K = 0.866;
/** A point on the floor (u runs down to the right, v down to the left), raised by z, in screen units. */
const at = (u: number, v: number, z = 0): [number, number] => [280 + (u - v) * K, 180 + (u + v) / 2 - z];
/** Lays flat shapes, centred on 0 0, on the floor at that point. */
const flat = (u: number, v: number, z = 0) => `matrix(${K} 0.5 ${-K} 0.5 ${at(u, v, z).join(' ')})`;
/** Stands flat shapes upright, facing down and to the left. */
const upright = (u: number, v: number, z = 0) => `matrix(${K} 0.5 0 1 ${at(u, v, z).join(' ')})`;

type Tone = 'pale' | 'blue' | 'red' | 'slate';
type Icon = 'users' | 'split' | 'server' | 'bolt' | 'database' | 'queue';

const ICONS: Record<Icon, string> = {
  users: 'M-6-8a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM-12 14c0-9 5-13 12-13s12 4 12 13z',
  split: 'M-16-3H-2L9-14H16v6h-4L4 0l8 8h4v6H9L-2 3h-14z',
  server: 'M-14-14h28v7h-28zM-14-3.500h28v7h-28zM-14 7h28v7h-28z',
  bolt: 'M3-18L-11 3h9l-4 15L12-4H2z',
  database: 'M-13-11c0-4 6-6 13-6s13 2 13 6-6 6-13 6-13-2-13-6zM-13-6c3 6 23 6 26 0v7c-3 6-23 6-26 0zM-13 5c3 6 23 6 26 0v6c0 4-6 6-13 6s-13-2-13-6z',
  queue: 'M-17-8h9v16h-9zM-4.500-8h9v16h-9zM8-8h9v16H8z',
};

/** A rounded tile with some thickness. */
function Block({ u, v, z = 0, size = 62, depth = 26, tone = 'pale', icon, float }: {
  u: number; v: number; z?: number; size?: number; depth?: number; tone?: Tone; icon?: Icon; /** Seconds of delay for a gentle bob. */ float?: number;
}) {
  const half = size / 2;
  const face = { x: -half, y: -half, width: size, height: size, rx: size * 0.2 };
  return (
    <g>
      <ellipse cx={at(u, v)[0]} cy={at(u, v)[1] + size * 0.3} rx={size * 0.85} ry={size * 0.4} fill="url(#iso-shadow)" />
      <g className={float === undefined ? undefined : 'iso-float'} style={float === undefined ? undefined : { animationDelay: `${float}s` }}>
        {Array.from({ length: Math.ceil(depth / 2) }, (_, i) => <rect key={i} {...face} transform={flat(u, v, z + i * 2)} fill={`url(#iso-side-${tone})`} />)}
        <rect {...face} transform={flat(u, v, z + depth)} fill={`url(#iso-top-${tone})`} stroke="#fff" strokeOpacity="0.55" strokeWidth="1.200" />
        {icon && <path d={ICONS[icon]} transform={`${flat(u, v, z + depth + 1)} scale(${size / 58})`} fill={tone === 'pale' ? '#2c3f6e' : '#fff'} />}
      </g>
    </g>
  );
}

/** A sheet of frosted glass lying on the floor. */
function Plate({ u, v, z = 0, w, d }: { u: number; v: number; z?: number; w: number; d: number }) {
  return <rect x={-w / 2} y={-d / 2} width={w} height={d} rx="16" transform={flat(u, v, z)} fill="url(#iso-glass)" stroke="#dbe6ff" strokeOpacity="0.55" strokeDasharray="4 3" />;
}

/** A glass panel standing up, with whatever is drawn on it (0 0 is its bottom left corner). */
function Panel({ u, v, z = 0, w, h, children }: { u: number; v: number; z?: number; w: number; h: number; children: React.ReactNode }) {
  return (
    <g className="iso-float" style={{ animationDelay: '-1.5s' }}>
      <rect y={-h} width={w} height={h} rx="12" transform={upright(u, v - 5, z)} fill="none" stroke="#dbe6ff" strokeOpacity="0.3" />
      <g transform={upright(u, v, z)}>
        <rect y={-h} width={w} height={h} rx="12" fill="url(#iso-glass)" stroke="#dbe6ff" strokeOpacity="0.65" strokeDasharray="4 3" />
        {children}
      </g>
    </g>
  );
}

/** A lit cable along the floor through these points, with light running down it. */
function Wire({ through, bad, faint }: { through: [number, number][]; bad?: boolean; faint?: boolean }) {
  const d = through.map(([u, v], i) => `${i ? 'L' : 'M'}${at(u, v, 4).join(' ')}`).join('');
  const colour = bad ? '#ff6b74' : '#8fbcff';
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={colour} strokeWidth="2.500" opacity={faint ? 0.35 : 0.75} />
      {!faint && <path d={d} stroke="#fff" strokeWidth="2.500" strokeDasharray="10 90" pathLength="100" className="iso-flow" />}
    </g>
  );
}

function Orb({ through, delay = 0 }: { through: [number, number][]; delay?: number }) {
  const d = through.map(([u, v], i) => `${i ? 'L' : 'M'}${at(u, v, 10).join(' ')}`).join('');
  return (
    <g>
      <circle r="13" fill="url(#iso-orb)" opacity="0.6" />
      <circle r="5" fill="#fff" />
      <animateMotion path={d} dur="2.4s" begin={`${delay}s`} repeatCount="indefinite" />
    </g>
  );
}

function Design() {
  return (
    <>
      <Wire through={[[-150, 40], [-60, 40], [-60, 10], [0, 10]]} />
      <Wire through={[[0, 0], [0, -105], [45, -105]]} />
      <Wire through={[[0, 10], [110, 10]]} />
      <Wire through={[[0, 20], [0, 155], [25, 155]]} faint />
      <Plate u={0} v={10} w={112} d={112} />
      <Block u={0} v={10} z={8} size={84} depth={14} tone="blue" icon="split" />
      <Block u={-150} v={40} icon="users" float={-0.6} />
      <Block u={60} v={-105} icon="bolt" float={-1.8} />
      <Block u={125} v={10} icon="database" float={-3} />
      {/* The part being dragged into place. */}
      <Plate u={40} v={155} w={66} d={66} />
      <Block u={40} v={155} z={34} icon="server" tone="slate" float={0} />
    </>
  );
}

function LoadTest({ still }: { still: boolean }) {
  return (
    <>
      <Panel u={-20} v={-90} z={20} w={190} h={90}>
        {[20, 30, 26, 45, 56, 74].map((h, i) => (
          <rect key={i} x={16 + i * 28} y={-h - 9} width="17" height={h} rx="3" fill={i === 5 ? 'url(#iso-top-blue)' : '#dbe6ff'} fillOpacity={i === 5 ? 1 : 0.4} className="iso-grow" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </Panel>
      <Wire through={[[-170, 55], [-40, 55]]} />
      <Wire through={[[-40, 55], [125, 55]]} />
      <Block u={-40} v={55} size={70} depth={18} tone="blue" icon="split" />
      <Block u={60} v={-10} size={50} icon="server" float={-0.4} />
      <Block u={100} v={55} size={50} icon="server" float={-1.4} />
      <Block u={140} v={120} size={50} icon="server" float={-2.4} />
      <Wire through={[[-40, 55], [-40, -10], [35, -10]]} />
      <Wire through={[[-40, 55], [-40, 120], [115, 120]]} />
      {!still && [0, 0.8, 1.6].map((delay) => <Orb key={delay} delay={delay} through={[[-170, 55], [-55, 55]]} />)}
    </>
  );
}

function BreakIt() {
  return (
    <>
      <Wire through={[[-150, 20], [-30, 20]]} bad />
      <Wire through={[[-30, 20], [35, 20]]} bad faint />
      <Wire through={[[-30, 20], [-30, 120], [40, 120]]} />
      <Block u={-150} v={20} icon="users" float={-1} />
      <Block u={-30} v={20} size={70} icon="server" tone="slate" />
      <Block u={55} v={120} icon="bolt" float={-2} />
      <ellipse cx={at(115, 10)[0]} cy={at(115, 10)[1]} rx="96" ry="56" fill="url(#iso-alarm)" className="iso-pulse" />
      {/* The database, knocked apart. */}
      <Block u={115} v={10} size={72} depth={14} tone="red" />
      <Block u={108} v={2} z={30} size={68} depth={14} tone="red" float={-0.5} />
      <Block u={122} v={-6} z={64} size={64} depth={14} tone="red" icon="database" float={-1.7} />
      <g transform={`translate(${at(40, 20, 34).join(' ')})`} className="iso-pulse">
        <circle r="15" fill="#ff5a5f" stroke="#fff" strokeWidth="1.500" />
        <path d="M-5-5l10 10M5-5L-5 5" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" />
      </g>
    </>
  );
}

function Cause() {
  return (
    <>
      <Wire through={[[-160, 55], [-60, 55]]} />
      <Wire through={[[-60, 55], [70, 55]]} />
      <Block u={-160} v={55} size={54} icon="users" float={-1} />
      <Block u={-60} v={55} size={54} icon="split" float={-2} />
      <ellipse cx={at(75, 55)[0]} cy={at(75, 55)[1]} rx="100" ry="58" fill="url(#iso-alarm)" className="iso-pulse" />
      <Block u={75} v={55} size={82} depth={30} tone="red" icon="server" />
      <Block u={175} v={55} size={52} icon="database" float={-3} />
      {/* The glass that finds it. */}
      <Panel u={15} v={125} z={22} w={118} h={118}>
        <circle cx="59" cy="-66" r="32" fill="#8fbcff" fillOpacity="0.12" stroke="#fff" strokeWidth="6" />
        <path d="M82-43l22 22" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
        <path d="M16-18h40" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
      </Panel>
      <g className="iso-float">
        <g transform={`translate(${at(40, -40, 96).join(' ')})`}>
          <circle r="21" fill="url(#iso-top-blue)" stroke="#fff" strokeWidth="1.500" />
          <path d="M0-10v11M0 8v1" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </>
  );
}

// The three for Crisis mode are kept sparse, since they are shown small.

/** On a six second loop: the server cracks and shakes, then the trouble runs on to the database behind it. */
function Breaks({ still }: { still: boolean }) {
  return (
    <>
      <Wire through={[[-122, 20], [0, 20]]} />
      <Wire through={[[0, 20], [130, 20]]} faint />
      <g className="bk-spread"><Wire through={[[0, 20], [130, 20]]} bad /></g>
      <Block u={-122} v={20} size={52} icon="users" />
      <ellipse cx={at(0, 20)[0]} cy={at(0, 20)[1]} rx="105" ry="62" fill="url(#iso-alarm)" className="iso-pulse" />
      <g className="bk-shake">
        <Block u={0} v={20} size={80} depth={32} tone="red" icon="server" />
        {/* The break across its face. */}
        <path d="M-38-8L-16 6L-22 14L2 8L-4 24L20 20L38 34" transform={flat(0, 20, 34)} fill="none" stroke="#3a0b14" strokeWidth="5" strokeLinejoin="round" className="bk-crack" />
        <path d="M-70-40l-12-10M-6-78v-15M62-44l13-10" transform={`translate(${at(0, 20, 34).join(' ')})`} fill="none" stroke="#ffd1d4" strokeWidth="4" strokeLinecap="round" className="bk-sparks" />
      </g>
      <g className="bk-hit">
        <Block u={130} v={20} size={58} icon="database" />
        <g className="bk-spread">
          <ellipse cx={at(130, 20)[0]} cy={at(130, 20)[1]} rx="78" ry="46" fill="url(#iso-alarm)" />
          <Block u={130} v={20} size={58} tone="red" icon="database" />
          <g transform={`translate(${at(130, 20, 72).join(' ')})`}>
            <circle r="14" fill="#ff5a5f" stroke="#fff" strokeWidth="2" />
            <path d="M0-7v8M0 6v1" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" />
          </g>
        </g>
      </g>
      {!still && <Orb through={[[25, 20], [105, 20]]} />}
    </>
  );
}

/**
 * A cursor doing the fix, on an eight second loop: it drags a queue into the gap, then adds copies of the full server,
 * which recovers. With movement turned down, this is how it ends.
 */
function Fixes() {
  return (
    <>
      <Wire through={[[-135, 20], [0, 20]]} />
      <g className="fx-link"><Wire through={[[0, 20], [135, 20]]} /></g>
      <Block u={-135} v={20} icon="server" />
      <g className="fx-broken"><Block u={-135} v={20} tone="red" icon="server" /></g>
      <Block u={135} v={20} icon="database" />
      <Plate u={0} v={20} w={84} d={84} />
      {/* Where the queue waits before it is picked up. */}
      <Plate u={-45} v={128} w={70} d={70} />
      <g className="fx-part"><Block u={0} v={20} z={8} size={62} tone="blue" icon="queue" /></g>

      {/* The settings of the server: how many copies it runs. */}
      <g transform="translate(268 48)">
        <rect width="128" height="46" rx="12" fill="#141b30" stroke="#dbe6ff" strokeOpacity="0.4" />
        <text x="14" y="18" fontSize="10" fill="#8f9fc4" letterSpacing="1">COPIES</text>
        <text x="14" y="37" fontSize="17" fontWeight="700" fill="#ff8b90" className="fx-before">× 4</text>
        <text x="14" y="37" fontSize="17" fontWeight="700" fill="#6ee7b0" className="fx-after">× 10</text>
        <rect x="82" y="9" width="36" height="28" rx="8" fill="url(#iso-top-blue)" className="fx-button" />
        <path d="M100 16v14M93 23h14" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>

      <g className="fx-done">
        <g transform={`translate(${at(-135, 20, 70).join(' ')})`}>
          <circle r="15" fill="#2fbf7f" stroke="#fff" strokeWidth="2" />
          <path d="M-6 0l4 5 8-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>

      <circle cx="130" cy="194" r="16" fill="none" stroke="#fff" strokeWidth="2" className="fx-grab" />
      <circle cx="368" cy="71" r="16" fill="none" stroke="#fff" strokeWidth="2" className="fx-click" />
      <g className="fx-cursor">
        <path d="M0 0l0 24 6.5-5.500 4.500 10.500 6-2.700-4.500-10 9-.8z" fill="#fff" stroke="#0b1020" strokeWidth="1.800" strokeLinejoin="round" />
      </g>
    </>
  );
}

/** On an eight second loop: the reasons are ticked off one by one, then it clicks for the learner. */
function Why() {
  const [bx, by] = at(85, 35, 100);
  return (
    <>
      <Panel u={-102} v={30} z={-24} w={148} h={128}>
        {[96, 72, 84].map((width, i) => (
          <g key={i} transform={`translate(26 ${-96 + i * 36})`}>
            <circle r="11" fill="#56658c" />
            <path d={`M22 0h${width}`} stroke="#fff" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
            <g className={`wy-tick wy-tick-${i}`}>
              <circle r="11" fill="#2fbf7f" />
              <path d="M-5 0l3.500 4 6.500-8" fill="none" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" />
              <path d={`M22 0h${width}`} stroke="#fff" strokeWidth="7" strokeLinecap="round" />
            </g>
          </g>
        ))}
      </Panel>
      <Block u={85} v={35} size={70} tone="blue" icon="users" />
      {/* The light bulb: grey while reading, then lit. */}
      <g transform={`translate(${bx} ${by})`}>
        <path d="M-9 14c-1-7-11-11-11-22a20 20 0 0 1 40 0c0 11-10 15-11 22z" fill="#56658c" />
        <g className="wy-idea">
          <circle cy="-8" r="46" fill="url(#iso-bulb)" />
          <path d="M-9 14c-1-7-11-11-11-22a20 20 0 0 1 40 0c0 11-10 15-11 22z" fill="#ffd35c" />
          <path d="M0-38v-10M24-30l8-8M32-8h11M-24-30l-8-8M-32-8h-11" stroke="#ffe39a" strokeWidth="3.500" strokeLinecap="round" />
        </g>
        <path d="M-8 19h16M-6 25h12" stroke="#dbe6ff" strokeWidth="3.500" strokeLinecap="round" />
      </g>
      <g className="wy-said">
        <g transform={`translate(${bx + 46} ${by + 26})`}>
          <rect width="72" height="30" rx="10" fill="#f4f7ff" />
          <path d="M12 2L2-9l24 11z" fill="#f4f7ff" />
          <text x="36" y="20" fontSize="14" fontWeight="700" textAnchor="middle" fill="#1b2340">Got it!</text>
        </g>
      </g>
    </>
  );
}

const SCENES = [Design, LoadTest, BreakIt, Cause, Breaks, Fixes, Why];

const Stops = ({ id, from, to, x2 = 1, y2 = 1 }: { id: string; from: string; to: string; x2?: number; y2?: number }) => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
);
/** Sides are lighter on the left face than on the right. */
const Side = ({ id, left, right }: { id: string; left: string; right: string }) => (
  <linearGradient id={id} x1="0" y1="1" x2="1" y2="0"><stop offset="0.45" stopColor={left} /><stop offset="0.55" stopColor={right} /></linearGradient>
);

const n = (value: number) => Math.round(value).toLocaleString('en-US');
/** Example figures beside each "How it works" picture. `t` counts the seconds; they wander a little, as a run's would. */
const METRICS: ((t: number, wobble: number) => [string, string, boolean?][])[] = [
  () => [['Components', '5'], ['Links', '4'], ['Instances', '6']],
  (t, w) => [['Requests/s', n(1600 + t * 140 + w * 30)], ['p95 latency', `${n(84 + t * 3 + w)} ms`], ['Runtime', clock(t)]],
  (t, w) => [['p95 latency', `${n(2400 + w * 60)} ms`, true], ['Dropped', `${38 + w}%`, true], ['Runtime', clock(t + 7)]],
  (t, w) => [['CPU load', `${142 + w * 2}%`, true], ['Dropped', `${29 + w}%`, true], ['Runtime', clock(t + 16)]],
];
const clock = (seconds: number) => `00:${String(seconds % 60).padStart(2, '0')}`;

function Metrics({ step, still }: { step: number; still: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (still || step === 0) return;
    const timer = setInterval(() => setT((now) => (now + 1) % 12), 1000);
    return () => clearInterval(timer);
  }, [still, step]);
  return (
    <g>
      {METRICS[step]!(t, [0, 2, -1, 1][t % 4]!).map(([name, value, bad], i) => (
        <g key={name} transform={`translate(398 ${52 + i * 88})`} className="mono">
          <text fontSize="12.5" fontWeight="600" letterSpacing="0.6" fill="#fff" fillOpacity="0.75">{name.toUpperCase()}</text>
          <text y="38" fontSize="30" fontWeight="500" letterSpacing="-0.3" fill={bad ? '#ff2e5b' : 'var(--bone-50)'}>
            {value.replace(' ms', '')}{value.endsWith(' ms') && <tspan dx="5" fontSize="21">ms</tspan>}
          </text>
        </g>
      ))}
    </g>
  );
}

export function IsoScene({ step, label, view }: { step: number; label: string; /** The part of the drawing to show. */ view?: string }) {
  const still = useReducedMotion();
  const Scene = SCENES[step]!;
  const measured = !view && step < METRICS.length;
  return (
    <svg viewBox={view ?? (measured ? '0 0 560 300' : '0 0 560 360')} className="iso block h-auto w-full" role="img" aria-label={label}>
      <defs>
        <Stops id="iso-top-pale" from="#f4f7ff" to="#aebfe4" />
        <Stops id="iso-top-blue" from="#6ea2ff" to="#2b52e0" />
        <Stops id="iso-top-red" from="#ff8b90" to="#d02f45" />
        <Stops id="iso-top-slate" from="#8f9fc4" to="#56658c" />
        <Side id="iso-side-pale" left="#7b90bd" right="#a3b5da" />
        <Side id="iso-side-blue" left="#2b4bb8" right="#4470e6" />
        <Side id="iso-side-red" left="#8f2033" right="#c23a4f" />
        <Side id="iso-side-slate" left="#364265" right="#4f5e85" />
        <linearGradient id="iso-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dbe6ff" stopOpacity="0.28" /><stop offset="0.5" stopColor="#8fa8e0" stopOpacity="0.1" /><stop offset="1" stopColor="#dbe6ff" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id="iso-shadow"><stop offset="0" stopColor="#000" stopOpacity="0.55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <radialGradient id="iso-orb"><stop offset="0" stopColor="#bcd6ff" /><stop offset="1" stopColor="#4f7dff" stopOpacity="0" /></radialGradient>
        <radialGradient id="iso-alarm"><stop offset="0" stopColor="#ff5a5f" stopOpacity="0.5" /><stop offset="1" stopColor="#ff5a5f" stopOpacity="0" /></radialGradient>
        <radialGradient id="iso-bulb"><stop offset="0" stopColor="#ffd35c" stopOpacity="0.55" /><stop offset="1" stopColor="#ffd35c" stopOpacity="0" /></radialGradient>
        <radialGradient id="iso-sky"><stop offset="0" stopColor="#3d63d8" stopOpacity="0.26" /><stop offset="1" stopColor="#3d63d8" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx={measured ? 196 : 280} cy={measured ? 150 : 190} rx={measured ? 220 : 270} ry={measured ? 145 : 170} fill="url(#iso-sky)" />
      {/* With figures on the right, the drawing moves left and is made a little smaller. */}
      <g transform={measured ? 'translate(-38 6) scale(0.82)' : undefined}><Scene still={still} /></g>
      {measured && <Metrics step={step} still={still} />}
    </svg>
  );
}
