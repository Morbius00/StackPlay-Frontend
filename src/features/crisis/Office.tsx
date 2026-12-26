/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * The office where the incident plays out: an isometric building with its street,
 * a server hall holding one rack per part of the system, and people who react.
 * It only shows what it is told. Drag to move, scroll or pinch to zoom.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Health } from '../simulation/types';
import { LOGOS } from './logos';
import { CAST, NAMES, NOC_DESKS, POD_DESKS, WALKERS, type Person, type Who } from './office/cast';
import { OfficeDefs } from './office/defs';
import { furnish } from './office/furnish';
import { D, Ground, ROOMS, W } from './office/ground';
import { at, Flat, onWallX, path, type Item } from './office/iso';
import { AlertMark, Chair, Desk, Figure, RackUnit } from './office/props';

export interface Rack {
  id: string;
  label: string;
  health: Health;
  selected: boolean;
}

interface Props {
  company: string;
  /** The company's colour, around its signboard. */
  colour?: string;
  mood: 'calm' | 'crisis' | 'won' | 'lost';
  failing: number;
  latencyMs: number;
  history: number[];
  racks: Rack[];
  speech: { who: Who; text: string } | null;
  /** The team is busy rolling out a change. */
  working: boolean;
  /** A rack was chosen, or null when the choice is dropped. */
  onRack: (id: string | null) => void;
  /** A picture of the office for a page: no controls, and it never takes over scrolling. `whole` centres the building. */
  preview?: boolean | 'whole';
}

const LIGHT: Record<Health, string> = { idle: '#8b93a7', healthy: '#4ade9a', strained: '#f2b84b', overloaded: '#ff5a5f', down: '#414758' };
const SLOTS: [number, number][] = [1.3, 3.6, 5.8].flatMap((y) => Array.from({ length: 5 }, (_, i): [number, number] => [20.2 + i * 1.3, y]));
/** Neighbouring name tags sit at three heights in turn, so they do not cover each other. */
const tagHeight = (i: number) => 86 + (i % 3) * 50;
const ROOM_TINT = ['#4d5a7a', '#5d8c8a', '#aab2c0', '#c3bcae', '#d8d4cc', '#8c6a54', '#44506b'];

// ---------- camera ----------

interface Camera { x: number; y: number; w: number }
/** The building with its walls and signboard, in screen points. There is little to see beyond it. */
const BUILDING = { left: -600, right: 900, top: -120, bottom: 750 };
const CLOSEST = 380;

/** As far out as the view goes: the whole building with a strip of street, but not so far that a short, wide box shows mostly street. */
function widest(aspect: number) {
  if (aspect < 1) return 760;
  const across = BUILDING.right - BUILDING.left;
  const down = BUILDING.bottom - BUILDING.top;
  return Math.min(Math.max(across * 1.18, down * aspect * 1.08), across * 1.6);
}

const within = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value)));

/** Keeps the view on the building, so it cannot be dragged or zoomed into empty ground. */
function clampCamera(c: Camera, aspect: number): Camera {
  const w = within(c.w, CLOSEST, widest(aspect));
  const h = w / aspect;
  const spare = 100;
  const x = within(c.x, BUILDING.left + w / 2 - spare, BUILDING.right - w / 2 + spare);
  const y = within(c.y, BUILDING.top + h / 2 - spare, BUILDING.bottom - h / 2 + spare);
  // The building is a diamond on screen: the middle of the view also stays over its floor.
  const u = within((x / 32 + y / 16) / 2, 2, W - 2);
  const v = within((y / 16 - x / 32) / 2, 1.5, D - 1.5);
  const [cx, cy] = at(u, v);
  return { x: cx, y: cy, w };
}

/** The whole building, or on a narrow screen the rooms that matter most. */
const overview = (aspect: number): Camera => clampCamera(aspect < 1 ? { x: 420, y: 340, w: widest(aspect) } : { x: 160, y: 325, w: widest(aspect) }, aspect);
const serverView = (aspect: number): Camera => ({ x: 615, y: 405, w: Math.max(520, 340 * aspect) });

/** For a page header: the whole building, sitting right of the words. */
const poster = (aspect: number): Camera => (aspect < 1.2 ? { x: 250, y: 340, w: 1000 } : { x: -170, y: 345, w: Math.max(1900, 640 * aspect) });

