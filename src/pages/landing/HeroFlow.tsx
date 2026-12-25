/**
 * The hero's picture, with no words in it: requests stream in from one edge,
 * pass through the Stackplay mark and fan out to the other. The mark is lit from
 * behind; the light follows the pointer and changes colour with what it is over.
 * Pressing the mark sends a spike, and one strand snaps while the rest carry its
 * share until it heals.
 */
import { useEffect, useRef } from 'react';
import { LogoMark } from '../../app/ui';
import { useReducedMotion } from '../../lib/ui';
import { createEclipse, type Light } from './eclipse';

interface Pulse { out: boolean; strand: number; t: number; speed: number; passed?: boolean }

/** Length of the light behind a pulse, as a share of its strand. */
const TAIL = 0.24;
/** What the light does while the pointer is on each thing. */
type Mood = 'idle' | 'mark' | 'play' | 'explore' | 'break';
const MOODS: Record<Mood, { tint: [number, number, number]; full: number; prism: number; slide: number; boost: number; angle?: number }> = {
  idle: { tint: [0.45, 0.6, 1], full: 0, prism: 0, slide: 0, boost: 1 },
  mark: { tint: [0.45, 0.6, 1], full: 0.85, prism: 1, slide: 0.7, boost: 1.15 },
  play: { tint: [0.1, 0.75, 1], full: 0.15, prism: 0, slide: 0, boost: 1.2, angle: -Math.PI * 0.8 },
  explore: { tint: [0.72, 0.35, 1], full: 0.15, prism: 0, slide: 0, boost: 1.2, angle: -Math.PI * 0.2 },
  break: { tint: [1, 0.2, 0.3], full: 0.4, prism: 0, slide: 1.6, boost: 1.25, angle: -Math.PI / 2 },
};

