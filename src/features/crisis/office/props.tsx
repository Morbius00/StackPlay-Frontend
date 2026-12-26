/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** The things in and around the office. Each is drawn from a floor position. */
import { at, Box, Flat, line, OnX, OnY, path, shade } from './iso';

const Shadow = ({ x, y, rx, ry = rx / 2 }: { x: number; y: number; rx: number; ry?: number }) => {
  const [cx, cy] = at(x, y);
  return <ellipse cx={cx} cy={cy} rx={rx * 1.3} ry={ry * 1.3} fill="url(#of-shadow)" />;
};

// ---------- people ----------

export interface Looks {
  shirt: string;
  hair: string;
  skin: string;
  style?: 'short' | 'long' | 'bun';
  wears?: 'glasses' | 'headset';
}

const TROUSERS = { short: '#39425a', long: '#4a4054', bun: '#57504a' };

/** One person, feet at the origin. Seated people show their back to us. */
export function Figure({ shirt, hair, skin, style = 'short', wears, seated, walking }: Looks & { seated?: boolean; walking?: boolean }) {
  return (
    <g>
      {!seated && (
        <g strokeLinecap="round">
          <path className={walking ? 'office-leg' : undefined} d="M-3.500-14L-4-2" stroke={TROUSERS[style]} strokeWidth="5" />
          <path className={walking ? 'office-leg office-leg-2' : undefined} d="M3.500-14L4-2" stroke={shade(TROUSERS[style], 0.8)} strokeWidth="5" />
          <path d="M-5.500-1h3M3-1h3.500" stroke="#1d1a1f" strokeWidth="3.200" />
        </g>
      )}
      <g transform={seated ? 'translate(0 5)' : undefined}>
        <path d="M-8-14v-13q0-7 8-7t8 7v13q-8 4-16 0z" fill={shirt} />
        <path d="M0-34q8 0 8 7v13q-4 2-8 2z" fill="#000" opacity="0.16" />
        <path d="M-6-32q-2 2-2 6v11" stroke="#fff" strokeWidth="1.200" opacity="0.22" fill="none" />
        <path d="M-9-28q-3 7-1 13M9-28q3 7 1 13" stroke={shade(shirt, 0.82)} strokeWidth="3.800" strokeLinecap="round" fill="none" />
        <circle cx="-10" cy="-14" r="2.100" fill={skin} /><circle cx="10" cy="-14" r="2.100" fill={skin} />
        <rect x="-2.500" y="-37" width="5" height="5" fill={shade(skin, 0.82)} />
        {!seated && (
          <>
            <path d="M-4-34L0-29.500L4-34" stroke={shade(shirt, 1.45)} strokeWidth="1.800" fill="none" />
            <path d="M-3-31L0-23L3-31" stroke="#2b2f3c" strokeWidth="0.700" fill="none" />
            <rect x="-2" y="-23" width="4" height="5" rx="0.800" fill="#f4f2ec" />
          </>
        )}
        <circle cy="-41" r="6.600" fill={skin} />
        <path d="M-6.600-41a1.500 1.800 0 1 0 0 .1M6.600-41a1.500 1.800 0 1 0 0 .1" fill={shade(skin, 0.9)} />
        {seated ? (
          <path d="M-7-41a7 7 0 0 1 14 0q0 5-3 6.500q-4 2-8 0q-3-1.500-3-6.500z" fill={hair} />
        ) : (
          <>
            <path d="M-7-41a7 7 0 0 1 14 0q-3-4-8-3q-4 0-6 3z" fill={hair} />
            <path d="M-3.600-42.200h2.400M1.200-42.200h2.400" stroke={shade(hair, 0.7)} strokeWidth="0.700" />
            <g fill="#2b2320"><circle cx="-2.400" cy="-40.200" r="0.900" /><circle cx="2.400" cy="-40.200" r="0.900" /></g>
            <path d="M-2-37.200q2 1.300 4 0" stroke={shade(skin, 0.6)} strokeWidth="0.800" fill="none" />
          </>
        )}
        <path d="M-4.500-46q3-2.500 7-1" stroke="#fff" strokeWidth="1.200" opacity="0.22" fill="none" />
        {style === 'long' && <path d="M-7-42q-2.500 8-.5 14h3.500v-11zM7-42q2.500 8 .5 14H4v-11z" fill={hair} />}
        {style === 'bun' && <circle cy="-49" r="3.400" fill={hair} />}
        {wears === 'glasses' && !seated && <path d="M-4.500-41.500h3.600v2.700h-3.600zM.9-41.500h3.600v2.700H.9zM-.9-40.600H.9" stroke="#23262f" strokeWidth="0.800" fill="none" />}
        {wears === 'headset' && (
          <>
            <path d="M-7.200-41a7.200 7.800 0 0 1 14.400 0" stroke="#23262f" strokeWidth="1.600" fill="none" />
            <path d="M-7.200-43v5M7.200-43v5" stroke="#3b4256" strokeWidth="3.200" strokeLinecap="round" />
          </>
        )}
      </g>
    </g>
  );
}

