/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * Paints shared by the whole office. Each floor texture is one small tile that the browser
 * repeats, so a detailed floor costs a single shape.
 */
import type { ReactNode } from 'react';

/** Lays a tile drawn in floor squares flat onto the isometric floor. */
const FLOOR = 'matrix(32 16 -32 16 0 0)';

const Tile = ({ id, w, h = w, children }: { id: string; w: number; h?: number; children: ReactNode }) => (
  <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={FLOOR}>{children}</pattern>
);

/** Fixed, not random, so the floor looks the same every time. */
const SPECKS: [number, number][] = [[0.07, 0.11], [0.31, 0.64], [0.52, 0.27], [0.83, 0.81], [0.68, 0.06], [0.19, 0.88], [0.91, 0.43], [0.44, 0.49], [0.74, 0.58], [0.12, 0.39]];
const Speckle = ({ size, light, dark, dot = 0.035 }: { size: number; light: string; dark: string; dot?: number }) => (
  <>{SPECKS.map(([x, y], i) => <rect key={i} x={x * size} y={y * size} width={dot} height={dot} fill={i % 2 ? light : dark} />)}</>
);

const PLANKS = ['#c8935c', '#bb8350', '#d29f68', '#b47d4b', '#cd9a63'];
/** Where each row of boards is joined. */
const JOINTS = [[0, 1.5, 3.1], [0, 0.8, 2.4], [0, 2, 3.4], [0, 1.1, 2.9]];

export function OfficeDefs() {
  return (
    <defs>
      <Tile id="of-wood" w={4} h={2}>
        {JOINTS.flatMap((joints, row) => joints.map((from, i) => (
          <rect key={`${row}-${i}`} x={from} y={row * 0.5} width={(joints[i + 1] ?? 4) - from} height={0.5} fill={PLANKS[(row * 2 + i) % PLANKS.length]} />
        )))}
        <path d="M0 0H4M0 .5H4M0 1H4M0 1.5H4M0 2H4M1.5 0v.5M3.1 0v.5M.8 .5v.5M2.4 .5v.5M2 1v.5M3.4 1v.5M1.1 1.5v.5M2.9 1.5v.5" stroke="#7d5230" strokeWidth="0.024" opacity="0.55" />
        <path d="M.2 .17h.9M1.9 .31h.8M.1 .72h.5M2.7 .66h1M.9 1.2h.8M2.3 1.31h.7M.3 1.7h.6M3.1 1.78h.7" stroke="#8a5a34" strokeWidth="0.014" opacity="0.4" />
      </Tile>
      {([['of-navy', '#46547a'], ['of-teal', '#4f8785'], ['of-moss', '#76977f'], ['of-red', '#9c463c'], ['of-slate', '#3f4b68'], ['of-brown', '#86634d']] as const).map(([id, base]) => (
        <Tile key={id} id={id} w={1}>
          <rect width="1.02" height="1.02" fill={base} />
          <Speckle size={1} light="rgba(255,255,255,0.14)" dark="rgba(0,0,0,0.16)" />
          <path d="M0 .5H1M.5 0V1" stroke="#000" strokeWidth="0.012" opacity="0.1" />
        </Tile>
      ))}
      <Tile id="of-checker" w={2}>
        <rect width="2.02" height="2.02" fill="#e6e0d4" />
        <path d="M1 0h1v1H1zM0 1h1v1H0z" fill="#cac1b0" />
        <path d="M0 0H2M0 1H2M0 0V2M1 0V2" stroke="#a89f8e" strokeWidth="0.028" />
        <path d="M.1 .1h.5M1.15 1.12h.5" stroke="#fff" strokeWidth="0.03" opacity="0.6" />
      </Tile>
      <Tile id="of-stone" w={3.2}>
        {[['#e4e0d8', 0, 0], ['#d9d4ca', 1.6, 0], ['#dcd8cf', 0, 1.6], ['#e8e4dd', 1.6, 1.6]].map(([fill, x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1.62} height={1.62} fill={fill as string} />)}
        <path d="M0 0H3.2M0 1.6H3.2M0 0V3.2M1.6 0V3.2" stroke="#b9b3a7" strokeWidth="0.03" />
        <path d="M.2 .9q.5-.4 1.1 .1M1.9 .3q.3 .6 .9 .5M.4 2.2q.6 .2 .8 .8M2 2.6q.4-.5 1-.3" stroke="#b7b0a2" strokeWidth="0.018" fill="none" />
      </Tile>
      <Tile id="of-raised" w={0.7}>
        <rect width="0.72" height="0.72" fill="#cbd2dc" />
        <path d="M.02 .68V.02H.68" stroke="#eef2f7" strokeWidth="0.035" fill="none" />
        <path d="M.69 .02V.69H.02" stroke="#939db0" strokeWidth="0.035" fill="none" />
        <path d="M.09 .09h.04M.57 .09h.04M.09 .59h.04M.57 .59h.04" stroke="#7f8a9e" strokeWidth="0.04" />
      </Tile>
      <Tile id="of-grass" w={2}>
        <rect width="2.02" height="2.02" fill="#7ba463" />
        <Speckle size={2} light="#94bb77" dark="#668f52" dot={0.09} />
        <path d="M.5 .4l.06-.14.05 .14M1.4 1.5l.06-.14.05 .14M1.7 .6l.05-.12.05 .12" stroke="#5b8548" strokeWidth="0.035" fill="none" />
      </Tile>
      <Tile id="of-asphalt" w={1.5}>
        <rect width="1.52" height="1.52" fill="#4a4f5d" />
        <Speckle size={1.5} light="#5c6272" dark="#3d424e" dot={0.06} />
      </Tile>
      <Tile id="of-paving" w={2.6}>
        {[['#bfbab0', 0, 0], ['#b4afa5', 1.3, 0], ['#b9b4aa', 0, 1.3], ['#c5c0b7', 1.3, 1.3]].map(([fill, x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1.32} height={1.32} fill={fill as string} />)}
        <path d="M0 0H2.6M0 1.3H2.6M0 0V2.6M1.3 0V2.6" stroke="#98928a" strokeWidth="0.035" />
      </Tile>
      {/* Brick, laid along the left wall */}
      <pattern id="of-brick" width="32" height="16" patternUnits="userSpaceOnUse" patternTransform="matrix(1 -0.5 0 1 0 0)">
        <rect width="32" height="16" fill="#b5684f" />
        <path d="M0 0H32M0 8H32M8 0V8M24 8V16" stroke="#d9c3b1" strokeWidth="1" opacity="0.75" />
        <path d="M10 2h12v4H10zM26 10h6v4h-6z" fill="#a85c45" />
      </pattern>

      <radialGradient id="of-shadow">
        <stop offset="0" stopColor="#130d1c" stopOpacity="0.5" />
        <stop offset="0.62" stopColor="#130d1c" stopOpacity="0.28" />
        <stop offset="1" stopColor="#130d1c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="of-glow">
        <stop offset="0" stopColor="#ffdc92" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffdc92" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="of-sun" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff0bd" stopOpacity="0.45" />
        <stop offset="1" stopColor="#fff0bd" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="of-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8fc3f2" />
        <stop offset="1" stopColor="#e6f4ff" />
      </linearGradient>
      <linearGradient id="of-sheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}