export function HeroFlow() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hub = useRef<HTMLButtonElement>(null);
  const glowCanvas = useRef<HTMLCanvasElement>(null);
  const spike = useRef(() => {});
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = canvas.current!;
    // Held here: React empties the refs on leaving the page, while the size watcher can still fire once.
    const host = box.current!;
    const lit = glowCanvas.current!;
    const mark = hub.current!;
    const c = element.getContext('2d')!;
    const pulses: Pulse[] = [];
    let width = 0;
    let height = 0;
    let strands = 11;
    let frame = 0;
    let last = 0;
    let owed = 0;
    let surge = 0;
    let glow = 0;
    let visible = true;
    /** The strand that has snapped, and how long until it is whole again. */
    let broken = { strand: -1, left: 0, after: 0 };
    const pointer = { x: 0, y: 0, to: 0, strength: 0, moved: -1e9 };
    /** One unit of the mark, in page pixels. Strands start and end behind it. */
    let unit = 6;
    let time = 0;
    let mood: Mood = 'idle';
    const backlight = createEclipse(lit);
    host.toggleAttribute('data-flat', !backlight);
    const light: Light = { angle: -Math.PI / 2, slide: 0, full: 0, prism: 0, boost: 1, tint: [...MOODS.idle.tint], time: 0 };

    /** Where strand i is at t, counting from its outer end (in) or from the mark (out). */
    const point = (out: boolean, i: number, t: number) => {
      const cx = width / 2;
      const cy = height / 2;
      const spread = i / (strands - 1) - 0.5;
      let far = cy + spread * height * 0.94;
      // Strands near the pointer lean towards it.
      const onThisSide = out ? pointer.x > cx : pointer.x < cx;
      const near = onThisSide ? Math.exp(-((far - pointer.y) ** 2) / 4200) * pointer.strength : 0;
      far += (pointer.y - far) * near * 0.55;
      const end = cy + spread * unit * 9;
      const edge = out ? width : 0;
      const at = out ? cx - unit * 2 : cx - unit * 5;
      const u = out ? 1 - t : t;
      const v = 1 - u;
      // One S-shaped curve from the edge of the page to the side of the mark.
      const x1 = edge + (at - edge) * 0.45;
      const x2 = edge + (at - edge) * 0.55;
      return {
        x: v * v * v * edge + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * at,
        y: v * v * v * far + 3 * v * v * u * far + 3 * v * u * u * end + u * u * u * end,
        near,
      };
    };

    const line = (out: boolean, i: number, from: number, to: number, steps: number) => {
      c.beginPath();
      for (let k = 0; k <= steps; k++) {
        const p = point(out, i, from + ((to - from) * k) / steps);
        k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
      }
      c.stroke();
    };

    const draw = () => {
      c.clearRect(0, 0, width, height);
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'butt';
      // The streams take the colour of the light behind the mark.
      const [r, g, b] = light.tint.map((v) => Math.round(v * 255));
      const tone = (alpha: number) => `rgba(${r},${g},${b},${alpha})`;
      const faint = c.createLinearGradient(0, 0, width, 0);
      faint.addColorStop(0, tone(0));
      faint.addColorStop(0.2, tone(0.14));
      faint.addColorStop(0.5, tone(0.4));
      faint.addColorStop(0.8, tone(0.14));
      faint.addColorStop(1, tone(0));
      for (const out of [false, true]) {
        for (let i = 0; i < strands; i++) {
          c.lineWidth = 1;
          if (out && i === broken.strand) {
            // Snapped: the two ends draw apart and glow red.
            const open = 0.09 * Math.min(1, broken.left);
            c.strokeStyle = `rgba(255,95,110,${0.3 + 0.35 * Math.random()})`;
            line(out, i, 0, 0.45 - open, 24);
            line(out, i, 0.45 + open, 1, 24);
          } else {
            c.strokeStyle = faint;
            line(out, i, 0, 1, 40);
            const { near } = point(out, i, 0.15);
            if (near > 0.05) {
              c.strokeStyle = tone(near * 0.35);
              line(out, i, 0, 1, 40);
            }
          }
        }
      }
      c.lineCap = 'round';
      // Painted over one another, not added: two trails crossing would add up to white.
      c.globalCompositeOperation = 'source-over';
      for (const p of pulses) {
        const head = Math.min(1, p.t);
        const tail = Math.max(0, p.t - TAIL);
        if (head <= tail) continue;
        const hit = p.out && p.strand === broken.strand;
        // One stroke with a gradient along it, so there are no joints to bead up.
        // Strands only ever run one way across, so a level gradient follows them.
        const paint = c.createLinearGradient(point(p.out, p.strand, p.t - TAIL).x, 0, point(p.out, p.strand, p.t).x, 0);
        const body = hit ? (alpha: number) => `rgba(255,95,110,${alpha})` : tone;
        // One colour right up to the head: a white tip is too distracting here.
        paint.addColorStop(0, body(0));
        paint.addColorStop(0.65, body(0.6));
        paint.addColorStop(0.92, body(1));
        paint.addColorStop(1, body(0));
        c.strokeStyle = paint;
        // The light fades in from the edge of the page and out again towards it.
        const fade = Math.min(1, (p.out ? 1 - head : head) * 5);
        for (const [thick, alpha] of [[6, 0.14], [1.6, 1]] as const) {
          c.lineWidth = thick;
          c.globalAlpha = alpha * fade;
          line(p.out, p.strand, tail, head, 16);
        }
      }
      c.globalAlpha = 1;
    };

    /** Ease the light towards what the pointer is asking for, then draw it. */
    const shine = (dt: number) => {
      const want = MOODS[mood];
      const ease = Math.min(1, dt * 5);
      // Over something, the light goes where that says. Otherwise it follows a
      // moving pointer, and left alone it drifts round the top and sides.
      const aim = want.angle ?? (performance.now() - pointer.moved < 2500
        ? Math.atan2(pointer.y - height / 2, pointer.x - width / 2)
        : -Math.PI / 2 + Math.sin(time * 0.42) * 1.5 + Math.sin(time * 0.97) * 0.35);
      light.angle += Math.atan2(Math.sin(aim - light.angle), Math.cos(aim - light.angle)) * Math.min(1, dt * 4);
      light.full += (want.full - light.full) * ease;
      light.prism += (want.prism - light.prism) * ease;
      const spiking = Math.min(1, surge);
      light.slide += (want.slide + spiking * 0.9 - light.slide) * ease;
      const flicker = mood === 'break' ? 0.82 + Math.random() * 0.3 : 1;
      light.boost = (want.boost + spiking * 0.3 + glow * 0.12) * flicker;
      light.tint = light.tint.map((v, i) => v + (want.tint[i]! - v) * ease) as Light['tint'];
      light.time = time;
      backlight?.draw(unit * glowRatio, light);
    };

    let glowRatio = 1;

    const send = (out: boolean) => {
      let strand = Math.floor(Math.random() * strands);
      // A snapped strand takes no new traffic.
      if (out && strand === broken.strand) strand = (strand + 1) % strands;
      pulses.push({ out, strand, t: 0, speed: 0.42 + Math.random() * 0.25 });
    };

    const step = (dt: number) => {
      surge = Math.max(0, surge - dt);
      owed += dt * (surge > 0 ? 30 : width < 700 ? 4 : 7);
      for (; owed >= 1; owed--) send(false);
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]!;
        p.t += p.speed * dt * (surge > 0 ? 1.5 : 1);
        // Whatever arrives at the mark leaves it on the other side.
        if (!p.out && p.t >= 1 && !p.passed) {
          p.passed = true;
          send(true);
          glow = Math.min(1, glow + 0.22);
        }
        const dead = p.out && p.strand === broken.strand && p.t > 0.42;
        if (dead || p.t >= 1 + TAIL) pulses.splice(i, 1);
      }
      if (broken.after > 0 && (broken.after -= dt) <= 0) broken = { strand: Math.floor(strands * (0.2 + Math.random() * 0.6)), left: 3.2, after: 0 };
      else if (broken.strand >= 0 && (broken.left -= dt) <= 0) broken = { strand: -1, left: 0, after: 0 };
      glow = Math.max(0, glow - dt * 1.6);
      pointer.strength += (pointer.to - pointer.strength) * Math.min(1, dt * 6);
      time += dt;
    };

    spike.current = () => {
      surge = 1.6;
      if (broken.strand < 0) broken.after = 0.7;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (!visible || document.hidden) return;
      step(dt);
      draw();
      shine(dt);
    };

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(2, devicePixelRatio);
      width = host.clientWidth;
      height = host.clientHeight;
      strands = width < 700 ? 7 : 11;
      pulses.length = 0;
      element.width = width * ratio;
      element.height = height * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      const tall = Math.max(88, Math.min(188, height * 0.52, width * 0.3));
      unit = tall / 18.8;
      // The light's canvas reaches past the strands, so the glow has room to fade.
      const across = Math.min(width, tall * 7);
      const down = height + 150;
      glowRatio = Math.min(1.5, devicePixelRatio);
      Object.assign(lit.style, { width: `${across}px`, height: `${down}px`, left: `${(width - across) / 2}px`, top: '-75px' });
      lit.width = across * glowRatio;
      lit.height = down * glowRatio;
      Object.assign(mark.style, { width: `${tall}px`, height: `${tall}px` });
      // Start mid-flow, so the first thing seen is already moving.
      for (let i = 0; i < 150; i++) step(0.02);
      draw();
      shine(1);
    });
    resize.observe(host);
    const seen = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    seen.observe(host);

    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.to = pointer.y > -20 && pointer.y < r.height + 20 ? 1 : 0;
      pointer.moved = performance.now();
    };
    // The mark, the two buttons and the word "break" each give the light a mood.
    const hover: (() => void)[] = [];
    for (const target of [mark, ...(host.closest('.hero')?.querySelectorAll<HTMLElement>('[data-light]') ?? [])]) {
      const set = (next: Mood) => () => {
        mood = next;
        if (next === 'break' && surge <= 0) spike.current();
        // With motion reduced there is no loop, so show the change at once.
        if (reduced) shine(1);
      };
      const own = (target.dataset.light ?? 'mark') as Mood;
      for (const [type, listener] of [['pointerenter', set(own)], ['focus', set(own)], ['pointerleave', set('idle')], ['blur', set('idle')]] as const) {
        target.addEventListener(type, listener);
        hover.push(() => target.removeEventListener(type, listener));
      }
    }
    const leave = () => (pointer.to = 0);
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    if (!reduced) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      removeEventListener('pointermove', move);
      hover.forEach((off) => off());
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [reduced]);

  return (
    <div ref={box} className="hero-flow">
      <canvas ref={canvas} aria-hidden="true" />
      <canvas ref={glowCanvas} className="hero-light" aria-hidden="true" />
      <button ref={hub} type="button" className="hero-hub" aria-label="Send a traffic spike" onClick={() => spike.current()}>
        <LogoMark size={96} />
      </button>
    </div>
  );
}
