/** Stacky, Stackplay's mascot and the face of the AI coach. */
import { useReducedMotion } from '../lib/ui';

const ART = { wave: '/mascot/stacky-wave.webp', hello: '/mascot/stacky-hello.webp', think: '/mascot/stacky-think.webp',
  // Stacky as the builder: working out a plan, putting it together, finished.
  plan: '/mascot/stacky-plan.webp', build: '/mascot/stacky-build.webp', done: '/mascot/stacky-done.webp',
};

export function Mascot({ pose, className = '' }: { pose: keyof typeof ART; className?: string }) {
  const reduced = useReducedMotion();
  // The wave loops, so with motion reduced the still picture stands in for it.
  const moving = pose === 'plan' || pose === 'build' || pose === 'done';
  const src = !reduced ? ART[pose] : pose === 'wave' ? ART.hello : moving ? ART[pose].replace('.webp', '-still.webp') : ART[pose];
  return <img src={src} alt="" className={`mascot ${className}`} draggable={false} />;
}