function useCamera(box: React.RefObject<HTMLDivElement | null>, preview: boolean | 'whole') {
  const [size, setSize] = useState({ w: 1000, h: 600 });
  const [camera, setCamera] = useState<Camera>(() => overview(1.7));
  const [gliding, setGliding] = useState(false);
  const touched = useRef(false);
  const dragged = useRef(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => {
      const next = { w: el.clientWidth || 1, h: el.clientHeight || 1 };
      setSize(next);
      if (!touched.current) setCamera((preview === true ? poster : overview)(next.w / next.h));
      else setCamera((c) => clampCamera(c, next.w / next.h));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [box, preview]);

  const zoom = useCallback((factor: number, px?: number, py?: number) => {
    touched.current = true;
    setGliding(false);
    setCamera((c) => {
      const el = box.current!;
      const [bw, bh] = [el.clientWidth, el.clientHeight];
      const next = clampCamera({ ...c, w: c.w * factor }, bw / bh);
      // The point under the pointer stays where it is.
      const dx = (px ?? bw / 2) - bw / 2;
      const dy = (py ?? bh / 2) - bh / 2;
      return clampCamera({ ...next, x: c.x + (dx * (c.w - next.w)) / bw, y: c.y + (dy * (c.w - next.w)) / bw }, bw / bh);
    });
  }, [box]);

  useEffect(() => {
    if (preview) return;
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [box, zoom, preview]);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      dragged.current = false;
      if ((e.target as Element).closest('button')) return;
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: React.PointerEvent) => {
      const before = fingers.current.get(e.pointerId);
      if (!before) return;
      const now = { x: e.clientX, y: e.clientY };
      const [dx, dy] = [now.x - before.x, now.y - before.y];
      if (fingers.current.size === 2) {
        const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1];
        const was = Math.hypot(before.x - other.x, before.y - other.y);
        const is = Math.hypot(now.x - other.x, now.y - other.y);
        fingers.current.set(e.pointerId, now);
        if (was && is) zoom(was / is);
        return;
      }
      if (!dragged.current && Math.hypot(dx, dy) < 5) return;
      if (!dragged.current) box.current!.setPointerCapture(e.pointerId);
      dragged.current = true;
      touched.current = true;
      fingers.current.set(e.pointerId, now);
      setGliding(false);
      const { clientWidth: bw, clientHeight: bh } = box.current!;
      setCamera((c) => clampCamera({ ...c, x: c.x - (dx * c.w) / bw, y: c.y - (dy * c.w) / bw }, bw / bh));
    },
    onPointerUp: (e: React.PointerEvent) => void fingers.current.delete(e.pointerId),
    onPointerCancel: (e: React.PointerEvent) => void fingers.current.delete(e.pointerId),
  };

  const go = (to: Camera) => {
    touched.current = true;
    setGliding(true);
    setCamera(clampCamera(to, box.current!.clientWidth / box.current!.clientHeight));
  };
  const scale = size.w / camera.w;
  const view = { x: camera.x - camera.w / 2, y: camera.y - size.h / scale / 2, w: camera.w, h: size.h / scale };
  /** Where a point of the drawing is, in pixels of the box. */
  const place = ([x, y]: [number, number]): [number, number] => [(x - view.x) * scale, (y - view.y) * scale];
  return { size, camera, view, scale, gliding, place, zoom, go, handlers, dragged, aspect: size.w / size.h };
}

// ---------- the moving parts ----------

/** Anyone whose place depends on what is happening. They walk there. */
function Staff({ person, broken, bad }: { person: Person; broken: boolean; bad: boolean }) {
  const spot = (broken && person.crisis) || person.calm;
  const [walking, setWalking] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setWalking(true);
    const timer = setTimeout(() => setWalking(false), 3200);
    return () => clearTimeout(timer);
  }, [spot]);
  const [px, py] = at(spot.x, spot.y);
  const seated = spot.seated && !walking;
  return (
    <g className="office-move" style={{ transform: `translate(${px}px, ${py}px)` }}>
      <ellipse rx="10" ry="5" fill="#1a1520" opacity="0.24" />
      <g className={walking ? 'office-step' : seated ? 'office-type' : 'office-breathe'}>
        <Figure {...person.looks} seated={seated} walking={walking} />
      </g>
      {bad && person.alarmed && <g transform="translate(0 -60)"><AlertMark /></g>}
    </g>
  );
}

