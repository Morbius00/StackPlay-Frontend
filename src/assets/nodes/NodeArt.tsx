/**
 * One illustration per node type: 64x64 grid, 1.5 stroke, round joins, a faint
 * fill for depth, and one small status light that follows health (--light).
 */
import type { ReactNode } from 'react';
import type { NodeKind } from '../../shared/graph';

export const FAMILY: Record<NodeKind, 'entry' | 'compute' | 'data' | 'messaging' | 'reliability' | 'external'> = {
  users: 'entry', cdn: 'entry', gateway: 'entry', loadBalancer: 'entry',
  webServer: 'compute', appService: 'compute', worker: 'compute', serverless: 'compute',
  sqlDb: 'data', nosqlDb: 'data', cache: 'data', search: 'data', objectStore: 'data',
  queue: 'messaging', stream: 'messaging', notifier: 'messaging',
  rateLimiter: 'reliability', circuitBreaker: 'reliability',
  paymentGateway: 'external', mapsService: 'external',
};

const F = { fill: 'currentColor', fillOpacity: 0.12 };
const T = { fill: 'currentColor', fillOpacity: 0.22 }; // top faces
const Light = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="2" stroke="none" style={{ fill: 'var(--light, var(--slate-500))' }} />;

const cylinderTop = <ellipse cx="32" cy="15" rx="18" ry="7" {...T} />;