export const AlertMark = () => (
  <g className="office-alert">
    <circle r="8" fill="#ff5a5f" stroke="#fff" strokeWidth="1.500" />
    <path d="M0-4v5M0 4v.1" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" />
  </g>
);

// ---------- furniture ----------

export function Chair({ x, y, color = '#3d4456', back = 'front' }: { x: number; y: number; color?: string; back?: 'front' | 'rear' | 'left' | 'right' }) {
  const b = {
    front: { x: x - 0.28, y: y + 0.2, w: 0.56, d: 0.1 }, rear: { x: x - 0.28, y: y - 0.3, w: 0.56, d: 0.1 },
    left: { x: x - 0.3, y: y - 0.28, w: 0.1, d: 0.56 }, right: { x: x + 0.2, y: y - 0.28, w: 0.1, d: 0.56 },
  }[back];
  const first = back === 'rear' || back === 'left';
  const rest = (
    <>
      <Box {...b} z={15} h={15} fill={color} />
      <path d={line(at(b.x + 0.05, b.y + b.d / 2, 31), at(b.x + b.w - 0.05, b.y + b.d / 2, 31))} stroke={shade(color, 1.25)} strokeWidth="3" strokeLinecap="round" />
    </>
  );
  const feet: [number, number][] = [[x - 0.32, y], [x + 0.32, y], [x, y - 0.32], [x, y + 0.32], [x + 0.2, y + 0.22]];
  return (
    <>
      <Shadow x={x} y={y} rx={14} />
      <path d={feet.map(([u, v]) => line(at(x, y, 4), at(u, v, 2))).join('')} stroke="#23262f" strokeWidth="2" fill="none" />
      <path d={feet.map(([u, v]) => line(at(u, v, 1.5), at(u + 0.01, v, 1.5))).join('')} stroke="#14161d" strokeWidth="4" strokeLinecap="round" />
      <path d={line(at(x, y, 4), at(x, y, 10))} stroke="#8b91a1" strokeWidth="2.600" />
      {first && rest}
      <Box x={x - 0.3} y={y - 0.3} w={0.6} d={0.6} z={9} h={4} fill={color} />
      {(back === 'front' || back === 'rear') && <path d={`${line(at(x - 0.33, y - 0.16, 19), at(x - 0.33, y + 0.18, 19))}${line(at(x + 0.33, y - 0.16, 19), at(x + 0.33, y + 0.18, 19))}`} stroke="#23262f" strokeWidth="2.400" strokeLinecap="round" />}
      {!first && rest}
    </>
  );
}

