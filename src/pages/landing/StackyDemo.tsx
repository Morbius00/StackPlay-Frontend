/** A short looping replay of Stacky turning one sentence into an architecture. Scripted: no AI is called. */
import { useEffect, useRef, useState } from 'react';
import { Mascot } from '../../app/Mascot';
import { NodeArt } from '../../assets/nodes/NodeArt';
import { toPath, type Pt } from '../../features/canvas/geometry';
import { depths, drawBeams, HOP } from '../../features/effects/beam';
import { useReducedMotion } from '../../lib/ui';
import type { NodeKind } from '../../shared/graph';

const PROMPT = 'I want to build a food ordering app';

/** Centres on a 640 by 320 stage. */
const NODES: Record<string, { kind: NodeKind; name: string; x: number; y: number; count?: number }> = {
  users: { kind: 'users', name: 'Diners', x: 48, y: 144 },
  lb: { kind: 'loadBalancer', name: 'Load balancer', x: 172, y: 144, count: 2 },
  menu: { kind: 'appService', name: 'Menu service', x: 316, y: 72, count: 4 },
  order: { kind: 'appService', name: 'Order service', x: 316, y: 216, count: 6 },
  cache: { kind: 'cache', name: 'Menu cache', x: 468, y: 40, count: 2 },
  db: { kind: 'sqlDb', name: 'Database', x: 468, y: 144, count: 3 },
  queue: { kind: 'queue', name: 'Order queue', x: 468, y: 248 },
  notify: { kind: 'notifier', name: 'Notifications', x: 592, y: 248, count: 3 },
};

type Step = { say: string } & ({ add: string } | { link: [string, string] });
const STEPS: Step[] = [
  { add: 'users', say: 'First, the people ordering food.' },
  { add: 'lb', say: 'A load balancer to share the requests.' },
  { link: ['users', 'lb'], say: 'Connecting them.' },
  { add: 'menu', say: 'A service for browsing menus.' },
  { link: ['lb', 'menu'], say: 'Connecting it.' },
  { add: 'order', say: 'Another one just for orders.' },
  { link: ['lb', 'order'], say: 'Connecting it.' },
  { add: 'cache', say: 'Menus are read a lot, so I cache them.' },
  { link: ['menu', 'cache'], say: 'Menu reads go here first.' },
  { add: 'db', say: 'A database with read replicas.' },
  { link: ['menu', 'db'], say: 'Menus are stored here.' },
  { link: ['order', 'db'], say: 'Orders too.' },
  { add: 'queue', say: 'A queue, so a rush cannot swamp anything.' },
  { link: ['order', 'queue'], say: 'New orders wait in line.' },
  { add: 'notify', say: 'And updates for the hungry customer.' },
  { link: ['queue', 'notify'], say: 'Done connecting.' },
];

const TYPED = 2200;
const BUILD = 4600;
const STEP = 850;
const DONE = BUILD + STEPS.length * STEP;
const END = DONE + 5000;

const PHASES = [
  ['You describe it', 'One sentence about your app is enough.'],
  ['Stacky plans it', 'It picks the components and how many of each you need.'],
  ['Stacky builds it', 'Component by component, on your canvas, in front of you.'],
  ['You run it', 'Send traffic, see what holds, then ask for changes.'],
];

