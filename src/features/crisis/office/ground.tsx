/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Everything behind the furniture: the street, the parking, the floors and the two back walls. */
import { LOGOS } from '../logos';
import { at, Flat, line, OnX, OnY, onWallX, onWallY, path } from './iso';
import { Bench, Car, Tower, Tree, Lamp } from './props';

/** The office floor, in squares. */
export const W = 28;
export const D = 18;
export const WALL = 96;

export const ROOMS = [
  { name: 'War room', x: 0, y: 0, w: 7.6, d: 7.6 },
  { name: 'Operations', x: 7.6, y: 0, w: 11.8, d: 7.6 },
  { name: 'Server hall', x: 19.4, y: 0, w: 8.6, d: 7.6 },
  { name: 'Break room', x: 0, y: 10, w: 8.4, d: 8 },
  { name: 'Lobby', x: 8.4, y: 10, w: 8.6, d: 8 },
  { name: 'Library', x: 17, y: 10, w: 4.8, d: 8 },
  { name: 'CEO', x: 21.8, y: 10, w: 6.2, d: 8 },
] as const;

const PAINT = ['#d9534a', '#e9b44c', '#e8e9ec', '#3f8f86', '#3d5a80', '#2f3442', '#c7ccd6', '#8a5fb0'];
/** Flower beds on the grass, each a soft patch dotted with colour. */
const BEDS: [number, number][] = [[3, 28.4], [22, 28.6], [31.4, -1.5], [31.4, 14]];
const BLOOMS = ['#f2778f', '#ffd35c', '#fff', '#b58cf0'];

/** Lines every `step` squares across a patch of floor. */
function Grid({ x, y, w, d, step, alongX = true, alongY = true, ...rest }: { x: number; y: number; w: number; d: number; step: number; alongX?: boolean; alongY?: boolean } & Omit<React.SVGProps<SVGPathElement>, 'd'>) {
  let out = '';
  if (alongX) for (let v = y + step; v < y + d - 0.01; v += step) out += line(at(x, v), at(x + w, v));
  if (alongY) for (let u = x + step; u < x + w - 0.01; u += step) out += line(at(u, y), at(u, y + d));
  return <path d={out} fill="none" {...rest} />;
}