const CODE = ['#7cc4ff', '#8be28b', '#f2c46d', '#c9a2ff', '#7cc4ff'];
/** A desk whose screens face us; whoever uses it sits on the near side. */
export function Desk({ x, y, w = 1.8, glow, wood = '#c99b6d', lamp, second = true }: { x: number; y: number; w?: number; glow: string; wood?: string; lamp?: boolean; second?: boolean }) {
  const broken = glow === '#ff5a5f';
  const variant = Math.abs(Math.round(x * 2 + y)) % 3;
  /** What is on a screen: code, a chart or bars; a warning when things are broken. */
  const content = (sx: number, kind: number) => {
    const on = (u: number, z: number) => at(sx + u, y + 0.254, z);
    if (broken) return (
      <>
        <path d={path(on(0.33, 42), on(0.45, 33), on(0.21, 33))} fill="#ff5a5f" />
        <path d={`${line(on(0.33, 39.5), on(0.33, 36.5))}${line(on(0.33, 35), on(0.335, 34.6))}`} stroke="#2a0b10" strokeWidth="1.400" />
      </>
    );
    if (kind === 0) return <>{[41, 38.5, 36, 33.5].map((z, i) => <path key={z} d={line(on(0.1 + (i % 3 ? 0.06 : 0), z), on(0.54 - ((i * 5 + variant) % 4) * 0.07, z))} stroke={CODE[(i + variant) % CODE.length]} strokeWidth="1.200" />)}</>;
    if (kind === 1) return (
      <>
        <path d={line(on(0.09, 34), on(0.18, 37), on(0.27, 35.5), on(0.36, 40), on(0.45, 38), on(0.56, 42))} stroke="#8be28b" strokeWidth="1.300" fill="none" />
        <path d={line(on(0.09, 33), on(0.56, 33))} stroke="#3b4a66" strokeWidth="0.800" />
      </>
    );
    return <>{[5, 8, 6, 9, 7].map((h, i) => <path key={i} d={line(on(0.13 + i * 0.1, 33), on(0.13 + i * 0.1, 33 + h))} stroke={i === 3 ? '#f2c46d' : '#7cc4ff'} strokeWidth="2.200" />)}</>;
  };
  const screen = (sx: number, key: string, kind: number) => (
    <g key={key}>
      <Box x={sx + 0.22} y={y + 0.2} w={0.22} d={0.14} z={22} h={1.5} fill="#2b2f3a" />
      <Box x={sx + 0.29} y={y + 0.21} w={0.08} d={0.06} z={23} h={5} fill="#20232d" />
      <Box x={sx} y={y + 0.18} w={0.66} d={0.07} z={27} h={19} fill="#23262f" />
      <OnY x0={sx + 0.04} x1={sx + 0.62} y={y + 0.252} z0={29} z1={44} fill={broken ? '#2a0f16' : '#0f1626'} />
      {content(sx, kind)}
      <OnY x0={sx + 0.04} x1={sx + 0.62} y={y + 0.255} z0={29} z1={44} fill="url(#of-sheen)" />
    </g>
  );
  const mug = at(x + 0.2, y + 0.66, 28);
  return (
    <>
      <Shadow x={x + w / 2} y={y + 0.65} rx={w * 30} ry={w * 14} />
      <Box x={x + 0.08} y={y + 0.1} w={0.09} d={0.7} h={18} fill="#4b5061" />
      <Box x={x + w - 0.17} y={y + 0.1} w={0.09} d={0.7} h={18} fill="#4b5061" />
      <Box x={x} y={y} w={w} d={0.9} z={18} h={4} fill={wood} />
      <path d={`${line(at(x + 0.1, y + 0.45, 22.3), at(x + w - 0.2, y + 0.45, 22.3))}${line(at(x + 0.3, y + 0.78, 22.3), at(x + w - 0.6, y + 0.78, 22.3))}`} stroke="#000" strokeWidth="0.700" opacity="0.14" />
      <Box x={x + w - 0.55} y={y + 0.3} w={0.4} d={0.5} z={2} h={15} fill="#d5d2cc" />
      <path d={`${line(at(x + w - 0.45, y + 0.803, 13), at(x + w - 0.25, y + 0.803, 13))}${line(at(x + w - 0.45, y + 0.803, 7), at(x + w - 0.25, y + 0.803, 7))}`} stroke="#6b7286" strokeWidth="1.200" />
      {second ? [screen(x + 0.18, 'a', variant), screen(x + 0.94, 'b', (variant + 1) % 3)] : screen(x + w / 2 - 0.33, 'a', variant)}
      <Box x={x + w / 2 - 0.37} y={y + 0.55} w={0.66} d={0.22} z={22} h={1.2} fill="#e6e3dd" />
      <path d={`${line(at(x + w / 2 - 0.33, y + 0.61, 23.3), at(x + w / 2 + 0.25, y + 0.61, 23.3))}${line(at(x + w / 2 - 0.33, y + 0.69, 23.3), at(x + w / 2 + 0.25, y + 0.69, 23.3))}`} stroke="#7c8092" strokeWidth="1.100" strokeDasharray="2 1.200" />
      <ellipse cx={at(x + w / 2 + 0.46, y + 0.67, 23)[0]} cy={at(x + w / 2 + 0.46, y + 0.67, 23)[1]} rx="3" ry="2.200" fill="#e6e3dd" />
      <Box x={x + 0.14} y={y + 0.6} w={0.13} d={0.13} z={22} h={6} fill={variant === 1 ? '#5a7fd0' : '#d9694f'} />
      <path d={`M${mug[0] + 3} ${mug[1] + 1}q4 0 1 4`} stroke={variant === 1 ? '#5a7fd0' : '#d9694f'} strokeWidth="1.300" fill="none" />
      <Flat x={x + w - 0.45} y={y + 0.48} w={0.3} d={0.32} z={22.4} fill="#fbfaf6" />
      <path d={[0.56, 0.63, 0.7].map((v) => line(at(x + w - 0.41, y + v, 22.6), at(x + w - 0.2, y + v, 22.6))).join('')} stroke="#a7abb8" strokeWidth="0.700" />
      {variant === 2 && <Flat x={x + 0.34} y={y + 0.42} w={0.15} d={0.15} z={22.5} fill="#f4d35e" />}
      {lamp && (
        <>
          <ellipse cx={at(x + w - 0.5, y + 0.45, 22)[0]} cy={at(x + w - 0.5, y + 0.45, 22)[1]} rx="20" ry="10" fill="url(#of-glow)" />
          <path d={line(at(x + w - 0.2, y + 0.2, 22), at(x + w - 0.2, y + 0.2, 40), at(x + w - 0.4, y + 0.3, 44))} stroke="#2b2f3b" strokeWidth="1.800" fill="none" />
          <ellipse cx={at(x + w - 0.45, y + 0.33, 43)[0]} cy={at(x + w - 0.45, y + 0.33, 43)[1]} rx="5" ry="3.500" fill="#f2c14b" />
        </>
      )}
    </>
  );
}

