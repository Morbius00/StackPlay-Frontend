import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../lib/ui';

/** Eases a section in the first time it is scrolled to. Content is never hidden if that cannot be watched. */
export function Reveal({ children, className = '', id }: { children: React.ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [state, setState] = useState<'plain' | 'waiting' | 'in'>('plain');
  useEffect(() => {
    const el = ref.current!;
    if (reduced || typeof IntersectionObserver === 'undefined' || el.getBoundingClientRect().top < innerHeight) return;
    setState('waiting');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      setState('in');
      observer.disconnect();
    }, { rootMargin: '0px 0px -10% 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduced]);
  return <section ref={ref} id={id} className={`reveal mx-auto max-w-[1280px] scroll-mt-16 px-5 ${className}`} data-reveal={state}>{children}</section>;
}
