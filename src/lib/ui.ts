/** Display preferences, remembered on this device. */
import { create } from 'zustand';

interface Prefs {
  lowEffects: boolean;
  motion: 'system' | 'reduced';
  safeColours: boolean;
  /** The plain-language bar under the canvas was closed. */
  hideGuide: boolean;
  /** Ready-made designs show their supporting parts too. */
  detail: boolean;
}

const read = (): Prefs => {
  try {
    return { lowEffects: false, motion: 'system', safeColours: false, hideGuide: false, detail: true, ...JSON.parse(localStorage.getItem('stackplay:prefs') ?? '{}') };
  } catch {
    return { lowEffects: false, motion: 'system', safeColours: false, hideGuide: false, detail: true };
  }
};

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const useUi = create<Prefs & { systemReduced: boolean; set: (p: Partial<Prefs>) => void }>((set, get) => ({
  ...read(),
  systemReduced: media?.matches ?? false,
  set: (patch) => {
    set(patch);
    const { lowEffects, motion, safeColours, hideGuide, detail } = get();
    try {
      localStorage.setItem('stackplay:prefs', JSON.stringify({ lowEffects, motion, safeColours, hideGuide, detail }));
    } catch {
      /* private window: preference lasts for this visit only */
    }
  },
}));

export const useReducedMotion = () => useUi((s) => s.motion === 'reduced' || s.systemReduced);
media?.addEventListener('change', (e) => useUi.setState({ systemReduced: e.matches }));
