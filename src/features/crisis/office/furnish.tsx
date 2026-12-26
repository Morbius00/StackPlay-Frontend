/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Where everything that never moves stands. */
import { at, Box, Flat, line, OnX, OnY, onWallX, path, type Item } from './iso';
import { LOGOS } from '../logos';
import { D, W } from './ground';
import { Bench, Bin, Bookcase, Car, Chair, Cooler, Cooling, Crate, Hedge, Lamp, Plant, Scooter, Sofa, Table, Tree, Vending, Whiteboard } from './props';

/** A pane of glass along x or along y, in pieces one square long so it sorts properly. */
function glass(items: Item[], along: 'x' | 'y', fixed: number, from: number, to: number, h = 44) {
  for (let u = from; u < to - 0.01; u += 1) {
    const end = Math.min(to, u + 1);
    const a = along === 'x' ? at(u, fixed) : at(fixed, u);
    const b = along === 'x' ? at(end, fixed) : at(fixed, end);
    items.push({
      key: `glass-${along}-${fixed}-${u}`,
      d: fixed + u + 0.5,
      el: (
        <g>
          <path d={`M${a[0]} ${a[1] - 4}L${b[0]} ${b[1] - 4}L${b[0]} ${b[1] - h}L${a[0]} ${a[1] - h}Z`} fill="#cfe8ff" opacity="0.17" />
          <path d={`M${a[0]} ${a[1] - h}L${b[0]} ${b[1] - h}`} stroke="#eef6ff" strokeWidth="2.500" opacity="0.9" />
          <path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke="#6d7488" strokeWidth="4" />
          <path d={`M${a[0]} ${a[1]}v${-h}`} stroke="#7b8296" strokeWidth="2" />
          <path d={`M${a[0] + (b[0] - a[0]) * 0.25} ${a[1] + (b[1] - a[1]) * 0.25 - 10}l8 ${-h * 0.5}`} stroke="#fff" strokeWidth="2" opacity="0.28" />
        </g>
      ),
    });
  }
}

/** A thin open laptop lying on a table. */
const Laptop = ({ x, y, z }: { x: number; y: number; z: number }) => (
  <>
    <Box x={x} y={y} z={z} w={0.45} d={0.32} h={1.5} fill="#c7ccd6" />
    <Box x={x} y={y} z={z + 1.5} w={0.45} d={0.05} h={11} fill="#3b4256" />
    <OnY x0={x + 0.04} x1={x + 0.41} y={y + 0.052} z0={z + 3} z1={z + 11} fill="#8fc8ff" />
  </>
);

/** A lamp on a pole, with the pool of light under it. */
const FloorLamp = ({ x, y }: { x: number; y: number }) => {
  const floor = at(x, y);
  return (
    <>
      <ellipse cx={floor[0]} cy={floor[1]} rx="42" ry="21" fill="url(#of-glow)" />
      <path d={line(at(x, y), at(x, y, 52))} stroke="#3b4050" strokeWidth="2.500" />
      <Box x={x - 0.22} y={y - 0.22} w={0.44} d={0.44} z={50} h={13} fill="#f4d9a0" />
    </>
  );
};

