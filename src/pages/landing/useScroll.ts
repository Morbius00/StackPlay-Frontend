import { useEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from '../../lib/ui';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Writes how far the page has moved past something into its `--p`, from 0 to 1,
 * so CSS can move with the scroll without re-rendering. With motion reduced it
 * sits at 1, the settled state.
 */
export function useScrollProgress<T extends HTMLElement>(measure: (box: DOMRect) => number): RefObject<T | null> {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  const read = useRef(measure);
  read.current = measure;
  useEffect(() => {
    const el = ref.current!;
    if (reduced) {
      el.style.setProperty('--p', '1');
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      el.style.setProperty('--p', clamp(read.current(el.getBoundingClientRect())).toFixed(4));
    };
    const queue = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', queue);
      removeEventListener('resize', queue);
    };
  }, [reduced]);
  return ref;
}
