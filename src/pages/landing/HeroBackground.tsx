/** The React Bits "Gradient ASCII" background with its Atmosphere preset. */
import GradientASCII from '../../features/effects/GradientASCII';
import { useReducedMotion, useUi } from '../../lib/ui';

/** Deep indigo, ice white, soft periwinkle and a clear blue. */
const HERO_COLORS = ['#2038b8', '#f2f5ff', '#9cb4ff', '#4f7dff'];

export function HeroBackground() {
  const reduced = useReducedMotion();
  const lowEffects = useUi((s) => s.lowEffects);
  return (
    <div className="hero-ascii" aria-hidden="true">
      <GradientASCII colors={HERO_COLORS} glyphOpacity={0.7} speed={reduced || lowEffects ? 0 : 1} flicker={reduced || lowEffects ? 0 : 0.2} intro={!reduced} mouseInteraction={!reduced} clickEffect={reduced ? 'none' : 'wave'} />
    </div>
  );
}