function Outside() {
  const road = (x: number, y: number, w: number, d: number) => <Flat x={x} y={y} w={w} d={d} fill="url(#of-asphalt)" />;
  return (
    <g>
      <Flat x={-30} y={-30} w={92} d={80} fill="url(#of-grass)" />
      {BEDS.map(([x, y], b) => {
        const [cx, cy] = at(x, y);
        return (
          <g key={b}>
            <ellipse cx={cx} cy={cy} rx="34" ry="17" fill="#5f8a4b" />
            {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={cx + ((i * 23) % 52) - 26} cy={cy + ((i * 11) % 22) - 11} r="2.800" fill={BLOOMS[(i + b) % BLOOMS.length]} />)}
          </g>
        );
      })}

      {/* A small park across the front road */}
      <Flat x={-4} y={30} w={24} d={2} fill="url(#of-paving)" />
      <Flat x={7} y={26.6} w={2} d={12} fill="url(#of-paving)" />
      <ellipse cx={at(3, 34)[0]} cy={at(3, 34)[1]} rx="96" ry="48" fill="#cfc8ba" />
      <ellipse cx={at(3, 34)[0]} cy={at(3, 34)[1]} rx="84" ry="41" fill="#7db4d8" />
      <path d={`M${at(3, 34)[0] - 50} ${at(3, 34)[1] - 8}q18-8 36 0M${at(3, 34)[0] + 4} ${at(3, 34)[1] + 12}q18-8 36 0`} stroke="#d6ecf8" strokeWidth="2" fill="none" />
      {[[-2, 28.6], [1, 28.2], [13, 28.4], [17, 28.2], [-3, 33.5], [11.5, 33], [15, 34.5], [19, 33], [9, 37.5], [13.5, 38]].map(([x, y], i) => <Tree key={i} x={x!} y={y!} size={0.8 + (i % 3) * 0.15} pine={i % 4 === 2} />)}
      <Bench x={10} y={29.2} /><Bench x={4} y={29.2} />

      {/* Neighbouring blocks across the other two roads */}
      <Tower x={39.5} y={-2} w={4} d={5} h={120} color="#b7a8c9" />
      <Tower x={39.5} y={7} w={4} d={5} h={72} color="#c9b89c" />
      <Tower x={39.5} y={15} w={4} d={4} h={96} color="#9fb6b2" />
      <Tower x={6} y={-18} w={6} d={4} h={96} color="#c98f74" />
      <Tower x={15} y={-18} w={5} d={4} h={144} color="#a9b4c9" />
      <Tower x={23} y={-17} w={5} d={4} h={72} color="#cbb9a2" />

      {/* Pavement around the building, with a kerb */}
      <Flat x={-2.45} y={-2.45} w={W + 4.9} d={D + 4.9} fill="#d9d5cc" />
      <Flat x={-2.2} y={-2.2} w={W + 4.4} d={D + 4.4} fill="url(#of-paving)" />

      {/* Parking behind and to the left, roads in front and to the right */}
      {road(-3, -9, 36, 6)}
      <path d={Array.from({ length: 13 }, (_, i) => line(at(-2 + i * 2.7, -7.4), at(-2 + i * 2.7, -4.2))).join('') + line(at(-2, -4.2), at(30.4, -4.2))} stroke="#e8e9ec" strokeWidth="1.800" />
      {road(-10, -3, 6.5, 26)}
      <path d={Array.from({ length: 10 }, (_, i) => line(at(-8.4, -2 + i * 2.2), at(-5.2, -2 + i * 2.2))).join('') + line(at(-5.2, -2), at(-5.2, 17.8))} stroke="#e8e9ec" strokeWidth="1.800" />
      {road(-30, D + 3.2, 92, 5.4)}
      <Flat x={-30} y={D + 3.2} w={92} d={0.25} fill="#dedbd4" />
      <Flat x={-30} y={D + 8.35} w={92} d={0.25} fill="#dedbd4" />
      <path d={line(at(-30, D + 3.7), at(62, D + 3.7)) + line(at(-30, D + 8.1), at(62, D + 8.1))} stroke="#e8e9ec" strokeWidth="1.400" opacity="0.7" />
      <path d={line(at(-30, D + 5.9), at(62, D + 5.9))} stroke="#f0d36a" strokeWidth="2.500" strokeDasharray="22 16" />
      {Array.from({ length: 6 }, (_, i) => <Flat key={i} x={11.4 + i * 0.62} y={D + 3.6} w={0.35} d={4.6} fill="#efede7" />)}
      {road(W + 4.5, -30, 5, 80)}
      <path d={line(at(W + 7, -30), at(W + 7, 50))} stroke="#f0d36a" strokeWidth="2.500" strokeDasharray="22 16" />
      <path d={line(at(W + 4.8, -30), at(W + 4.8, 50)) + line(at(W + 9.2, -30), at(W + 9.2, 50))} stroke="#e8e9ec" strokeWidth="1.400" opacity="0.7" />
      {[[5, D + 4.7], [20.5, D + 7.2], [W + 8, 6], [12, -3.6]].map(([x, y], i) => {
        const [cx, cy] = at(x!, y!);
        return <g key={i}><ellipse cx={cx} cy={cy} rx="11" ry="5.500" fill="#3a3f4b" stroke="#6b7180" /><path d={`M${cx - 7} ${cy}h14M${cx} ${cy - 3}v6`} stroke="#6b7180" /></g>;
      })}

      {[0, 1, 3, 4, 6, 7, 9, 10].map((i, n) => <Car key={i} x={-1.75 + i * 2.7} y={-6.6} color={PAINT[(n * 3) % PAINT.length]!} along="y" kind={n === 2 ? 'van' : 'car'} />)}
      {[0, 2, 3, 5, 6, 8].map((i, n) => <Car key={i} x={-8.1} y={-1.5 + i * 2.2} color={n === 4 ? '#f0c23c' : PAINT[(n * 5 + 1) % PAINT.length]!} kind={n === 4 ? 'taxi' : n === 1 ? 'van' : 'car'} />)}

      <Tower x={33} y={-12} w={5} d={4} h={190} color="#cbb9a2" />
      <Tower x={-18} y={-4} w={5} d={6} h={150} color="#a9b4c9" />
      <Tower x={-17} y={8} w={4} d={5} h={96} color="#c98f74" />
      {[[-3.2, -9.8], [6, -10.2], [15, -10], [24, -10.4], [31, -4], [31.2, 3], [31, 10], [31.4, 17], [-11.5, 4], [-11.5, 12], [-11, 20]].map(([x, y], i) => <Tree key={i} x={x!} y={y!} size={0.85 + (i % 3) * 0.14} pine={i % 4 === 1} />)}
      <Lamp x={-2.8} y={-3.2} /><Lamp x={13} y={-3.2} /><Lamp x={29} y={-3.2} />
    </g>
  );
}