const ART: Record<NodeKind, ReactNode> = {
  users: (
    <>
      <circle cx="32" cy="21" r="8" {...T} />
      <path d="M19 50v-6c0-7 6-11 13-11s13 4 13 11v6z" {...F} />
      <circle cx="13" cy="27" r="5" {...F} />
      <path d="M15 50H6v-4c0-5 3-8 7-8 2 0 3 .5 4.500 1.500" />
      <circle cx="51" cy="27" r="5" {...F} />
      <path d="M49 50h9v-4c0-5-3-8-7-8-2 0-3 .5-4.500 1.500" />
      <Light x={32} y={43} />
    </>
  ),
  cdn: (
    <>
      <circle cx="27" cy="32" r="19" {...F} />
      <ellipse cx="27" cy="32" rx="8.500" ry="19" />
      <path d="M8 32h38M11 22.500h32M11 41.500h32" />
      <path d="M49 20l9-5M50 32h9M49 44l9 5" />
      <Light x={58} y={32} />
    </>
  ),
  gateway: (
    <>
      <path d="M22 56V16l5-6h24v40l-5 6z" {...F} />
      <path d="M22 16h24v40M46 16l5-6" />
      <path d="M28 56V26h12v30" {...T} />
      <path d="M5 22l11 8M5 34h11M5 46l11-8M13 26.500l3 3.500-4.500 1M13 31l3 3-3 3M11.500 37l4.500 1-3 3.500" />
      <Light x={34} y={21} />
    </>
  ),
  loadBalancer: (
    <>
      <path d="M22 24h14l4 4v12l-4 4H22z" {...F} />
      <path d="M6 34h16M40 34h16M37 27l8-13h11M37 41l8 13h11" />
      <path d="M52 10l5 4-5 4M52 30l5 4-5 4M52 50l5 4-5 4" />
      <Light x={30} y={34} />
    </>
  ),
  webServer: (
    <>
      <path d="M11 16l7-7h35l-7 7z" {...T} />
      <path d="M46 16l7-7v39l-7 7z" {...F} />
      <rect x="11" y="16" width="35" height="39" rx="2" {...F} />
      <path d="M11 29h35M11 42h35M17 22.500h13M17 35.500h13M17 48.500h13" />
      <Light x={39} y={22.500} />
      <circle cx="39" cy="35.500" r="1.300" /><circle cx="39" cy="48.500" r="1.300" />
    </>
  ),
  appService: (
    <>
      <path d="M11 18l7-7h35l-7 7z" {...T} />
      <path d="M46 18l7-7v35l-7 7z" {...F} />
      <rect x="11" y="18" width="35" height="35" rx="2" {...F} />
      <rect x="15" y="22" width="27" height="7" rx="1.500" />
      <rect x="15" y="32" width="27" height="7" rx="1.500" />
      <rect x="15" y="42" width="27" height="7" rx="1.500" />
      <Light x={37} y={25.500} />
      <path d="M19 35.500h9M19 45.500h9" />
    </>
  ),
  worker: (
    <>
      <path d="M11 18l7-7h35l-7 7z" {...T} />
      <path d="M46 18l7-7v35l-7 7z" {...F} />
      <rect x="11" y="18" width="35" height="35" rx="2" {...F} />
      <path d="M11 27h35" />
      <circle cx="28.500" cy="40" r="7" />
      <circle cx="28.500" cy="40" r="2.500" />
      <path d="M28.500 33v-3M28.500 50v-3M35.500 40h3M18.500 40h3M33.500 35l2-2M21.500 47l2-2M33.500 45l2 2M21.500 33l2 2" />
      <Light x={39} y={22.500} />
    </>
  ),
  serverless: (
    <>
      <path d="M23 10H13v44h10M41 10h10v44H41" />
      <path d="M13 10l4-3h10l-4 3M41 10l4-3h10l-4 3" {...T} />
      <path d="M35 17L23 35h8l-3 13 13-19h-8z" {...F} />
      <Light x={46} y={48} />
    </>
  ),
  sqlDb: (
    <>
      <path d="M14 15v34c0 3.900 8 7 18 7s18-3.100 18-7V15" {...F} />
      {cylinderTop}
      <path d="M14 26.500c0 3.900 8 7 18 7s18-3.100 18-7M14 38c0 3.900 8 7 18 7s18-3.100 18-7" />
      <Light x={44} y={50} />
    </>
  ),
  nosqlDb: (
    <>
      <path d="M11 14v8c0 3.300 8 6 18 6s18-2.700 18-6v-8" {...F} />
      <ellipse cx="29" cy="14" rx="18" ry="6" {...T} />
      <path d="M17 30.500v7c0 3.300 8 6 18 6s18-2.700 18-6v-7c0 3.300-8 6-18 6s-18-2.700-18-6z" {...F} />
      <path d="M11 46v5c0 3.300 8 6 18 6s18-2.700 18-6v-5c0 3.300-8 6-18 6s-18-2.700-18-6z" {...F} />
      <Light x={42} y={22} />
    </>
  ),
  cache: (
    <>
      <path d="M15 17l4-4h34v34l-4 4" {...T} />
      <rect x="15" y="17" width="34" height="34" rx="4" {...F} />
      <path d="M22 17V9M32 17V9M42 17V9M22 59v-8M32 59v-8M42 59v-8M15 25H7M15 34H7M15 43H7M57 25h-8M57 34h-8M57 43h-8" />
      <path d="M35 22L24 36h7l-2 10 11-15h-7z" {...T} />
      <Light x={43} y={45} />
    </>
  ),
  search: (
    <>
      <path d="M10 15v32c0 3.600 7 6.500 16 6.500 2 0 4-.2 6-.5M42 15v11" />
      <path d="M10 15v32c0 3.600 7 6.500 16 6.500S42 50.600 42 47V15" fill="currentColor" fillOpacity="0.1" stroke="none" />
      <ellipse cx="26" cy="15" rx="16" ry="6.500" {...T} />
      <path d="M10 31c0 3.600 7 6.500 16 6.500" />
      <circle cx="40" cy="39" r="11" style={{ fill: 'var(--ink-800)' }} />
      <circle cx="40" cy="39" r="11" {...F} />
      <path d="M48 47l9 9" strokeWidth="3" />
      <Light x={40} y={39} />
    </>
  ),
  objectStore: (
    <>
      <path d="M10 22l5 29c.5 3 8 5 17 5s16.500-2 17-5l5-29" {...F} />
      <ellipse cx="32" cy="20" rx="23" ry="8" {...T} />
      <path d="M13 36c3 3 10 5 19 5s16-2 19-5" />
      <path d="M26 17.500h12" />
      <Light x={42} y={49} />
    </>
  ),
  queue: (
    <>
      <rect x="5" y="36" width="54" height="13" rx="6.500" {...F} />
      <circle cx="12" cy="42.500" r="3" /><circle cx="25" cy="42.500" r="3" /><circle cx="39" cy="42.500" r="3" /><circle cx="52" cy="42.500" r="3" />
      <path d="M10 49l-2 7M54 49l2 7" />
      <path d="M11 24h10v12H11zM27 24h10v12H27zM43 24h10v12H43z" {...T} />
      <path d="M11 24l3-3h10l-3 3M27 24l3-3h10l-3 3M43 24l3-3h10l-3 3M24 21v12l-3 3M40 21v12l-3 3M56 21v12l-3 3" />
      <Light x={48} y={30} />
    </>
  ),
  stream: (
    <>
      <rect x="6" y="14" width="52" height="10" rx="3" {...F} />
      <rect x="6" y="28" width="52" height="10" rx="3" {...F} />
      <rect x="6" y="42" width="52" height="10" rx="3" {...F} />
      <path d="M13 19h6M27 19h6M24 33h6M40 33h6M16 47h6M33 47h6" strokeWidth="2.500" />
      <path d="M46 16l4 3-4 3" />
      <Light x={51} y={47} />
    </>
  ),
  notifier: (
    <>
      <path d="M14 46c4-3 5-8 5-16 0-9 5-15 13-15s13 6 13 15c0 8 1 13 5 16z" {...F} />
      <path d="M32 15V9M26 52c1 3 3 4.500 6 4.500s5-1.500 6-4.500" />
      <path d="M52 14c3 3 5 7 5 12M46.500 10c1 .7 1.800 1.400 2.500 2" />
      <Light x={32} y={38} />
    </>
  ),
  rateLimiter: (
    <>
      <path d="M8 14h48L38 34v16l-12 7V34z" {...F} />
      <ellipse cx="32" cy="14" rx="24" ry="5" {...T} />
      <path d="M19 43h26" strokeWidth="3" />
      <Light x={32} y={27} />
    </>
  ),
  circuitBreaker: (
    <>
      <path d="M7 42h11M46 42h11" />
      <path d="M12 48l4-4h36l-4 4z" {...T} />
      <rect x="12" y="48" width="36" height="8" rx="1.500" {...F} />
      <circle cx="22" cy="42" r="4" {...T} /><circle cx="42" cy="42" r="4" {...T} />
      <path d="M22 38l18-24" strokeWidth="3" />
      <circle cx="41" cy="13" r="3.500" {...F} />
      <Light x={30} y={52} />
    </>
  ),
  paymentGateway: (
    <>
      <path d="M7 18l4-4h46v30l-4 4" {...T} />
      <rect x="7" y="18" width="46" height="30" rx="4" {...F} />
      <rect x="13" y="26" width="12" height="9" rx="2" {...T} />
      <path d="M13 30.500h12M19 26v9M13 41h14" />
      <path d="M34 34l4 4 8-9" strokeWidth="2" />
      <Light x={46} y={42} />
    </>
  ),
  mapsService: (
    <>
      <path d="M7 18l16-6 18 6 16-6v36l-16 6-18-6-16 6z" {...F} />
      <path d="M23 12v36M41 18v36" />
      <path d="M32 38s-8-7.500-8-13.500a8 8 0 0116 0C40 30.500 32 38 32 38z" style={{ fill: 'var(--ink-800)' }} />
      <circle cx="32" cy="24.500" r="3" />
      <Light x={49} y={44} />
    </>
  ),
};

interface Props {
  kind: NodeKind;
  size?: number;
  cracked?: boolean;
  /** 0 to 1: how full a queue is, drawn like rising liquid. */
  fill?: number;
  className?: string;
}

export function NodeArt({ kind, size = 56, cracked, fill, className }: Props) {
  return (
    <svg
      viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      style={{ color: `var(--tone-${FAMILY[kind]})` }}
    >
      {fill !== undefined && fill > 0.01 && (
        <rect x="6" y={56 - 44 * fill} width="52" height={44 * fill} rx="3" stroke="none" style={{ fill: fill > 0.7 ? 'var(--signal-bad)' : fill > 0.4 ? 'var(--signal-warn)' : 'var(--signal-ok)', opacity: 0.22 }} />
      )}
      {ART[kind]}
      {cracked && <path d="M36 4l-8 18 8 7-10 14 6 5-6 13" style={{ stroke: 'var(--signal-bad)' }} strokeWidth="1.5" />}
    </svg>
  );
}
