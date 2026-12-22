/** The same curve React Flow draws, so particles sit exactly on the lines. */
export const NODE = 96;

export type Pt = { x: number; y: number };
const offset = (distance: number) => (distance >= 0 ? 0.5 * distance : 0.25 * 25 * Math.sqrt(-distance));

export function edgeCurve(source: Pt, target: Pt): [Pt, Pt, Pt, Pt] {
  const a = { x: source.x + NODE + 3, y: source.y + NODE / 2 };
  const d = { x: target.x - 3, y: target.y + NODE / 2 };
  const o = offset(d.x - a.x);
  return [a, { x: a.x + o, y: a.y }, { x: d.x - o, y: d.y }, d];
}

export interface Path {
  length: number;
  at: (s: number) => { x: number; y: number; angle: number };
}

/** Samples a cubic curve so points can be found by distance along it. */
export function toPath([a, b, c, d]: [Pt, Pt, Pt, Pt], steps = 32): Path {
  const xs: number[] = [];
  const ys: number[] = [];
  const at: number[] = [0];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    xs.push(u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x);
    ys.push(u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y);
    if (i) at.push(at[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!));
  }
  const length = at[steps]!;
  return {
    length,
    at(s) {
      const v = Math.max(0, Math.min(length, s));
      let i = 1;
      while (i < steps && at[i]! < v) i++;
      const span = at[i]! - at[i - 1]! || 1;
      const f = (v - at[i - 1]!) / span;
      const dx = xs[i]! - xs[i - 1]!;
      const dy = ys[i]! - ys[i - 1]!;
      return { x: xs[i - 1]! + dx * f, y: ys[i - 1]! + dy * f, angle: Math.atan2(dy, dx) };
    },
  };
}