export function Plant({ x, y, tall }: { x: number; y: number; tall?: boolean }) {
  const [px, py] = at(x, y, 16);
  return (
    <>
      <Shadow x={x} y={y} rx={15} />
      <Box x={x - 0.2} y={y - 0.2} w={0.4} d={0.4} h={15} fill={tall ? '#e4dfd6' : '#c8694a'} top="#4a3226" />
      <Box x={x - 0.23} y={y - 0.23} w={0.46} d={0.46} z={12} h={3} fill={tall ? '#f1ede5' : '#d97a59'} top="#4a3226" />
      <g transform={`translate(${px} ${py})`}>
        {tall ? (
          <>
            <path d="M0 0V-26" stroke="#6a5138" strokeWidth="2" />
            <path d="M0-6Q-20-10-22-30Q-6-26 0-6ZM0-14Q20-16 24-34Q6-32 0-14ZM0-24Q-12-34-8-52Q4-40 0-24Z" fill="#3c8559" />
            <path d="M0-10Q18-6 22-20Q8-24 0-10ZM0-20Q-18-24-18-42Q-2-36 0-20ZM0-26Q14-34 12-50Q-2-42 0-26Z" fill="#57a874" />
            <path d="M0-6Q-12-16-22-30M0-14Q10-22 24-34M0-24Q-4-38-8-52M0-20Q-10-30-18-42M0-26Q6-38 12-50" stroke="#9fd3a8" strokeWidth="0.700" fill="none" opacity="0.7" />
          </>
        ) : (
          <>
            <circle cx="-6" cy="-6" r="8" fill="#357a50" /><circle cx="7" cy="-7" r="8" fill="#458f61" /><circle cy="-13" r="9" fill="#55a874" />
            <circle cx="-4" cy="-15" r="3.500" fill="#72c28d" /><circle cx="5" cy="-9" r="2.500" fill="#72c28d" />
          </>
        )}
      </g>
    </>
  );
}

/** A sofa with its back towards the given side. */
export function Sofa({ x, y, len, along, color }: { x: number; y: number; len: number; along: 'x' | 'y'; color: string }) {
  const cushions = Math.max(1, Math.round(len / 0.9));
  if (along === 'x') {
    return (
      <>
        <Flat x={x + 0.1} y={y + 0.15} w={len} d={1.05} fill="#1a1520" opacity="0.18" />
        <Box x={x} y={y} w={len} d={0.3} h={28} fill={color} />
        <Box x={x} y={y + 0.3} w={len} d={0.7} h={11} fill={color} />
        {Array.from({ length: cushions }, (_, i) => <Box key={i} x={x + 0.22 + (i * (len - 0.44)) / cushions} y={y + 0.32} w={(len - 0.5) / cushions} d={0.64} z={11} h={4} fill={shade(color, 1.12)} />)}
        <Box x={x} y={y + 0.3} w={0.2} d={0.72} h={19} fill={color} />
        <Box x={x + len - 0.2} y={y + 0.3} w={0.2} d={0.72} h={19} fill={color} />
        <Box x={x + len * 0.18} y={y + 0.34} w={0.32} d={0.18} z={15} h={11} fill="#e9b44c" />
      </>
    );
  }
  return (
    <>
      <Flat x={x + 0.15} y={y + 0.1} w={1.05} d={len} fill="#1a1520" opacity="0.18" />
      <Box x={x} y={y} w={0.3} d={len} h={28} fill={color} />
      <Box x={x + 0.3} y={y} w={0.7} d={len} h={11} fill={color} />
      {Array.from({ length: cushions }, (_, i) => <Box key={i} x={x + 0.32} y={y + 0.22 + (i * (len - 0.44)) / cushions} w={0.64} d={(len - 0.5) / cushions} z={11} h={4} fill={shade(color, 1.12)} />)}
      <Box x={x + 0.3} y={y} w={0.72} d={0.2} h={19} fill={color} />
      <Box x={x + 0.3} y={y + len - 0.2} w={0.72} d={0.2} h={19} fill={color} />
    </>
  );
}

export const Table = ({ x, y, w, d, h = 17, color }: { x: number; y: number; w: number; d: number; h?: number; color: string }) => (
  <>
    <Flat x={x + 0.15} y={y + 0.2} w={w} d={d} fill="#1a1520" opacity="0.16" />
    <Box x={x + 0.12} y={y + d - 0.22} w={0.1} d={0.1} h={h} fill="#3f4454" />
    <Box x={x + w - 0.22} y={y + d - 0.22} w={0.1} d={0.1} h={h} fill="#3f4454" />
    <Box x={x + w - 0.22} y={y + 0.12} w={0.1} d={0.1} h={h} fill="#3f4454" />
    <Box x={x} y={y} w={w} d={d} z={h} h={4} fill={color} />
  </>
);

