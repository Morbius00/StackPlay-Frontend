/** Stacky as a pet: busy with something, gets bored, and can be picked up, dropped and thrown about. */
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../lib/ui';
import { Cheer, Chute, Hurt, Rocket } from './PetArt';
import { BODY, hop, needsChute, step, type Body, type Room } from './toss';

const POSES = ['code', 'idea', 'done', 'wave', 'hello', 'cheer', 'wonder', 'tada', 'stand', 'think'] as const;
type Pose = (typeof POSES)[number];

type Act = { name: string; poses: Pose[]; every: number; lasts: number; say?: string };
const CODING: Act = { name: 'code', poses: ['code', 'code', 'idea', 'code', 'done'], every: 1500, lasts: 9000 };
const FUN: Act[] = [
  { name: 'wave', poses: ['wave', 'hello'], every: 320, lasts: 2600, say: 'Hi there!' },
  { name: 'dance', poses: ['cheer', 'stand'], every: 280, lasts: 3200, say: '♪ ♫' },
  { name: 'wonder', poses: ['wonder'], every: 1000, lasts: 3000, say: 'Cache it?' },
  { name: 'ship', poses: ['tada'], every: 1000, lasts: 2600, say: 'Shipped!' },
];

/** On the chat box Stacky is small and codes; beside the AI coach they are big and think. */
const HOMES = {
  composer: { size: BODY, art: '/mascot/pet', home: CODING, fun: FUN, poke: 24 },
  coach: {
    size: { width: 160, height: 220 }, art: '/mascot/pet-lg', poke: 40,
    home: { name: 'think', poses: ['think', 'think', 'wonder', 'think', 'idea'], every: 1800, lasts: 9000 } as Act,
    fun: [
      { name: 'wave', poses: ['wave', 'hello'], every: 320, lasts: 2600, say: 'Pat my head!' },
      { name: 'nap', poses: ['think'], every: 1000, lasts: 5000 },
      { name: 'wonder', poses: ['wonder'], every: 1000, lasts: 3000, say: 'Why is p99 so high?' },
      { name: 'dance', poses: ['cheer', 'stand'], every: 280, lasts: 3200, say: 'Found it!' },
      { name: 'ship', poses: ['tada'], every: 1000, lasts: 2600, say: 'Try a cache.' },
    ] as Act[],
  },
};

/** seat: at home; held: in the hand; air: falling; floor: just landed; home: hopping back. */
type Mode = 'seat' | 'held' | 'air' | 'floor' | 'home';

