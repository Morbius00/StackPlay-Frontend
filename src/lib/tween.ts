import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './ui';

/** Counts to a new value over 200 ms, so live numbers move instead of jumping. */
export function useTween(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const start = from.current;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - began) / 200));
      from.current = start + (value - start) * (1 - (1 - t) ** 2);
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return reduced ? value : shown;
}