const SPINES = ['#d9694f', '#e9b44c', '#4f9d8a', '#5a7fd0', '#b8577a', '#e8e0d0', '#7a6bd1'];
/** A bookcase against a wall, its shelves facing us. */
export function Bookcase({ x, y, len, along }: { x: number; y: number; len: number; along: 'x' | 'y' }) {
  const books = Math.floor(len / 0.16) - 1;
  return (
    <>
      <Box x={x} y={y} w={along === 'x' ? len : 0.45} d={along === 'x' ? 0.45 : len} h={66} fill="#7d5538" />
      {[8, 28, 48].map((z, row) => (
        <g key={z}>
          {along === 'x'
            ? <OnY x0={x + 0.08} x1={x + len - 0.08} y={y + 0.452} z0={z} z1={z + 16} fill="#3f2a1d" />
            : <OnX x={x + 0.452} y0={y + 0.08} y1={y + len - 0.08} z0={z} z1={z + 16} fill="#3f2a1d" />}
          {Array.from({ length: books }, (_, i) => {
            const from = 0.12 + i * 0.16;
            const h = 9 + ((i * 7 + row * 3) % 6);
            const fill = SPINES[(i + row * 2) % SPINES.length];
            return along === 'x'
              ? <OnY key={i} x0={x + from} x1={x + from + 0.11} y={y + 0.455} z0={z} z1={z + h} fill={fill} />
              : <OnX key={i} x={x + 0.455} y0={y + from} y1={y + from + 0.11} z0={z} z1={z + h} fill={fill} />;
          })}
        </g>
      ))}
    </>
  );
}

export const Vending = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <>
    <Box x={x} y={y} w={0.8} d={0.9} h={56} fill={color} />
    <OnX x={x + 0.802} y0={y + 0.1} y1={y + 0.66} z0={14} z1={50} fill="#bfe6ff" />
    {[20, 30, 40].flatMap((z) => [0.16, 0.34, 0.52].map((o, i) => <OnX key={`${z}${i}`} x={x + 0.805} y0={y + o} y1={y + o + 0.1} z0={z} z1={z + 6} fill={SPINES[(z / 10 + i) % SPINES.length]} />))}
    <OnX x={x + 0.805} y0={y + 0.72} y1={y + 0.84} z0={26} z1={42} fill="#1d2130" />
    <OnX x={x + 0.805} y0={y + 0.12} y1={y + 0.62} z0={5} z1={10} fill="#1d2130" />
  </>
);

export const Cooler = ({ x, y }: { x: number; y: number }) => (
  <>
    <Box x={x} y={y} w={0.45} d={0.45} h={26} fill="#e3e6ea" />
    <Box x={x + 0.08} y={y + 0.08} w={0.3} d={0.3} z={26} h={17} fill="#8fd0f0" />
    <OnY x0={x + 0.12} x1={x + 0.33} y={y + 0.452} z0={14} z1={19} fill="#3b7fd0" />
  </>
);

export const Bin = ({ x, y }: { x: number; y: number }) => <Box x={x} y={y} w={0.3} d={0.3} h={13} fill="#6b7286" top="#3a3f4d" />;
export const Crate = ({ x, y, z = 0 }: { x: number; y: number; z?: number }) => (
  <>
    <Box x={x} y={y} z={z} w={0.7} d={0.7} h={18} fill="#c7a06a" />
    <OnY x0={x + 0.28} x1={x + 0.42} y={y + 0.702} z0={z} z1={z + 18} fill="#e8d2a6" />
  </>
);

/** A whiteboard on wheels, standing across the x axis, with a sketch on it. */
export function Whiteboard({ x, y, tint = '#4a8fd9' }: { x: number; y: number; tint?: string }) {
  return (
    <>
      <path d={`${line(at(x + 0.1, y, 0), at(x + 0.1, y, 20))}${line(at(x + 1.5, y, 0), at(x + 1.5, y, 20))}`} stroke="#555b6b" strokeWidth="2.500" />
      <Box x={x} y={y - 0.05} w={1.6} d={0.08} z={18} h={38} fill="#cfd3da" />
      <OnY x0={x + 0.06} x1={x + 1.54} y={y + 0.035} z0={21} z1={53} fill="#fbfcfe" />
      {[[0.18, 40], [0.68, 44], [1.12, 34], [0.6, 26]].map(([u, z], i) => <OnY key={i} x0={x + u!} x1={x + u! + 0.28} y={y + 0.04} z0={z!} z1={z! + 7} fill="none" stroke={tint} strokeWidth="1.200" />)}
      <path d={`${line(at(x + 0.46, y + 0.04, 43), at(x + 0.68, y + 0.04, 47))}${line(at(x + 0.96, y + 0.04, 47), at(x + 1.12, y + 0.04, 38))}${line(at(x + 0.82, y + 0.04, 44), at(x + 0.74, y + 0.04, 33))}`} stroke="#d9694f" strokeWidth="1.200" />
    </>
  );
}