/** One curve from the right of a component to the left of the next, for both the line and its light. */
const points = (from: string, to: string): [Pt, Pt, Pt, Pt] => {
  const a = { x: NODES[from]!.x + 32, y: NODES[from]!.y };
  const d = { x: NODES[to]!.x - 32, y: NODES[to]!.y };
  const mid = (a.x + d.x) / 2;
  return [a, { x: mid, y: a.y }, { x: mid, y: d.y }, d];
};
const curve = (from: string, to: string) => {
  const [a, b, c, d] = points(from, to);
  return `M${a.x} ${a.y} C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;
};

/** The same traffic light the canvas draws while a design runs. */
function Beams({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const run = useRef(playing);
  run.current = playing;
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d')!;
    const links = STEPS.flatMap((s) => ('link' in s ? [s.link] : []));
    const paths = links.map(([from, to]) => ({ from, path: toPath(points(from, to)) }));
    const depth = depths(Object.keys(NODES).map((id) => ({ id })), links.map(([source, target]) => ({ source, target })));
    const css = getComputedStyle(document.documentElement);
    const colour = (name: string) => css.getPropertyValue(name).trim();
    const colours = { request: colour('--beam-request'), reply: colour('--beam-reply'), failed: colour('--beam-failed') };
    let clock = 0;
    let last = 0;
    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (run.current) clock += Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const ratio = Math.min(2, devicePixelRatio);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, width, height);
      c.scale(width / 640, height / 320);
      for (const { from, path } of paths) {
        drawBeams(c, path, { clock, depth: depth.get(from) ?? 0, colours, bright: true, strength: 0.92, duration: HOP, failing: 0 });
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" />;
}
const left = (x: number) => `${(x / 640) * 100}%`;
const top = (y: number) => `${(y / 320) * 100}%`;

/** Time since the replay began. It only moves while the demo is on screen. */
function useClock(playing: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [time, setTime] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.3 });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || !playing || reduced) return;
    const timer = setInterval(() => setTime((t) => (t + 100) % END), 100);
    return () => clearInterval(timer);
  }, [seen, playing, reduced]);
  // With motion reduced, the finished design is shown as a still picture.
  return { ref, time: reduced ? DONE : time, reduced };
}

export function StackyDemo() {
  const [playing, setPlaying] = useState(true);
  const { ref, time, reduced } = useClock(playing);
  const phase = time < TYPED ? 0 : time < BUILD ? 1 : time < DONE ? 2 : 3;
  const index = phase < 2 ? -1 : Math.min(STEPS.length - 1, Math.floor((time - BUILD) / STEP));
  const step = phase === 2 ? STEPS[index]! : null;
  // A step takes effect once the cursor has had time to get there.
  const landed = phase === 3 ? STEPS.length : index + ((time - BUILD) % STEP >= 500 ? 1 : 0);
  const shown = STEPS.slice(0, Math.max(0, landed));
  const added = shown.flatMap((s) => ('add' in s ? [s.add] : []));
  const links = shown.flatMap((s) => ('link' in s ? [s.link] : []));
  const target = step && NODES['add' in step ? step.add : step.link[1]]!;
  const cursor = target ? { x: 'add' in step! ? target.x : target.x - 32, y: target.y } : null;
  const say =
    phase === 0 ? 'Tell me what you want to build.'
    : phase === 1 ? 'Got it. A food ordering app. Let me plan it out…'
    : phase === 2 ? step!.say
    : 'Your design is ready. Press Run and try it!';

  return (
    <div ref={ref} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <ol className="sd-steps self-center">
        {PHASES.map(([title, text], i) => (
          <li key={title} data-on={phase === i || reduced || undefined}>
            <i>{i + 1}</i>
            <h3 className="text-[17px] text-bone-50">{title}</h3>
            <p className="small mt-1">{text}</p>
          </li>
        ))}
      </ol>

      <figure className="lp-window sd-window">
        <div className="lp-window-bar">
          <span>Stacky at work · example</span>
          {!reduced && <button className="uppercase hover:text-bone-50" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>}
        </div>
        <div className="sd-prompt" aria-hidden="true">
          <span>{PROMPT.slice(0, Math.ceil((time / (TYPED - 500)) * PROMPT.length))}{phase === 0 && <i className="sd-caret" />}</span>
          <span className="sd-send" data-press={(time >= TYPED - 200 && time < TYPED + 100) || undefined}>Build it</span>
        </div>
        <div className="sd-stage" role="img" aria-label="Stacky adds users, a load balancer, menu and order services, a cache, a database, a queue and notifications, and connects them.">
          <svg viewBox="0 0 640 320" aria-hidden="true">
            {links.map(([a, b]) => <path key={a + b} className="sd-link" d={curve(a, b)} pathLength="100" />)}
          </svg>
          {phase === 3 && !reduced && <Beams playing={playing} />}
          {added.map((id) => {
            const n = NODES[id]!;
            return (
              <div key={id} className="sd-node" data-done={phase === 3 || undefined} style={{ left: left(n.x - 32), top: top(n.y - 32) }} aria-hidden="true">
                <NodeArt kind={n.kind} />
                <span>{n.name}{n.count && <small>× {n.count}</small>}</span>
              </div>
            );
          })}
          {cursor && (
            <div className="sd-cursor" style={{ left: left(cursor.x), top: top(cursor.y) }} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 16 16"><path d="M1 1l5.5 14 2-6.5L15 6.5z" fill="var(--signal-focus)" stroke="var(--ink-950)" strokeWidth="1" /></svg>
              <span className="stacky-tag" data-flip={cursor.x > 500 || undefined}><img src="/mascot/stacky-face.webp" alt="" /><b>Stacky</b></span>
            </div>
          )}
        </div>
        <figcaption className="sd-say">
          <Mascot pose={phase === 3 ? 'done' : phase === 2 ? 'build' : phase === 1 ? 'plan' : 'hello'} />
          <div className="min-w-0">
            <p className="label mono">{['Waiting for your idea', 'Planning', `Building ${index + 1} of ${STEPS.length}`, 'Done'][phase]}</p>
            <p className="mt-1 text-[15px] leading-6 text-bone-100">{say}</p>
          </div>
        </figcaption>
      </figure>
    </div>
  );
}