function Floors() {
  const rug = (x: number, y: number, w: number, d: number, fill: string, edge: string) => (
    <>
      <Flat x={x} y={y} w={w} d={d} fill={fill} />
      <Flat x={x + 0.3} y={y + 0.3} w={w - 0.6} d={d - 0.6} fill="none" stroke={edge} strokeWidth="1.800" />
      <Flat x={x + 0.45} y={y + 0.45} w={w - 0.9} d={d - 0.9} fill="none" stroke={edge} strokeWidth="0.700" />
    </>
  );
  return (
    <g>
      {/* Wooden boards everywhere, then each room's own floor */}
      <Flat x={0} y={0} w={W} d={D} fill="url(#of-wood)" />

      {rug(0.6, 0.6, 6.4, 6.4, 'url(#of-navy)', '#8fa0c8')}

      {/* Operations carpet */}
      <Flat x={7.9} y={0.2} w={11.2} d={7.2} fill="url(#of-teal)" stroke="#346563" strokeWidth="2" />
      <Flat x={12.5} y={3.5} w={2.2} d={3.7} fill="url(#of-moss)" />

      {/* Server hall: raised tiles with a warning edge */}
      <Flat x={19.6} y={0} w={8.4} d={7.4} fill="url(#of-raised)" />
      <Flat x={19.75} y={0.15} w={8.1} d={7.1} fill="none" stroke="#2b2f3a" strokeWidth="4" />
      <Flat x={19.75} y={0.15} w={8.1} d={7.1} fill="none" stroke="#f0c23c" strokeWidth="4" strokeDasharray="10 9" />
      {[[21, 2.9], [23.6, 2.9], [21, 5.9], [23.6, 5.9]].map(([x, y], i) => <g key={i}><Flat x={x!} y={y!} w={0.7} d={0.7} fill="#8e96a6" /><Grid x={x!} y={y!} w={0.7} d={0.7} step={0.14} alongY={false} stroke="#4f586a" /></g>)}
      {/* Cables run under glass to the racks */}
      <path d={line(at(19.9, 2.5), at(26.6, 2.5)) + line(at(19.9, 4.8), at(26.6, 4.8))} stroke="#3f8fd0" strokeWidth="2.500" opacity="0.55" />
      <path d={line(at(19.9, 2.62), at(26.6, 2.62)) + line(at(19.9, 4.92), at(26.6, 4.92))} stroke="#e9b44c" strokeWidth="1.600" opacity="0.6" />

      <Flat x={0} y={10} w={8.4} d={8} fill="url(#of-checker)" />

      {/* Lobby stone, with a mat at the door */}
      <Flat x={8.4} y={13.2} w={8.6} d={4.8} fill="url(#of-stone)" />
      <Flat x={11.2} y={16.2} w={2.6} d={1.6} fill="#353c52" />
      <Flat x={11.35} y={16.35} w={2.3} d={1.3} fill="none" stroke="#8d99b8" strokeWidth="1" strokeDasharray="5 3" />

      {/* Library carpet and the CEO's floor */}
      <Flat x={17} y={10} w={4.8} d={8} fill="url(#of-brown)" />
      {rug(17.5, 11.6, 3.8, 5.4, 'url(#of-red)', '#e8bd73')}
      <Flat x={21.8} y={10} w={6.2} d={8} fill="url(#of-wood)" />
      <Flat x={21.8} y={10} w={6.2} d={8} fill="#3b1f10" opacity="0.22" />
      {rug(22.8, 11.4, 4.4, 5.2, 'url(#of-slate)', '#a3b0d0')}

      <Flat x={9} y={10.6} w={6.8} d={2.2} fill="#c96f55" opacity="0.55" />

      {/* Shade where the floor meets a wall, and sun through the windows */}
      <Flat x={0} y={0} w={W} d={0.55} fill="#2a1c22" opacity="0.14" />
      <Flat x={0} y={0} w={W} d={0.22} fill="#2a1c22" opacity="0.18" />
      <Flat x={0} y={0} w={0.55} d={D} fill="#2a1c22" opacity="0.14" />
      <Flat x={0} y={0} w={0.22} d={D} fill="#2a1c22" opacity="0.18" />
      {[8.2, 10.6, 13, 15.4].map((y) => <path key={y} d={path(at(0, y + 0.1), at(0, y + 1.9), at(3.4, y + 2.9), at(3.4, y + 1.1))} fill="url(#of-sun)" />)}
    </g>
  );
}