// ---------- server room ----------

export function RackUnit({ x, y, light, blink, dim }: { x: number; y: number; light: string; blink: boolean; dim?: boolean }) {
  const floor = at(x + 0.45, y + 1.2);
  return (
    <>
      <Shadow x={x + 0.55} y={y + 0.65} rx={34} ry={18} />
      <ellipse cx={floor[0]} cy={floor[1]} rx="24" ry="10" fill={light} opacity={dim ? 0 : 0.2} />
      <Box x={x} y={y} w={0.8} d={0.9} h={70} fill="#343a4b" />
      <OnY x0={x + 0.07} x1={x + 0.73} y={y + 0.902} z0={6} z1={65} fill="#11151f" />
      {[10, 19, 28, 37, 46, 55].map((z, i) => (
        <g key={z}>
          <OnY x0={x + 0.11} x1={x + 0.69} y={y + 0.904} z0={z} z1={z + 6.500} fill={dim ? '#232836' : '#2b3244'} />
          <path d={line(at(x + 0.15, y + 0.906, z + 3), at(x + 0.4, y + 0.906, z + 3))} stroke="#59647e" strokeWidth="2.600" strokeDasharray="1 1.400" />
          {[0.52, 0.62].map((u, j) => <circle key={u} cx={at(x + u, y + 0.906, z + 3)[0]} cy={at(x + u, y + 0.906, z + 3)[1]} r="1.500" fill={j ? light : '#7cc4ff'} className={blink ? 'office-blink' : undefined} style={{ animationDelay: `${(i * 0.31 + j * 0.47) % 1.3}s` }} />)}
        </g>
      ))}
      <OnY x0={x + 0.07} x1={x + 0.73} y={y + 0.91} z0={6} z1={65} fill="url(#of-sheen)" />
      <OnY x0={x + 0.24} x1={x + 0.56} y={y + 0.912} z0={66} z1={69} fill="#d8dce4" />
      <OnX x={x + 0.802} y0={y + 0.12} y1={y + 0.78} z0={8} z1={62} fill="none" stroke="#4a5268" strokeWidth="1" />
      <path d={[18, 24, 30, 36, 42, 48].map((z) => line(at(x + 0.804, y + 0.25, z), at(x + 0.804, y + 0.65, z))).join('')} stroke="#151924" strokeWidth="1.400" />
      {[0.22, 0.58].map((u) => <ellipse key={u} cx={at(x + u, y + 0.45, 70)[0]} cy={at(x + u, y + 0.45, 70)[1]} rx="7" ry="3.500" fill="#1b1f2b" stroke="#596178" />)}
      <path d={`M${at(x + 0.2, y + 0.1, 70).join(' ')}q3-12 12-8M${at(x + 0.45, y + 0.1, 70).join(' ')}q6-10 14-4`} stroke="#3f8fd0" strokeWidth="1.400" fill="none" />
    </>
  );
}

export const Cooling = ({ x, y }: { x: number; y: number }) => (
  <>
    <Box x={x} y={y} w={0.9} d={1.3} h={78} fill="#e6e9ee" />
    {[14, 20, 26, 32, 38].map((z) => <path key={z} d={line(at(x + 0.902, y + 0.15, z), at(x + 0.902, y + 1.15, z))} stroke="#8c93a6" strokeWidth="2" />)}
    <OnX x={x + 0.905} y0={y + 0.3} y1={y + 0.8} z0={55} z1={66} fill="#1d2433" />
    <circle cx={at(x + 0.91, y + 0.45, 61)[0]} cy={at(x + 0.91, y + 0.45, 61)[1]} r="1.800" fill="#4ade9a" className="office-blink" />
  </>
);

// ---------- outside ----------

