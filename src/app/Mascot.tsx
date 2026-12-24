/** Stacky, Stackplay's mascot and the face of the AI coach. */
import { useReducedMotion } from '../lib/ui';

const ART = { wave: '/mascot/stacky-wave.webp', hello: '/mascot/stacky-hello.webp', think: '/mascot/stacky-think.webp' };

export function Mascot({ pose, className = '' }: { pose: keyof typeof ART; className?: string }) {
  const reduced = useReducedMotion();
  // The wave loops, so with motion reduced the still picture stands in for it.
  return <img src={ART[pose === 'wave' && reduced ? 'hello' : pose]} alt="" className={`mascot ${className}`} draggable={false} />;
}