/** A clock, a poster, a window: flat things hung on the walls. */
/** The company's signboard, standing on top of the left wall where the whole street can read it. */
function Signboard({ company, colour }: { company: string; colour: string }) {
  const logo = LOGOS[company];
  return (
    <g transform={onWallY(0, 12.2, WALL + 76)}>
      <path d="M26 60v18M170 60v18" stroke="#3b4256" strokeWidth="5" />
      <rect width="196" height="62" rx="7" fill="#11151c" stroke={colour} strokeWidth="3" />
      {logo
        ? <image href={logo.src} x="18" y="14" width="160" height="34" preserveAspectRatio="xMidYMid meet" />
        : <text x="98" y="39" fontSize="22" fontWeight="700" fill="#f6f3ec" textAnchor="middle">{company}</text>}
      <rect x="3" y="3" width="190" height="56" rx="5" fill="url(#of-sheen)" />
      {[40, 156].map((x) => <g key={x}><path d={`M${x} 0v-9`} stroke="#3b4256" strokeWidth="2" /><ellipse cx={x} cy="-10" rx="7" ry="3.500" fill="#ffe7a8" /><ellipse cx={x} cy="4" rx="26" ry="14" fill="url(#of-glow)" /></g>)}
    </g>
  );
}

/** A view of the city through a window on the left wall, drawn in the window's own pixels. */
function Window({ y }: { y: number }) {
  return (
    <g transform={onWallY(0, y + 1.95, 80)}>
      <rect width="60" height="54" fill="url(#of-sky)" />
      <path d="M0 54V36h9v8h6V26h11v14h7v-8h10v10h6V30h11v24z" fill="#9db4d1" />
      <path d="M3 39h3v3H3zM18 30h3v3h-3zM18 36h3v3h-3zM51 34h3v3h-3zM51 40h3v3h-3z" fill="#eef6ff" />
      <path d="M6 4l16 0L8 50H4zM28 4h5L19 50h-5z" fill="#fff" opacity="0.22" />
      <path d="M30 0V54M0 18H60" stroke="#f7f4ee" strokeWidth="2.500" />
      <rect width="60" height="54" fill="none" stroke="#f7f4ee" strokeWidth="3.500" />
      <rect x="-4" y="54" width="68" height="5" rx="1" fill="#e7e1d5" />
    </g>
  );
}