const GLASS = '#33506f';
export function Car({ x, y, color, along = 'x', kind = 'car' }: { x: number; y: number; color: string; along?: 'x' | 'y'; kind?: 'car' | 'van' | 'taxi' }) {
  const [w, d] = along === 'x' ? [2.4, 1.15] : [1.15, 2.4];
  const [from, len] = kind === 'van' ? [0.25, 1.75] : [0.55, 1.25];
  const cab = along === 'x' ? { x: x + from, y: y + 0.1, w: len, d: 0.95 } : { x: x + 0.1, y: y + from, w: 0.95, d: len };
  const tall = kind === 'van' ? 19 : 11;
  const wheels: [number, number][] = along === 'x' ? [[x + 0.5, y + d], [x + 1.95, y + d]] : [[x + w, y + 0.5], [x + w, y + 1.95]];
  const glass = (z: number) => ({ z0: 19 + z, z1: 26 + z, fill: GLASS });
  return (
    <>
      <Shadow x={x + w / 2 + 0.2} y={y + d / 2 + 0.2} rx={52} ry={26} />
      <Box x={x} y={y} w={w} d={d} z={5} h={5} fill={shade(color, 0.72)} />
      <Box x={x} y={y} w={w} d={d} z={10} h={8} fill={color} />
      <Box {...cab} z={18} h={tall} fill={color} />
      <OnY x0={cab.x + 0.08} x1={cab.x + cab.w - 0.08} y={cab.y + cab.d + 0.002} {...glass(tall - 11)} />
      <OnX x={cab.x + cab.w + 0.002} y0={cab.y + 0.08} y1={cab.y + cab.d - 0.08} {...glass(tall - 11)} />
      <path d={`${line(at(cab.x + 0.16, cab.y + cab.d + 0.004, 20 + tall - 11), at(cab.x + 0.42, cab.y + cab.d + 0.004, 25 + tall - 11))}${line(at(cab.x + cab.w / 2, cab.y + cab.d + 0.004, 19 + tall - 11), at(cab.x + cab.w / 2, cab.y + cab.d + 0.004, 11))}`} stroke="#cfe6ff" strokeWidth="1" opacity="0.55" />
      {kind === 'taxi' && <Box x={cab.x + cab.w / 2 - 0.2} y={cab.y + cab.d / 2 - 0.12} w={0.4} d={0.24} z={29} h={5} fill="#ffd23f" />}
      <OnX x={x + w + 0.003} y0={y + 0.08} y1={y + 0.3} z0={11} z1={15} fill="#fff1b8" />
      <OnX x={x + w + 0.003} y0={y + d - 0.3} y1={y + d - 0.08} z0={11} z1={15} fill={along === 'x' ? '#fff1b8' : '#e2534b'} />
      <OnX x={x + w + 0.004} y0={y + d / 2 - 0.2} y1={y + d / 2 + 0.2} z0={8} z1={11.5} fill="#f4f2ec" />
      <OnY x0={x + 0.04} x1={x + 0.16} y={y + d + 0.003} z0={11} z1={15} fill="#d9463f" />
      {wheels.map(([wx, wy], i) => {
        const [cx, cy] = at(wx, wy, 6);
        return <g key={i}><ellipse cx={cx} cy={cy} rx="6.500" ry="7.500" fill="#15171e" /><ellipse cx={cx} cy={cy} rx="3.200" ry="3.800" fill="#b9bfcc" /><circle cx={cx} cy={cy} r="1.200" fill="#565d6e" /></g>;
      })}
    </>
  );
}

/** A delivery scooter, its carry box in the company's colour. */
export function Scooter({ x, y, color }: { x: number; y: number; color: string }) {
  const wheel = (u: number) => {
    const [cx, cy] = at(u, y + 0.25, 6);
    return <g><ellipse cx={cx} cy={cy} rx="5.500" ry="6.500" fill="#15171e" /><ellipse cx={cx} cy={cy} rx="2.200" ry="2.800" fill="#aeb4c2" /></g>;
  };
  const bar = at(x + 1.05, y + 0.25, 34);
  return (
    <>
      <Shadow x={x + 0.65} y={y + 0.3} rx={26} ry={12} />
      {wheel(x + 0.15)}{wheel(x + 1.15)}
      <Box x={x + 0.1} y={y + 0.12} w={0.95} d={0.26} z={8} h={6} fill="#3b4256" />
      <Box x={x + 0.35} y={y + 0.13} w={0.45} d={0.24} z={14} h={5} fill="#1d2029" />
      <path d={line(at(x + 1.12, y + 0.25, 8), at(x + 1.05, y + 0.25, 34))} stroke="#8b91a1" strokeWidth="3" />
      <path d={`M${bar[0] - 6} ${bar[1] - 2}l12 4`} stroke="#15171e" strokeWidth="2.600" strokeLinecap="round" />
      <Box x={x - 0.08} y={y + 0.04} w={0.48} d={0.42} z={17} h={17} fill={color} />
      <OnY x0={x - 0.02} x1={x + 0.34} y={y + 0.463} z0={24} z1={28} fill="#fff" opacity="0.85" />
    </>
  );
}