const Walker = memo(function Walker({ w }: { w: (typeof WALKERS)[number] }) {
  const [x, y] = at(...w.from);
  const [tx, ty] = at(...w.to);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="office-wander" style={{ '--dx': `${tx - x}px`, '--dy': `${ty - y}px`, animationDuration: `${w.seconds}s` } as React.CSSProperties}>
        <ellipse rx="10" ry="5" fill="#1a1520" opacity="0.24" />
        <g className="office-step"><Figure {...w.looks} walking /></g>
      </g>
    </g>
  );
});

function ServerRack({ rack, slot, onRack }: { rack: Rack; slot: [number, number]; onRack: (id: string) => void }) {
  const [x, y] = slot;
  const hot = rack.health === 'overloaded' || rack.health === 'down';
  const top = at(x + 0.4, y + 0.45, 74);
  return (
    <g className="office-rack" role="button" tabIndex={0} aria-label={`${rack.label}: ${rack.health}. Look closer.`} onMouseDown={(e) => e.preventDefault()} onClick={() => onRack(rack.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRack(rack.id))}>
      {(hot || rack.selected) && <Flat x={x - 0.14} y={y - 0.1} w={1.1} d={1.25} fill={hot ? '#ff5a5f' : '#3f8fd0'} opacity="0.55" className={hot ? 'office-pulse' : undefined} />}
      <RackUnit x={x} y={y} light={LIGHT[rack.health]} blink={rack.health !== 'down'} dim={rack.health === 'down'} />
      {hot && [0, 1, 2].map((i) => <circle key={i} className="office-smoke" style={{ animationDelay: `${i * 0.7}s` }} cx={top[0] + (i - 1) * 7} cy={top[1]} r="7" fill="#4d5261" />)}
      {hot && (
        <g className="pointer-events-none">
          <circle cx={top[0]} cy={top[1]} r="15" fill="#ff5a5f" opacity="0.45" className="office-pulse" />
          <circle cx={top[0]} cy={top[1]} r="5.500" fill="#ff5a5f" stroke="#fff" strokeWidth="1.500" />
        </g>
      )}
    </g>
  );
}

/** The big screen on the operations wall. */
function WallScreen({ company, failing, latencyMs, history, racks, broken }: Pick<Props, 'company' | 'failing' | 'latencyMs' | 'history' | 'racks'> & { broken: boolean }) {
  const tone = failing >= 2 ? '#ff5a5f' : '#4ade9a';
  const chart = history.slice(-40).map((v, i) => `${i * 2.6},${30 - (Math.min(100, v) / 100) * 27}`).join(' ');
  return (
    <g transform={onWallX(8.7, 0, 90)}>
      <rect width="310" height="66" rx="4" fill="#0b0e13" stroke={broken ? '#ff5a5f' : '#3b4256'} strokeWidth="3" />
      <path d="M11 8l9 6-9 6z" fill="#f6f3ec" />
      {LOGOS[company] ? (
        <>
          <text x="26" y="18" fontSize="11" fontWeight="700" fill="#e9e6df" letterSpacing="2">LIVE</text>
          <image href={LOGOS[company].src} x="64" y="6" width="100" height="16" preserveAspectRatio="xMinYMid meet" />
        </>
      ) : <text x="26" y="18" fontSize="11" fontWeight="700" fill="#e9e6df" letterSpacing="2">{company.toUpperCase()} LIVE</text>}
      <text x="12" y="43" fontSize="21" fontWeight="600" className="mono" fill={tone}>{Math.round(failing)}%</text>
      <text x="12" y="56" fontSize="7" fill="#7a8599">REQUESTS FAILING</text>
      {history.length > 1 && <polyline transform="translate(74 27)" points={chart} fill="none" stroke={tone} strokeWidth="1.800" />}
      <text x="190" y="18" fontSize="7" fill="#7a8599">RESPONSE {latencyMs >= 1000 ? `${(latencyMs / 1000).toFixed(1)} s` : `${Math.round(latencyMs)} ms`}</text>
      {racks.slice(0, 8).map((r, i) => (
        <g key={r.id} transform={`translate(${190 + (i % 2) * 58} ${25 + Math.floor(i / 2) * 9.5})`}>
          <circle cx="3" cy="3" r="2.600" fill={LIGHT[r.health]} />
          <text x="9" y="5.500" fontSize="6.500" fill="#a3acbb">{r.label.slice(0, 11)}</text>
        </g>
      ))}
    </g>
  );
}

