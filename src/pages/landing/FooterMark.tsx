/**
 * The big logo at the foot of the page, lit the same way as the one in the hero: a dark mark with light behind it.
 * Left alone the light is soft and circles slowly. Pointing at the mark turns it into a rainbow rim all round, and
 * pressing it pulls the two layers apart for a moment.
 */
import { useEffect, useRef } from 'react';
import { LogoMark } from '../../app/ui';
import { useReducedMotion } from '../../lib/ui';
import { createEclipse, type Light } from './eclipse';

/** The height of the mark on screen, in pixels. It is 18.8 units tall. */
const TALL = 84;

export function FooterMark() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hovered = useRef(false);
  const pressed = useRef(0);
  const redraw = useRef(() => {});
  const reduced = useReducedMotion();

  useEffect(() => {
    const host = box.current!;
    const lit = canvas.current!;
    const backlight = createEclipse(lit);
    // Without WebGL the plain mark is shown instead.
    host.toggleAttribute('data-flat', !backlight);
    if (!backlight) return;
    const light: Light = { angle: -Math.PI / 2, slide: 0, full: 0.2, prism: 0, boost: 1, tint: [0.45, 0.6, 1], time: 0 };
    let ratio = 1;
    let frame = 0;
    let last = 0;
    let visible = false;

    const shine = (dt: number) => {
      pressed.current = Math.max(0, pressed.current - dt);
      const on = hovered.current || pressed.current > 0;
      const ease = Math.min(1, dt * 5);
      light.time += dt;
      light.angle = -Math.PI / 2 + Math.sin(light.time * 0.42) * 1.5 + Math.sin(light.time * 0.97) * 0.35;
      light.prism += ((on ? 1 : 0) - light.prism) * ease;
      light.full += ((on ? 0.85 : 0.2) - light.full) * ease;
      // The layers slide apart just after a press, then close again.
      const apart = Math.max(0, pressed.current - 1.6);
      light.slide += ((on ? 0.7 : 0) + apart * 2.4 - light.slide) * ease;
      light.boost = (on ? 1.15 : 0.9) + apart * 0.4;
      backlight.draw((TALL / 18.8) * ratio, light);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (visible && !document.hidden) shine(dt);
    };

    const resize = new ResizeObserver(() => {
      ratio = Math.min(1.5, devicePixelRatio);
      lit.width = lit.clientWidth * ratio;
      lit.height = lit.clientHeight * ratio;
      shine(1);
    });
    resize.observe(lit);
    const seen = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    seen.observe(host);
    // With motion reduced there is no loop, so each change is drawn at once.
    redraw.current = () => reduced && shine(1);
    if (!reduced) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
    };
  }, [reduced]);

  const point = (on: boolean) => () => {
    hovered.current = on;
    redraw.current();
  };

  return (
    <div ref={box} className="foot-mark">
      <canvas ref={canvas} aria-hidden="true" />
      <button
        type="button" className="foot-mark-hit" aria-label="Light up the Stackplay logo"
        onPointerEnter={point(true)} onPointerLeave={point(false)} onFocus={point(true)} onBlur={point(false)}
        onClick={() => { pressed.current = 2.2; redraw.current(); }}
      >
        <LogoMark size={(TALL / 18.8) * 24} />
      </button>
      <span className="foot-mark-name">Stackplay</span>
    </div>
  );
}