export function furnish(company: string, colour: string): Item[] {
  const logo = LOGOS[company];
  const items: Item[] = [];
  const add = (key: string, d: number, el: React.ReactNode) => items.push({ key, d, el });

  // ---------- war room ----------
  glass(items, 'y', 7.4, 0, 2.4);
  glass(items, 'y', 7.4, 3.8, 7.4);
  glass(items, 'x', 7.4, 0, 7.4);
  add('war-table', 2.6 + 3.9, <><Table x={2.1} y={2.7} w={3.4} d={1.8} color="#8a5c3d" />
    {[[2.6, 3.1], [3.7, 3.6], [4.6, 3.1]].map(([x, y], i) => <Box key={i} x={x!} y={y!} w={0.45} d={0.32} z={21} h={2} fill="#2b2f3c" />)}
    <Box x={3.4} y={3.3} w={0.2} d={0.2} z={21} h={7} fill="#d9694f" /><Flat x={4.3} y={3.8} w={0.5} d={0.4} z={21.5} fill="#fbfaf6" />
    <Laptop x={2.3} y={3.7} z={21} /><Laptop x={3.4} y={2.9} z={21} /><Laptop x={4.8} y={3.6} z={21} />
    {[[2.4, 3.2], [4.2, 3.1], [3.2, 4]].map(([x, y], i) => <Box key={i} x={x!} y={y!} w={0.12} d={0.12} z={21} h={7} fill="#cfe8ff" />)}</>);
  [2.8, 3.9, 5].forEach((x) => {
    add(`war-back-${x}`, x + 2.2, <Chair x={x} y={2.2} back="rear" color="#7a3f3a" />);
    add(`war-front-${x}`, x + 5, <Chair x={x} y={5} back="front" color="#7a3f3a" />);
  });
  add('war-end', 1.5 + 3.6, <Chair x={1.5} y={3.6} back="left" color="#7a3f3a" />);
  add('war-board', 5 + 1.2, <Whiteboard x={4.6} y={0.9} />);
  add('war-plant', 0.6 + 6.6, <Plant x={0.6} y={6.6} tall />);
  add('war-plant-2', 6.6 + 0.6, <Plant x={6.7} y={0.6} />);
  add('war-credenza', 0.5 + 2, <><Box x={0.1} y={1} w={0.6} d={2} h={22} fill="#7d5538" /><Box x={0.25} y={1.3} w={0.3} d={0.3} z={22} h={9} fill="#2b2f3c" /><Box x={0.2} y={2.2} w={0.35} d={0.5} z={22} h={4} fill="#e8e9ec" /></>);

  // ---------- operations ----------
  add('noc-cabinet', 8.6 + 0.3, <><Box x={8} y={0.1} w={1} d={0.6} h={24} fill="#b98b60" /><Box x={8.3} y={0.25} w={0.3} d={0.3} z={24} h={8} fill="#3f8a5c" /></>);
  add('noc-cabinet-2', 18.6 + 0.3, <Box x={18.1} y={0.1} w={1} d={0.6} h={24} fill="#b98b60" />);
  add('noc-board', 14.6 + 5.2, <Whiteboard x={13.9} y={5.2} tint="#3f8f86" />);
  add('noc-stool', 15.8 + 6.8, <><path d={line(at(15.8, 6.8), at(15.8, 6.8, 16))} stroke="#444a5a" strokeWidth="3" /><Box x={15.6} y={6.6} w={0.4} d={0.4} z={16} h={4} fill="#e9b44c" /></>);
  add('noc-bin', 18.6 + 7, <Bin x={18.5} y={6.8} />);
  add('noc-printer', 18.4 + 2.6, <><Box x={18.2} y={2.2} w={0.8} d={0.8} h={16} fill="#8d93a3" /><Box x={18.3} y={2.3} w={0.6} d={0.6} z={16} h={10} fill="#eceef2" /><Flat x={18.4} y={2.45} w={0.3} d={0.35} z={26.5} fill="#fff" /><OnX x={18.902} y0={2.4} y1={2.55} z0={20} z1={23} fill="#4ade9a" /></>);
  add('noc-plant', 8.2 + 7, <Plant x={8.3} y={6.9} tall />);
  glass(items, 'y', 19.4, 0, 3);
  glass(items, 'y', 19.4, 4.6, 7.5);
  glass(items, 'x', 7.5, 19.4, W - 0.2);
  add('cool-1', 27.2 + 1.5, <Cooling x={26.9} y={0.4} />);
  add('cool-2', 27.2 + 4.5, <Cooling x={26.9} y={3.6} />);
  add('hall-ladder', 27 + 6.6, <><path d={`${line(at(27, 6.4), at(27.2, 6.4, 46))}${line(at(27.4, 6.4), at(27.2, 6.4, 46))}`} stroke="#d98a3c" strokeWidth="3" fill="none" /></>);

  // ---------- break room ----------
  glass(items, 'y', 8.4, 10, 11.6, 40);
  glass(items, 'y', 8.4, 13.2, D - 0.2, 40);
  add('counter', 0.5 + 12.2, <><Box x={0.1} y={10.4} w={0.8} d={3.6} h={24} fill="#4f7d78" top="#eae6dd" />
    {[10.9, 11.7, 12.5, 13.3].map((y) => <OnX key={y} x={0.902} y0={y} y1={y + 0.6} z0={5} z1={19} fill="none" stroke="#35605c" />)}
    <Box x={0.2} y={10.6} w={0.55} d={0.6} z={24} h={18} fill="#2b2f3c" /><OnX x={0.752} y0={10.72} y1={11.08} z0={33} z1={39} fill="#7cc4ff" />
    <Box x={0.3} y={11.7} w={0.18} d={0.18} z={24} h={7} fill="#fbfaf6" /><Box x={0.3} y={12.1} w={0.18} d={0.18} z={24} h={7} fill="#d9694f" />
    <Box x={0.2} y={12.9} w={0.5} d={0.7} z={24} h={5} fill="#e9b44c" />
    {[[0.45, 13.05, '#e2534b'], [0.3, 13.25, '#8cc152'], [0.5, 13.4, '#f4a23b']].map(([u, v, fill], i) => <circle key={i} cx={at(u as number, v as number, 33)[0]} cy={at(u as number, v as number, 33)[1]} r="3.500" fill={fill as string} />)}
    <path d={`M${at(0.45, 10.9, 46).join(' ')}q-4-6 0-10M${at(0.45, 11, 46).join(' ')}q4-7 0-12`} stroke="#fff" strokeWidth="1.400" fill="none" opacity="0.6" />
    <Box x={0.15} y={13.5} w={0.55} d={0.45} z={24} h={13} fill="#d9dde4" /><OnX x={0.702} y0={13.55} y1={13.8} z0={27} z1={34} fill="#1d2433" /></>);
  add('fridge', 0.6 + 14.8, <><Box x={0.1} y={14.2} w={0.8} d={0.9} h={62} fill="#e6e9ee" /><path d={line(at(0.902, 14.25, 40), at(0.902, 15.05, 40))} stroke="#9aa1b2" strokeWidth="1.500" /><OnX x={0.905} y0={14.9} y1={14.98} z0={44} z1={56} fill="#6b7286" /></>);
  add('vend-1', 0.5 + 16.2, <Vending x={0.1} y={15.4} color="#c8443c" />);
  add('vend-2', 0.5 + 17.3, <Vending x={0.1} y={16.6} color="#3d5a80" />);
  add('pingpong', 3 + 12.6, <><Table x={2} y={11.7} w={2.6} d={1.5} h={16} color="#3f74c4" />
    <path d={`${line(at(2, 12.45, 20.5), at(4.6, 12.45, 20.5))}${line(at(2.1, 11.8, 20.5), at(4.5, 11.8, 20.5))}${line(at(2.1, 13.1, 20.5), at(4.5, 13.1, 20.5))}`} stroke="#fff" strokeWidth="1" />
    <OnX x={3.3} y0={11.7} y1={13.2} z0={20} z1={28} fill="#fff" opacity="0.7" /></>);
  add('rug', 4 + 14.6, <Flat x={2.4} y={14.4} w={4.4} d={3} fill="#c96f55" />);
  add('break-sofa', 4 + 15.4, <Sofa x={2.8} y={14.5} len={2.8} along="x" color="#3f8f86" />);
  add('break-coffee', 4.2 + 17, <><Table x={3.5} y={16.3} w={1.5} d={0.8} h={9} color="#b98b60" /><Box x={3.8} y={16.5} w={0.2} d={0.2} z={13} h={5} fill="#fbfaf6" /></>);
  add('break-armchair', 6.3 + 16.4, <Sofa x={5.9} y={15.9} len={1.1} along="y" color="#e9b44c" />);
  add('round-1', 6.6 + 11.8, <><Table x={6.2} y={11.4} w={0.9} d={0.9} color="#e8e4dc" /><Box x={6.5} y={11.7} w={0.2} d={0.2} z={21} h={6} fill="#d9694f" /></>);
  add('round-chair-a', 6.6 + 11, <Chair x={6.65} y={10.95} back="rear" color="#e9b44c" />);
  add('round-chair-b', 6.6 + 13, <Chair x={6.65} y={12.9} back="front" color="#e9b44c" />);
  add('cooler', 7.8 + 17, <Cooler x={7.5} y={16.8} />);
  add('break-plant', 7.8 + 10.6, <Plant x={7.8} y={10.6} />);
  add('break-lamp', 2.2 + 14.8, <FloorLamp x={2.2} y={14.8} />);
  add('break-plant-2', 1.6 + 17.4, <Plant x={1.7} y={17.3} tall />);

  // ---------- lobby ----------
  [9.4, 12.2].forEach((x, i) => {
    add(`pod-${i}-chair`, x + 0.9 + 12.4, <Chair x={x + 0.9} y={12.3} color="#3d4456" />);
  });
  add('lobby-desk', 13 + 15.4, <><Box x={11.1} y={14.8} w={3} d={0.7} h={27} fill="#b98b60" top="#f0ebe1" /><Box x={14.1} y={14.2} w={0.7} d={1.3} h={27} fill="#b98b60" top="#f0ebe1" />
    {Array.from({ length: 9 }, (_, i) => <OnY key={i} x0={11.25 + i * 0.32} x1={11.4 + i * 0.32} y={15.502} z0={4} z1={23} fill="#9c7049" />)}
    <Box x={11.6} y={14.9} w={0.7} d={0.07} z={27} h={17} fill="#23262f" /><Box x={13.2} y={15} w={0.2} d={0.2} z={27} h={6} fill="#4ade9a" />
    <g transform={onWallX(11.45, 15.51, 23)}>
      <rect width="74" height="18" rx="3" fill="#11151c" stroke={colour} strokeWidth="1.500" />
      {logo
        ? <image href={logo.src} x="7" y="4" width="60" height="10" preserveAspectRatio="xMidYMid meet" />
        : <text x="37" y="12.500" fontSize="9" fontWeight="700" fill="#f6f3ec" textAnchor="middle">{company}</text>}
    </g></>);
  add('lobby-chair', 12.6 + 14.4, <Chair x={12.6} y={14.2} back="rear" color="#2b2f3c" />);
  [9.6, 10.6].forEach((x) => add(`gate-${x}`, x + 16.8, <><Box x={x} y={16.4} w={0.18} d={0.8} h={24} fill="#c7ccd6" /><OnX x={x + 0.182} y0={16.55} y1={17.05} z0={16} z1={20} fill="#4ade9a" /></>));
  add('wait-1', 15.6 + 16, <Sofa x={15.3} y={14.6} len={2.2} along="y" color="#a4503f" />);
  add('wait-table', 14.8 + 17.2, <Table x={14.4} y={16.9} w={0.8} d={0.7} h={9} color="#3b4256" />);
  add('lobby-plant-1', 8.9 + 14, <Plant x={8.9} y={14} tall />);
  add('lobby-plant-2', 15 + 13.6, <Plant x={15.2} y={13.5} tall />);
  add('lobby-plant-3', 8.9 + 17.4, <Plant x={8.9} y={17.4} />);
  add('lobby-cooler', 16.4 + 11, <Cooler x={16.2} y={10.6} />);
  add('lobby-bin', 9 + 10.4, <Bin x={8.9} y={10.3} />);

  // ---------- library ----------
  glass(items, 'y', 17, 11.6, D - 0.2);
  glass(items, 'x', 10, 17, 19);
  glass(items, 'x', 10, 20.4, W - 0.2);
  add('shelf-1', 19.3 + 10.4, <Bookcase x={18} y={10.2} len={0.1} along="x" />);
  add('shelf-2', 21 + 10.6, <Bookcase x={20.6} y={10.2} len={1.1} along="x" />);
  add('shelf-3', 17.4 + 13.4, <Bookcase x={17.1} y={12.2} len={2.4} along="y" />);
  add('shelf-4', 17.4 + 16, <Bookcase x={17.1} y={15} len={2.2} along="y" />);
  add('read-table', 19.6 + 14.4, <><Table x={18.9} y={13.6} w={1.6} d={1.6} color="#8a5c3d" /><Box x={19.2} y={14} w={0.5} d={0.4} z={21} h={4} fill="#5a7fd0" /><Box x={19.8} y={14.4} w={0.4} d={0.5} z={21} h={2} fill="#e9b44c" /></>);
  add('read-chair-a', 19.6 + 13.2, <Chair x={19.7} y={13.1} back="rear" color="#5c7a52" />);
  add('read-chair-b', 19.6 + 15.8, <Chair x={19.7} y={15.7} back="front" color="#5c7a52" />);
  add('globe', 21 + 16.8, <><Box x={20.8} y={16.6} w={0.4} d={0.4} h={14} fill="#7d5538" /><circle cx={at(21, 16.8, 26)[0]} cy={at(21, 16.8, 26)[1]} r="10" fill="#4a8fd9" /><path d={`M${at(21, 16.8, 26)[0] - 6} ${at(21, 16.8, 26)[1] - 4}q6-5 9 1t-4 8z`} fill="#5cae79" /></>);

  // ---------- CEO ----------
  glass(items, 'y', 21.8, 10, 13.4);
  glass(items, 'y', 21.8, 15, D - 0.2);
  add('lib-lamp', 21.3 + 11.6, <FloorLamp x={21.3} y={11.6} />);
  add('ceo-lamp', 22.6 + 17, <FloorLamp x={22.6} y={17} />);
  add('ceo-shelf', 25 + 10.4, <Bookcase x={23.4} y={10.15} len={2.2} along="x" />);
  add('ceo-desk', 25 + 13.3, <><Box x={23.8} y={12.7} w={2.4} d={1.1} h={22} fill="#6e4630" top="#8a5c3d" /><Box x={24.2} y={12.9} w={0.7} d={0.07} z={22} h={18} fill="#23262f" /><Box x={25.5} y={13.1} w={0.4} d={0.4} z={22} h={3} fill="#fbfaf6" /><Box x={25.8} y={12.9} w={0.14} d={0.14} z={22} h={12} fill="#e9b44c" /><Laptop x={24.9} y={13.2} z={22} /></>);
  add('ceo-chair', 25 + 12.3, <Chair x={25} y={12.2} back="rear" color="#2b2f3c" />);
  add('ceo-guest-a', 24.4 + 14.6, <Chair x={24.4} y={14.6} color="#a4503f" />);
  add('ceo-guest-b', 25.7 + 14.6, <Chair x={25.7} y={14.6} color="#a4503f" />);
  add('ceo-sofa', 26.6 + 16, <Sofa x={24} y={15.9} len={2.8} along="x" color="#8a4b3c" />);
  add('ceo-cabinet', 27.4 + 12, <><Box x={27.1} y={11} w={0.7} d={2} h={30} fill="#7d5538" /><Box x={27.3} y={11.3} w={0.3} d={0.3} z={30} h={12} fill="#f0c23c" /><Box x={27.3} y={12.2} w={0.25} d={0.25} z={30} h={9} fill="#f0c23c" /></>);
  add('ceo-plant', 27.3 + 17.2, <Plant x={27.3} y={17.2} tall />);
  add('ceo-plant-2', 22.4 + 10.6, <Plant x={22.4} y={10.6} />);

  // ---------- corridor ----------
  add('hall-plant', 0.6 + 9, <Plant x={0.6} y={8.8} tall />);
  add('store-1', 26.6 + 8.9, <><Crate x={26.3} y={8.2} /><Crate x={27.1} y={8.2} /><Crate x={26.7} y={8.2} z={18} /></>);
  add('store-2', 25.6 + 9.4, <Crate x={25.3} y={9} />);

  // ---------- low front walls and the street in front ----------
  for (let y = 0; y < D; y++) add(`front-x-${y}`, W + y + 0.5, <><Box x={W} y={y} w={0.25} d={1} h={14} fill="#c9c2b6" top="#f0ebe1" /><OnX x={W + 0.12} y0={y} y1={y + 1} z0={14} z1={34} fill="#cfe8ff" opacity="0.2" stroke="#eef6ff" /></>);
  for (let x = 0; x < W; x++) {
    if (x >= 11 && x < 14) continue; // the way in
    add(`front-y-${x}`, x + D + 0.5, <><Box x={x} y={D} w={1} d={0.25} h={14} fill="#c9c2b6" top="#f0ebe1" /><OnY x0={x} x1={x + 1} y={D + 0.12} z0={14} z1={34} fill="#cfe8ff" opacity="0.2" stroke="#eef6ff" /></>);
  }
  // Door posts and a canopy edge in the company's colour, with bollards on the pavement.
  [10.8, 14].forEach((x) => add(`door-${x}`, x + D + 0.6, <><Box x={x} y={D - 0.05} w={0.22} d={0.35} h={46} fill="#2f3547" /><Box x={x - 0.08} y={D - 0.12} w={0.38} d={0.5} z={46} h={6} fill={colour} /></>));
  add('step', 12.4 + D + 0.9, <><Box x={11.1} y={D + 0.25} w={2.8} d={0.5} h={3} fill="#d8d4cc" /><path d={path(at(11.5, D + 0.3, 3.2), at(13.5, D + 0.3, 3.2), at(13.5, D + 0.7, 3.2), at(11.5, D + 0.7, 3.2))} fill={colour} opacity="0.75" /></>);
  [10.2, 14.8].forEach((x) => add(`planter-${x}`, x + D + 1.6, <Plant x={x} y={D + 0.9} />));
  [9.4, 15.6].forEach((x) => add(`bollard-${x}`, x + D + 2.6, <><Box x={x} y={D + 1.9} w={0.18} d={0.18} h={15} fill="#3b4256" /><Box x={x} y={D + 1.9} w={0.18} d={0.18} z={11} h={3} fill="#ffd35c" /></>));
  [5.4, 6.8, 8.2].forEach((x) => add(`scooter-${x}`, x + D + 2.6, <Scooter x={x} y={D + 1.7} color={colour} />));

  [1, 4, 7, 17, 20, 23, 26].forEach((x) => add(`hedge-${x}`, x + 1 + D + 1, <Hedge x={x} y={D + 0.8} w={2} d={0.55} />));
  [3, 18, 24].forEach((x) => add(`bench-${x}`, x + D + 2.4, <Bench x={x} y={D + 1.9} />));
  [0, 9.5, 15.5, 27].forEach((x) => add(`lamp-${x}`, x + D + 2.8, <Lamp x={x} y={D + 2.6} />));
  add('car-a', 2 + D + 5, <Car x={1} y={D + 3.8} color="#e9b44c" />);
  add('car-b', 7 + D + 8, <Car x={6} y={D + 6.6} color="#e8e9ec" kind="van" />);
  add('car-c', 22 + D + 5, <Car x={21} y={D + 3.8} color="#f0c23c" kind="taxi" />);
  add('car-d', 27 + D + 8, <Car x={26} y={D + 6.6} color="#c8443c" />);
  [2, 9, 16].forEach((y) => add(`tree-r-${y}`, W + 2.5 + y, <Tree x={W + 2.6} y={y} size={0.8} />));

  return items;
}
