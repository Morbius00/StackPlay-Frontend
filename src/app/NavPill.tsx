/**
 * The pill of main links. One highlight glides to whichever link the pointer is
 * on, then settles back on the current page.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

interface Box { x: number; w: number }
/** Each page draws its own bar, so remember where the highlight was to glide from there. */
let last: Box | null = null;

export function NavPill({ children }: { children: React.ReactNode }) {
  const pill = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(last);
  const { pathname } = useLocation();

  const settle = (target?: Element | null) => {
    const link = (target ?? pill.current?.querySelector('.nav-link-on')) as HTMLElement | null;
    // A hidden link has no width, and there is nothing to mark.
    last = link?.offsetWidth ? { x: link.offsetLeft, w: link.offsetWidth } : null;
    setBox(last);
  };

  useLayoutEffect(() => {
    // One frame at the old position first, or there is nothing to glide from.
    const frame = requestAnimationFrame(() => settle());
    document.fonts.ready.then(() => settle());
    const resize = new ResizeObserver(() => settle());
    resize.observe(pill.current!);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [pathname]);

  return (
    <span ref={pill} className="nav-pill" onPointerOver={(e) => { const link = (e.target as Element).closest('.nav-link'); if (link) settle(link); }} onPointerLeave={() => settle()}>
      {box && <i className="nav-glide" style={{ width: box.w, transform: `translateX(${box.x}px)` }} aria-hidden="true" />}
      {children}
    </span>
  );
}
