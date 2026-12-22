import type { ScenarioConfig } from '../../shared/scenario';

export type Traffic = ScenarioConfig['traffic'];

/** Concurrent users at second t. */
export function usersAt(traffic: Traffic, t: number): number {
  const { kind, peakUsers: peak, durationSeconds: duration } = traffic;
  switch (kind) {
    case 'steady':
      return peak;
    case 'ramp':
      return peak * Math.min(1, t / (duration * 0.8));
    case 'spike': {
      const from = Math.min(5, duration * 0.1);
      const to = Math.min(30, duration * 0.5);
      return t <= from ? peak * 0.1 : peak * Math.min(1, 0.1 + (0.9 * (t - from)) / Math.max(0.1, to - from));
    }
    case 'wave':
      return peak * (0.6 - 0.4 * Math.cos((2 * Math.PI * t) / 60));
    case 'custom': {
      const points = [...(traffic.points ?? [])].sort((a, b) => a.t - b.t);
      if (!points.length) return peak;
      if (t <= points[0]!.t) return points[0]!.users;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!;
        const b = points[i]!;
        if (t <= b.t) return a.users + ((b.users - a.users) * (t - a.t)) / Math.max(0.1, b.t - a.t);
      }
      return points[points.length - 1]!.users;
    }
  }
}

/** Small seeded generator, so the same run always gives the same result. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const latencyMultiplier = (utilisation: number, k = 0.25) => {
  const rho = Math.min(utilisation, 0.98);
  return 1 + (k * rho * rho) / (1 - rho);
};