export function StackyPet({ at = 'composer', eager }: { at?: keyof typeof HOMES; eager?: 'typing' | 'starting' | null }) {
  const { size, art, home, fun, poke: jump } = HOMES[at];
  const reduced = useReducedMotion();
  const seat = useRef<HTMLDivElement>(null);
  const pet = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<Mode>('seat');
  const [act, setAct] = useState<Act>(home);
  const [frame, setFrame] = useState(0);
  /** A pose and words that win over whatever Stacky was doing, for a moment. */
  const [mood, setMood] = useState<{ pose: Pose; say?: string } | null>(null);
  const [chute, setChute] = useState(false);
  const [hurt, setHurt] = useState(false);
  /** The rocket pack, and for the big one what patting and tickling add. */
  const [fx, setFx] = useState<'love' | 'party' | 'tickle' | 'rocket' | null>(null);
  const drops = useRef(0);
  const taps = useRef({ count: 0, at: 0, head: false });
  /** The same as `mode`, readable inside the animation loop. */
  const now = useRef<Mode>('seat');
  const body = useRef<Body>({ x: 0, y: 0, vx: 0, vy: 0 });
  const grip = useRef({ dx: 0, dy: 0, x: 0, y: 0, moved: false, trail: [] as { x: number; y: number; t: number }[] });
  const loop = useRef(0);
  const timers = useRef<number[]>([]);
  const tilt = useRef(0);
  const still = useRef(0);
  /** Stops listening for the hand. */
  const unhand = useRef(() => {});

  const later = (ms: number, run: () => void) => void timers.current.push(window.setTimeout(run, ms));
  const become = (next: Mode) => {
    now.current = next;
    setMode(next);
  };
  const quiet = () => {
    cancelAnimationFrame(loop.current);
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const feel = (pose: Pose, say: string | undefined, ms: number) => {
    setMood({ pose, say });
    later(ms, () => setMood(null));
  };

  /** Puts the body on screen. The seat moves with the page, so it is measured each time. */
  function draw() {
    const spot = seat.current?.getBoundingClientRect();
    if (!spot || !pet.current) return;
    // Keeps what Stacky says on screen near the edges.
    pet.current.toggleAttribute('data-left', body.current.x < 80);
    pet.current.toggleAttribute('data-high', body.current.y < 26);
    pet.current.style.transform = `translate3d(${body.current.x - spot.left}px, ${body.current.y - spot.top}px, 0)`;
    // Only Stacky tilts, so the words stay upright and on screen.
    (pet.current.firstElementChild as HTMLElement).style.rotate = `${tilt.current}deg`;
  }
  function sit() {
    tilt.current = 0;
    if (pet.current) pet.current.style.transform = '';
    if (pet.current) (pet.current.firstElementChild as HTMLElement).style.rotate = '';
    pet.current?.removeAttribute('data-left');
    pet.current?.removeAttribute('data-high');
    become('seat');
  }

  function room(): Room {
    const box = seat.current?.parentElement?.querySelector('.glow-ring')?.getBoundingClientRect();
    return {
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
      ledge: box ? { left: box.left, right: box.right, top: box.top + 6 } : null,
    };
  }

  /** Runs `tick` every frame until it returns false. */
  function animate(tick: (dt: number, time: number) => boolean) {
    let last = performance.now();
    const run = (time: number) => {
      const dt = Math.min(0.032, Math.max(0, (time - last) / 1000));
      last = time;
      if (tick(dt, time)) loop.current = requestAnimationFrame(run);
    };
    loop.current = requestAnimationFrame(run);
  }

  function goHome(sore: boolean) {
    become('home');
    setMood({ pose: sore ? 'think' : 'cheer' });
    const from = { x: body.current.x, y: body.current.y };
    const start = performance.now();
    animate((_, time) => {
      const box = seat.current?.getBoundingClientRect();
      if (!box) return false;
      const t = Math.min(1, Math.max(0, (time - start) / 750));
      Object.assign(body.current, hop(from, { x: box.left, y: box.top }, t));
      tilt.current *= 0.85;
      draw();
      if (t < 1) return true;
      sit();
      if (!sore) {
        setMood(null);
        return false;
      }
      // Nurses the bruise for a moment before getting back to work.
      setMood({ pose: 'think', say: 'That hurt!' });
      later(2200, () => {
        setHurt(false);
        setMood(null);
      });
      return false;
    });
  }

  function fall() {
    become('air');
    let hardest = 0;
    let under = false;
    let since = 0;
    // The parachute belongs to the chat box; the big one beside the coach never opens one.
    const soft = at === 'composer' && needsChute(body.current, room(), size);
    animate((dt) => {
      since += dt;
      // A moment of free fall before the parachute pops.
      if (soft && !under && since > 0.18) {
        under = true;
        setChute(true);
        setMood({ pose: 'hello', say: 'Wheee!' });
      }
      const next = step(body.current, dt, room(), under, size);
      body.current = next.body;
      if (next.impact > hardest) {
        hardest = next.impact;
        if (hardest > 1400) {
          setHurt(true);
          setMood({ pose: 'think', say: 'Ouch!' });
        }
      }
      if (under && !next.resting) tilt.current = Math.sin(since * 3.2) * 10;
      else tilt.current = next.resting || next.impact > 0 ? tilt.current * 0.3 : tilt.current + next.body.vx * dt * 0.12;
      draw();
      if (!next.resting) return true;
      tilt.current = 0;
      draw();
      become('floor');
      setChute(false);
      const sore = hardest > 1400;
      setMood(sore ? { pose: 'think', say: 'Owww…' } : under ? { pose: 'cheer', say: 'Safe!' } : { pose: 'stand' });
      later(sore ? 1800 : under ? 800 : 600, () => goHome(sore));
      return false;
    });
  }

  function grab(e: React.PointerEvent) {
    // Not the right button, nor a Mac control-click: the menu would swallow the release.
    if (e.button !== 0 || e.ctrlKey || now.current === 'held') return;
    e.preventDefault();
    const rect = seat.current!.getBoundingClientRect();
    // Caught mid-flight, it is where the last frame left it.
    if (now.current === 'seat') body.current = { x: rect.left, y: rect.top, vx: 0, vy: 0 };
    quiet();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // The listeners below follow the hand without it.
    }
    grip.current = { dx: e.clientX - body.current.x, dy: e.clientY - body.current.y, x: e.clientX, y: e.clientY, moved: false, trail: [] };
    become('held');
    setChute(false);
    setHurt(false);
    setFx(null);
    setMood({ pose: at === 'coach' ? 'stand' : 'hello' });
    follow(e.pointerId);
  }

  /**
   * Follows the hand on the whole window. A browser can drop the release (a menu, another app, a lost
   * capture), so anything that means the hand has gone counts as letting go.
   */
  function follow(pointer: number) {
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      // Moving with no button down: the release went missing.
      if (e.buttons === 0) release(e.timeStamp);
      else drag(e);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === pointer) release(e.timeStamp);
    };
    const gone = () => release(performance.now());
    // In the capture phase: the press that picked it up has already passed there, so it is not heard twice,
    // and listening starts at once, however quick the click.
    const heard = [['pointermove', move, true], ['pointerup', up, true], ['pointercancel', up, true], ['pointerdown', gone, true], ['contextmenu', gone, true], ['blur', gone, false]] as const;
    for (const [type, on, capture] of heard) window.addEventListener(type, on as EventListener, capture);
    unhand.current = () => {
      for (const [type, on, capture] of heard) window.removeEventListener(type, on as EventListener, capture);
    };
  }

  function drag(e: PointerEvent) {
    if (now.current !== 'held') return;
    const g = grip.current;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
      g.moved = true;
      setMood({ pose: 'hello', say: 'Wheee!' });
    }
    const bounds = room();
    const x = Math.min(bounds.width - size.width, Math.max(0, e.clientX - g.dx));
    const y = Math.min(bounds.height - size.height, Math.max(0, e.clientY - g.dy));
    tilt.current = Math.max(-35, Math.min(35, tilt.current * 0.6 + (x - body.current.x) * 0.9));
    body.current = { x, y, vx: 0, vy: 0 };
    g.trail = [...g.trail.filter((p) => e.timeStamp - p.t < 90), { x, y, t: e.timeStamp }];
    draw();
    // Hangs straight again once the hand stops.
    clearTimeout(still.current);
    still.current = window.setTimeout(() => {
      if (now.current !== 'held') return;
      tilt.current = 0;
      draw();
    }, 120);
  }

  function release(time: number) {
    if (now.current !== 'held') return;
    unhand.current();
    clearTimeout(still.current);
    const g = grip.current;
    // The big one feels where they were touched.
    if (!g.moved) return at === 'coach' ? pat(g.dy < size.height * 0.52) : poke();
    // With less motion it still moves with the hand, but goes straight back.
    if (reduced) {
      setMood(null);
      return sit();
    }
    // How fast the hand was going just before letting go; a pause first means a plain drop.
    const first = g.trail.find((p) => time - p.t < 90);
    const last = g.trail[g.trail.length - 1];
    if (first && last && last.t > first.t) {
      const seconds = (last.t - first.t) / 1000;
      body.current.vx = Math.max(-2800, Math.min(2800, (last.x - first.x) / seconds));
      body.current.vy = Math.max(-2800, Math.min(2800, (last.y - first.y) / seconds));
    }
    // Let go gently up high, the big one flies home. The small one takes turns: rocket pack, then parachute.
    if (needsChute(body.current, room(), size) && (at === 'coach' || drops.current++ % 2 === 0)) return fly();
    fall();
  }

  /** The rocket pack: a loop on the way home. */
  function fly() {
    become('home');
    setFx('rocket');
    setMood({ pose: 'hello', say: 'Blast off!' });
    const from = { x: body.current.x, y: body.current.y };
    const start = performance.now();
    animate((_, time) => {
      const spot = seat.current?.getBoundingClientRect();
      if (!spot) return false;
      const t = Math.min(1, Math.max(0, (time - start) / 1900));
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const loopSize = Math.sin(Math.PI * t) * 110;
      const bounds = room();
      const x = from.x + (spot.left - from.x) * ease + Math.sin(2 * Math.PI * ease) * loopSize;
      const y = from.y + (spot.top - from.y) * ease - (1 - Math.cos(2 * Math.PI * ease)) * loopSize * 0.6;
      const next = { x: Math.min(bounds.width - size.width, Math.max(0, x)), y: Math.min(bounds.height - size.height, Math.max(0, y)) };
      // Leans the way it is flying.
      tilt.current = Math.max(-40, Math.min(40, (next.x - body.current.x) * 3));
      Object.assign(body.current, next);
      draw();
      if (t < 1) return true;
      sit();
      setFx(null);
      feel('cheer', 'Nailed it!', 1400);
      return false;
    });
  }

  /** Twice on the head is affection, more is a party; the tummy is ticklish. */
  function pat(head: boolean) {
    const last = taps.current;
    const time = performance.now();
    const count = last.head === head && time - last.at < 700 ? last.count + 1 : 1;
    taps.current = { count, at: time, head };
    quiet();
    sit();
    setChute(false);
    setHurt(false);
    const [pose, say, effect, ms]: [Pose, string, typeof fx, number] = !head
      ? count === 1 ? ['stand', 'Hm?', null, 900] : ['cheer', 'That tickles!', 'tickle', 1600]
      : count === 1 ? ['stand', 'Again!', null, 900]
        : count === 2 ? ['cheer', 'Aww, thanks!', 'love', 2200]
          : ['tada', 'Party time!', 'party', 2600];
    setMood({ pose, say });
    setFx(effect);
    later(ms, () => {
      setMood(null);
      setFx(null);
    });
    // A squash under the hand. It stays put, so the next pat lands too.
    if (!reduced) pet.current?.animate([{ scale: '1 1' }, { scale: '1.06 0.92' }, { scale: '1 1' }], { duration: 260, easing: 'ease-out' });
  }

  /** Straight back to the seat, whatever was going on. */
  function rescue() {
    quiet();
    unhand.current();
    setMood(null);
    setChute(false);
    setHurt(false);
    setFx(null);
    sit();
  }

  /** A click, or Enter: a little jump of joy. */
  function poke() {
    quiet();
    sit();
    setChute(false);
    setHurt(false);
    setFx(null);
    feel('cheer', 'Hehe!', 900);
    if (!reduced) pet.current?.animate([{ translate: '0 0' }, { translate: `0 ${-jump}px` }, { translate: '0 0' }, { translate: `0 ${-jump * 0.3}px` }, { translate: '0 0' }], { duration: 650, easing: 'ease-out' });
  }

  useEffect(() => {
    for (const pose of POSES) {
      // The big Stacky never sits down at the laptop.
      if (at === 'composer' || (pose !== 'code' && pose !== 'done')) new Image().src = `${art}/${pose}.webp`;
    }
    // A hot reload stops the animation part way; it must not leave Stacky hanging there.
    if (now.current !== 'seat') rescue();
    return () => {
      quiet();
      unhand.current();
    };
  }, []);

  // The last resort: no fall and hop takes this long.
  useEffect(() => {
    if (mode === 'seat' || mode === 'held') return;
    const timer = setTimeout(rescue, 15_000);
    return () => clearTimeout(timer);
  }, [mode]);

  // Codes for a while, does something silly, goes back to work.
  useEffect(() => {
    if (reduced || eager || mode !== 'seat') return;
    let turn = 0;
    let timer = 0;
    const play = (next: Act) => {
      setAct(next);
      setFrame(0);
      timer = window.setTimeout(() => play(next === home ? fun[turn++ % fun.length]! : home), next.lasts);
    };
    play(home);
    return () => clearTimeout(timer);
  }, [reduced, eager, mode, home, fun]);

  const doing = eager ? home : act;
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setFrame((f) => f + 1), eager ? 500 : doing.every);
    return () => clearInterval(timer);
  }, [reduced, eager, doing]);

  const pose: Pose = mood?.pose ?? (eager === 'starting' ? 'tada' : reduced ? home.poses[0]! : doing.poses[frame % doing.poses.length]!);
  const say = mood?.say ?? (mode !== 'seat' ? undefined : eager === 'starting' ? 'On it!' : eager ? undefined : reduced ? undefined : doing.say);
  const asleep = mode === 'seat' && !mood && !reduced && doing.name === 'nap';
  const working = mode === 'seat' && !mood && eager !== 'starting' && doing === home && home === CODING;

  return (
    <div className="pet-seat" data-at={at} ref={seat}>
      <button
        ref={pet} type="button" className="pet" data-mode={mode} data-act={working ? (eager ? 'fast' : 'code') : doing.name} data-fx={fx ?? undefined}
        aria-label="Play with Stacky" title={at === 'coach' ? 'Pat my head twice, tickle me, or drag me around' : 'Drag me, drop me, throw me'}
        onPointerDown={grab}
        onClick={(e) => { if (e.detail === 0) poke(); }}
      >
        <span className="pet-body">
          {chute && <Chute />}
          {fx === 'rocket' && <Rocket />}
          <img src={`${art}/${pose}.webp`} alt="" draggable={false} data-pose={pose} />
          {hurt && <Hurt />}
        </span>
        {working && !reduced && <span className="pet-code" aria-hidden="true"><i>{'</>'}</i><i>{'{ }'}</i><i>01</i></span>}
        {(fx === 'love' || fx === 'party') && <Cheer kind={fx} />}
        {asleep && <Cheer kind="nap" />}
        {say && <span className="pet-say" aria-hidden="true">{say}</span>}
      </button>
    </div>
  );
}