function Walls({ colour }: { colour: string }) {
  return (
    <g>
      <path d={path(at(0, 0), at(0, D), at(0, D, WALL), at(0, 0, WALL))} fill="#cfc7b9" />
      <path d={path(at(0, 0), at(W, 0), at(W, 0, WALL), at(0, 0, WALL))} fill="#e6dfd2" />
      {/* Brick behind the break room, deep blue behind the war room, slate behind the servers */}
      <OnX x={0} y0={8} y1={D} z0={0} z1={WALL} fill="url(#of-brick)" />
      <OnY x0={0} x1={7.4} y={0} z0={0} z1={WALL} fill="#46537a" />
      <OnY x0={19.4} x1={W} y={0} z0={0} z1={WALL} fill="#59647c" />
      {/* Light falls from the top, and the company's colour runs round the room */}
      <OnY x0={0} x1={W} y={0} z0={WALL - 22} z1={WALL} fill="#fff" opacity="0.12" />
      <OnY x0={0} x1={W} y={0} z0={0} z1={26} fill="#1a1020" opacity="0.08" />
      <OnY x0={0} x1={W} y={0} z0={WALL - 9} z1={WALL - 5} fill={colour} opacity="0.9" />
      <OnX x={0} y0={0} y1={D} z0={WALL - 9} z1={WALL - 5} fill={colour} opacity="0.75" />
      <OnX x={0} y0={0} y1={D} z0={0} z1={8} fill="#6f675d" />
      <OnY x0={0} x1={W} y={0} z0={0} z1={8} fill="#7d756b" />
      {/* Wall tops */}
      <path d={path(at(0, 0, WALL), at(W, 0, WALL), at(W, -0.3, WALL), at(-0.3, -0.3, WALL), at(-0.3, D, WALL), at(0, D, WALL))} fill="#f6f1e7" stroke="#b9b0a2" strokeWidth="1" />

      {[8.2, 10.6, 13, 15.4].map((y) => <Window key={y} y={y} />)}

      {/* War room screen */}
      <g transform={onWallY(0, 5.4, 78)}>
        <rect width="128" height="46" rx="3" fill="#10151f" stroke="#2b3144" strokeWidth="4" />
        <path d="M8 24h112M8 34h112" stroke="#26304a" />
        <path d="M8 34l18-10 16 5 20-17 18 9 22-12 18 6" fill="none" stroke="#7cc4ff" strokeWidth="2" />
        <path d="M8 40l18-3 16 2 20-7 18 3 22-6 18 2" fill="none" stroke="#8be28b" strokeWidth="1.200" />
        <text x="8" y="12" fontSize="8" fontWeight="700" fill="#e9e6df">WAR ROOM</text>
        <rect x="2" y="2" width="124" height="42" fill="url(#of-sheen)" />
      </g>

      {/* Posters, notice board, clock, air conditioner, exit sign, extinguisher */}
      <g transform={onWallX(1.4, 0, 76)}><rect width="42" height="32" fill="#fbf8f1" stroke="#a97f55" strokeWidth="3" /><path d="M4 26l10-14 8 9 7-6 9 11z" fill="#5d8c8a" /><circle cx="32" cy="8" r="4" fill="#e9b44c" /></g>
      <g transform={onWallX(4.4, 0, 76)}><rect width="34" height="32" fill="#252b42" stroke="#a97f55" strokeWidth="3" /><path d="M9 8l18 8-18 8z" fill="#f6f3ec" /></g>
      <g transform={onWallY(0, 8, 74)}>
        <rect width="52" height="38" rx="2" fill="#b98a5c" stroke="#7a5536" strokeWidth="2.500" />
        {[['#ffe27a', 5, 5], ['#ff9fb2', 20, 8], ['#9fe0ff', 35, 4], ['#b6f09c', 9, 21], ['#fff', 27, 22], ['#ffc27a', 40, 19]].map(([fill, x, y], i) => <path key={i} d={`M${x} ${y}h9v10h-9z`} fill={fill as string} />)}
      </g>
      <g transform={onWallX(19.7, 0, 86)}><circle cx="10" cy="10" r="10" fill="#fff" stroke="#2b2f3a" strokeWidth="2.500" /><path d="M10 3v1.500M10 15.500V17M3 10h1.500M15.500 10H17M10 5v5l4 3" stroke="#2b2f3a" strokeWidth="1.400" fill="none" /></g>
      {[1.6, 23].map((x) => <g key={x} transform={onWallX(x + 1.6, 0, 40)}><rect width="34" height="12" rx="3" fill="#f4f5f7" stroke="#b7bcc8" /><path d="M4 8h26" stroke="#8c93a6" strokeWidth="2" strokeDasharray="3 2" /></g>)}
      <g transform={onWallX(27, 0, 80)}><rect width="24" height="11" rx="1.500" fill="#2f9e64" /><text x="12" y="8.500" fontSize="8" textAnchor="middle" fill="#fff">EXIT</text></g>
      <OnY x0={19.45} x1={19.65} y={0.02} z0={22} z1={44} fill="#d9443c" />
      <OnY x0={19.5} x1={19.6} y={0.03} z0={44} z1={49} fill="#2b2f3a" />

      {/* Cable tray over the server hall */}
      <path d={`${line(at(19.8, 0.5, 90), at(27.8, 0.5, 90))}${line(at(19.8, 0.9, 90), at(27.8, 0.9, 90))}${Array.from({ length: 20 }, (_, i) => line(at(19.9 + i * 0.41, 0.5, 90), at(19.9 + i * 0.41, 0.9, 90))).join('')}`} stroke="#8b93a8" strokeWidth="1.600" fill="none" />
      <path d={`${line(at(19.8, 0.55, 92), at(27.8, 0.55, 92))}`} stroke="#3f8fd0" strokeWidth="2.200" />
      <path d={`${line(at(19.8, 0.75, 92), at(27.8, 0.75, 92))}`} stroke="#e9b44c" strokeWidth="2.200" />
    </g>
  );
}

export const Ground = ({ company, colour }: { company: string; colour: string }) => (
  <g>
    <Outside />
    <Floors />
    <Walls colour={colour} />
    <Signboard company={company} colour={colour} />
  </g>
);