export function Tree({ x, y, size = 1, pine }: { x: number; y: number; size?: number; pine?: boolean }) {
  const [px, py] = at(x, y);
  return (
    <>
      <Shadow x={x + 0.3} y={y + 0.3} rx={30 * size} />
      <g transform={`translate(${px} ${py}) scale(${size})`}>
        <path d="M-3.500 0l1-24h5l1 24z" fill="#7a5539" />
        <path d="M.5-24h2l1 24h-3z" fill="#5f412b" />
        {pine ? (
          <>
            <path d="M-22-18L0-48L22-18Q0-10-22-18Z" fill="#3f7447" />
            <path d="M-18-34L0-62L18-34Q0-27-18-34Z" fill="#4a8552" />
            <path d="M-13-50L0-74L13-50Q0-45-13-50Z" fill="#589760" />
            <path d="M0-74L13-50Q7-47 0-47ZM0-62L18-34Q9-30 0-30ZM0-48L22-18Q11-13 0-13Z" fill="#000" opacity="0.14" />
          </>
        ) : (
          <>
            <circle cx="-15" cy="-30" r="15" fill="#447b40" /><circle cx="14" cy="-31" r="16" fill="#4b8545" /><circle cx="1" cy="-34" r="17" fill="#4f8c48" />
            <circle cx="-11" cy="-44" r="14" fill="#5c9a50" /><circle cx="12" cy="-45" r="14" fill="#63a355" /><circle cx="0" cy="-52" r="16" fill="#6dae5a" />
            <circle cx="-7" cy="-57" r="8" fill="#85c26a" /><circle cx="8" cy="-52" r="5" fill="#85c26a" /><circle cx="-15" cy="-42" r="4" fill="#79b863" />
            <path d="M-20-26q4 4 9 3M9-22q6 0 10-5M-4-20q4 3 9 1" stroke="#386a36" strokeWidth="2" strokeLinecap="round" fill="none" />
          </>
        )}
      </g>
    </>
  );
}

export function Lamp({ x, y }: { x: number; y: number }) {
  const pool = at(x + 0.6, y);
  const bulb = at(x + 0.65, y, 94);
  return (
    <>
      <ellipse cx={pool[0]} cy={pool[1]} rx="44" ry="22" fill="url(#of-glow)" opacity="0.7" />
      <Shadow x={x} y={y} rx={8} />
      <path d={line(at(x, y), at(x, y, 92), at(x + 0.6, y, 100))} stroke="#3b4050" strokeWidth="3" fill="none" />
      <path d={line(at(x, y), at(x, y, 14))} stroke="#2b2f3c" strokeWidth="6" />
      <Box x={x + 0.45} y={y - 0.14} w={0.4} d={0.28} z={94} h={5} fill="#2b2f3c" />
      <ellipse cx={bulb[0]} cy={bulb[1]} rx="6" ry="3" fill="#ffe7a8" />
    </>
  );
}

export const Bench = ({ x, y }: { x: number; y: number }) => (
  <>
    <Box x={x + 0.1} y={y + 0.1} w={0.12} d={0.3} h={9} fill="#3b4050" />
    <Box x={x + 1.4} y={y + 0.1} w={0.12} d={0.3} h={9} fill="#3b4050" />
    <Box x={x} y={y} w={1.6} d={0.55} z={9} h={3} fill="#b57a48" />
    <Box x={x} y={y} w={1.6} d={0.1} z={12} h={13} fill="#b57a48" />
  </>
);

export const Hedge = ({ x, y, w, d }: { x: number; y: number; w: number; d: number }) => <Box x={x} y={y} w={w} d={d} h={13} fill="#4f8550" top="#679f60" />;

/** A neighbouring office block, so the street feels like a city. */
export function Tower({ x, y, w, d, h, color }: { x: number; y: number; w: number; d: number; h: number; color: string }) {
  const floors = Math.floor(h / 24);
  // All the windows of a face are one shape, however tall the block.
  let front = '';
  let side = '';
  let lit = '';
  for (let i = 0; i < floors; i++) {
    const z0 = 10 + i * 24;
    for (let u = 0.25; u < w - 0.6; u += 0.8) {
      const pane = path(at(x + u, y + d + 0.002, z0), at(x + u + 0.55, y + d + 0.002, z0), at(x + u + 0.55, y + d + 0.002, z0 + 15), at(x + u, y + d + 0.002, z0 + 15));
      if ((i * 3 + Math.round(u * 5)) % 7 === 0) lit += pane;
      else front += pane;
    }
    for (let v = 0.25; v < d - 0.6; v += 0.8) side += path(at(x + w + 0.002, y + v, z0), at(x + w + 0.002, y + v + 0.55, z0), at(x + w + 0.002, y + v + 0.55, z0 + 15), at(x + w + 0.002, y + v, z0 + 15));
  }
  return (
    <>
      <Flat x={x + 0.7} y={y + 0.7} w={w} d={d} fill="#10121a" opacity="0.2" />
      <Box x={x} y={y} w={w} d={d} h={h} fill={color} />
      <path d={front} fill="#8fb4da" stroke={shade(color, 1.2)} strokeWidth="1" />
      <path d={lit} fill="#ffe3a0" stroke={shade(color, 1.2)} strokeWidth="1" />
      <path d={side} fill="#6a8ab0" />
      <Box x={x} y={y} w={w} d={d} z={h} h={4} fill={shade(color, 0.85)} />
      <Box x={x + 0.5} y={y + 0.5} w={1.3} d={1.3} z={h + 4} h={16} fill="#8b92a3" />
      <path d={line(at(x + w - 1, y + d - 1, h + 4), at(x + w - 1, y + d - 1, h + 40))} stroke="#5b6274" strokeWidth="2" />
    </>
  );
}