// ---------- the minimap ----------

function Minimap({ racks, view, broken, onPick }: { racks: Rack[]; view: { x: number; y: number; w: number; h: number }; broken: boolean; onPick: (x: number, y: number) => void }) {
  return (
    <div className="office-map popover">
      <span className="label flex items-center justify-between px-1"><span>Floor map</span>{broken && <span className="text-bad">● Fault</span>}</span>
      <svg
        viewBox="-610 -40 1540 810" className="w-full cursor-pointer" role="img" aria-label="Floor map. Click to move there."
        onClick={(e) => {
          const svg = e.currentTarget;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
          onPick(p.x, p.y);
        }}
      >
        {ROOMS.map((r, i) => (
          <path key={r.name} d={path(at(r.x, r.y), at(r.x + r.w, r.y), at(r.x + r.w, r.y + r.d), at(r.x, r.y + r.d))} fill={ROOM_TINT[i]} opacity="0.55" stroke="#e9e6df" strokeOpacity="0.35" strokeWidth="6" />
        ))}
        {racks.slice(0, SLOTS.length).map((r, i) => {
          const [x, y] = at(SLOTS[i]![0] + 0.4, SLOTS[i]![1] + 0.45);
          return <circle key={r.id} cx={x} cy={y} r="20" fill={LIGHT[r.health]} className={r.health === 'overloaded' ? 'office-pulse' : undefined} />;
        })}
        <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="none" stroke="#f6f3ec" strokeWidth="9" />
      </svg>
    </div>
  );
}

// ---------- the office ----------

export function Office({ company, colour = '#7cc4ff', mood, failing, latencyMs, history, racks, speech, working, onRack, preview = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cam = useCamera(box, preview);
  const broken = mood === 'crisis' || mood === 'lost';
  const ground = useMemo(() => <Ground company={company} colour={colour} />, [company, colour]);
  const still = useMemo(() => furnish(company, colour), [company, colour]);
  const glow = broken ? '#ff5a5f' : '#7cc4ff';

  const items: Item[] = [...still];
  const add = (key: string, d: number, el: React.ReactNode) => items.push({ key, d, el });
  NOC_DESKS.forEach(([x, y], i) => {
    add(`desk-${i}`, x + y + 1.4, <Desk x={x} y={y} glow={glow} lamp={i % 3 === 0} />);
    add(`desk-chair-${i}`, x + y + 2.2, <Chair x={x + 0.9} y={y + 1.35} />);
  });
  POD_DESKS.forEach(([x, y], i) => add(`pod-${i}`, x + y + 1.4, <Desk x={x} y={y} glow={glow} second={i === 0} wood="#e4d9c6" />));
  for (const p of CAST) {
    const spot = (broken && p.crisis) || p.calm;
    // A seated person is drawn just after their chair.
    add(p.id, spot.x + spot.y + (spot.seated ? 0.12 : 0), <Staff person={p} broken={broken} bad={broken} />);
  }
  for (const w of WALKERS) add(w.id, (w.from[0] + w.from[1] + w.to[0] + w.to[1]) / 2 + 0.3, <Walker w={w} />);
  racks.slice(0, SLOTS.length).forEach((r, i) => add(`rack-${r.id}`, SLOTS[i]![0] + SLOTS[i]![1] + 0.9, <ServerRack rack={r} slot={SLOTS[i]!} onRack={(id) => !cam.dragged.current && onRack(id)} />));
  items.sort((a, b) => a.d - b.d);

  const speaker = speech && CAST.find((p) => p.who === speech.who)!;
  const spoken = speaker && cam.place(at(((broken && speaker.crisis) || speaker.calm).x, ((broken && speaker.crisis) || speaker.calm).y, 62));

  return (
    <div className={`office absolute inset-0 select-none overflow-hidden ${preview ? 'pointer-events-none' : 'touch-none'}`} ref={box} {...(preview ? {} : cam.handlers)}
      // A click on anything that is not a server drops the selection; a drag does not.
      onClick={(e) => !cam.dragged.current && !(e.target as Element).closest('.office-rack, .popover, button') && onRack(null)}
    >
      <svg className={`h-full w-full ${cam.gliding ? 'office-glide' : ''}`} viewBox={`${cam.view.x} ${cam.view.y} ${cam.view.w} ${cam.view.h}`} role="group" aria-label={`${company} office. ${broken ? 'Something is wrong.' : 'All is calm.'}`}>
        <OfficeDefs />
        {ground}
        <WallScreen company={company} failing={failing} latencyMs={latencyMs} history={history} racks={racks} broken={broken} />
        {items.map((i) => <g key={i.key}>{i.el}</g>)}
        {racks.slice(0, SLOTS.length).map((r, i) => (
          <path key={r.id} d={`M${at(SLOTS[i]![0] + 0.4, SLOTS[i]![1] + 0.45, 74).join(' ')}L${at(SLOTS[i]![0] + 0.4, SLOTS[i]![1] + 0.45, tagHeight(i)).join(' ')}`} stroke="#2b2f3a" strokeWidth="1.200" />
        ))}
        {broken && (
          <g className="pointer-events-none">
            {[[19.4, 0.2], [W - 0.3, 7.5], [7.6, 0.2]].map(([x, y], i) => {
              const [px, py] = at(x!, y!, 70);
              return <g key={i}><circle cx={px} cy={py} r="26" fill="#ff5a5f" opacity="0.35" className="office-pulse" /><circle cx={px} cy={py} r="7" fill="#ff5a5f" stroke="#fff" /></g>;
            })}
          </g>
        )}
      </svg>

      {broken && <div className="office-red" aria-hidden="true" />}
      <span className="office-mark">© 2026 Raj Saha · StackPlay</span>

      {/* Names and speech are ordinary text, so they stay readable at any zoom. */}
      {!preview && racks.slice(0, SLOTS.length).map((r, i) => {
        const hot = r.health === 'overloaded' || r.health === 'down';
        if (cam.scale < 0.45 && !hot && !r.selected) return null;
        const [x, y] = cam.place(at(SLOTS[i]![0] + 0.4, SLOTS[i]![1] + 0.45, tagHeight(i)));
        return (
          <button key={r.id} tabIndex={-1} data-rack={r.id} className={`office-tag ${hot ? 'office-tag-hot' : ''} ${r.selected ? 'office-tag-on' : ''}`} style={{ left: x, top: y }} onClick={() => onRack(r.id)}>
            <i style={{ background: LIGHT[r.health] }} />{r.label}
          </button>
        );
      })}
      {working && (() => {
        const [x, y] = cam.place(at(23.6, 7.2, 20));
        return <span className="office-tag office-tag-on" style={{ left: x, top: y }}>Rolling out…</span>;
      })()}
      {speech && spoken && (
        <div className="office-say" role="status" style={{ left: Math.max(110, Math.min(cam.size.w - 110, spoken[0])), top: Math.max(76, Math.min(cam.size.h - 8, spoken[1])) }}>
          <b>{NAMES[speech.who]}</b>
          <span>{speech.text}</span>
        </div>
      )}

      {!preview && <div className="absolute left-3 top-3 flex flex-col gap-2">
        {broken && <button data-tour="problem" className="btn !h-8 border border-bad/60 bg-ink-900/90 text-bad" onClick={() => cam.go(serverView(cam.aspect))}>◎ Go to the problem</button>}
        <div className="popover flex w-fit gap-0.5 p-1">
          <button className="btn btn-ghost btn-icon" aria-label="Zoom in" onClick={() => cam.zoom(0.75)}>+</button>
          <button className="btn btn-ghost btn-icon" aria-label="Zoom out" onClick={() => cam.zoom(1.33)}>−</button>
          <button className="btn btn-ghost !h-8 !px-2" onClick={() => cam.go(overview(cam.aspect))}>Whole office</button>
          <button className="btn btn-ghost !h-8 !px-2" onClick={() => cam.go(serverView(cam.aspect))}>Servers</button>
        </div>
      </div>}
      {!preview && <Minimap racks={racks} view={cam.view} broken={broken} onPick={(x, y) => cam.go({ ...cam.camera, x, y })} />}
    </div>
  );
}

