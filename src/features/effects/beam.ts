/**
 * Traffic drawn as light moving through the wires. Each link carries one long
 * sweep at a time: the request out, then its reply back. Each hop from the users
 * starts a little later, so light rolls through the whole architecture.
 */
import type { Path } from '../canvas/geometry';

/** Seconds for one sweep to cross a link and clear it, when all is well. */
export const HOP = 1.25;

export interface BeamColours { request: string; reply: string; failed: string }

/** How many hops each component is from where the traffic starts. */
export function depths(nodes: { id: string }[], edges: { source: string; target: string }[]) {
  const entered = new Set(edges.map((e) => e.target));
  const depth = new Map(nodes.filter((n) => !entered.has(n.id)).map((n) => [n.id, 0]));
  const queue = [...depth.keys()];
  for (const id of queue) {
    for (const edge of edges) {
      if (edge.source !== id || depth.has(edge.target)) continue;
      depth.set(edge.target, depth.get(id)! + 1);
      queue.push(edge.target);
    }
  }
  return depth;
}

/** A point along the path, carrying on straight past either end. */
function point(path: Path, s: number) {
  const p = path.at(s);
  const past = s < 0 ? s : Math.max(0, s - path.length);
  return { x: p.x + Math.cos(p.angle) * past, y: p.y + Math.sin(p.angle) * past };
}

function trace(c: CanvasRenderingContext2D, path: Path, from: number, to: number) {
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const p = point(path, from + ((to - from) * i) / 24);
    i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
  }
}

/** One sweep of light: `head` is how far it has travelled from where it set off. */
function sweep(c: CanvasRenderingContext2D, path: Path, head: number, tail: number, back: boolean, colour: string, strength: number, width: number, bloom: boolean, bright: boolean) {
  const along = (s: number) => (back ? path.length - s : s);
  // In the editor the ends tuck under the components, so no flat edge shows beside them.
  const over = bright ? 9 : 0;
  const near = Math.max(-over, head - tail);
  const far = Math.min(path.length + over, head);
  if (far - near < 1) return;
  const a = point(path, along(head - tail));
  const b = point(path, along(head));
  // Transparent at both ends, so the light has no edge anywhere: no dot, no dash.
  const light = (tip: string) => {
    const g = c.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, `${colour}00`);
    g.addColorStop(bright ? 0.48 : 0.55, `${colour}${bright ? '73' : '59'}`);
    g.addColorStop(bright ? 0.8 : 0.88, colour);
    g.addColorStop(0.95, tip);
    g.addColorStop(1, `${colour}00`);
    return g;
  };
  trace(c, path, along(near), along(far));
  const glow = light(colour);
  const layers: [number, number, CanvasGradient][] = bright
    ? [[4.5, 0.32, glow], [2, 1, light('#ffffff')]]
    : [[4.5, 0.32, glow], [1.7, 1, light('#ffffff')]];
  // Kept faint and narrow in the editor, so its edges do not show as a block.
  if (bloom) layers.unshift(bright ? [9, 0.09, glow] : [12, 0.1, glow]);
  for (const [w, alpha, paint] of layers) {
    c.lineWidth = w * width;
    c.globalAlpha = alpha * strength;
    c.strokeStyle = paint;
    c.stroke();
  }
}

export interface Link {
  clock: number;
  /** Hops from the start of the traffic to the near end of this link. */
  depth: number;
  /** Seconds for a sweep to cross and clear the link; longer when the far end struggles. */
  duration: number;
  /** Share of requests failing, 0 to 1. */
  failing: number;
  colours: BeamColours;
  strength: number;
  width?: number;
  bloom?: boolean;
  /** For the editor, where links are long and often zoomed out. */
  bright?: boolean;
}

export function drawBeams(c: CanvasRenderingContext2D, path: Path, { clock, depth, duration, failing, colours, strength, width = 1, bloom = true, bright = false }: Link) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  const tail = Math.min(230, Math.max(70, path.length * 0.65));
  // The odd failed call is normal; red on screen should mean real trouble.
  const trouble = failing > 0.03 ? Math.min(1, Math.max(0.34, failing)) : 0;
  // Request, then reply, then again: a link never carries both at once.
  // Each hop runs a part of a beat behind the last, so the links never all empty together.
  const since = clock - depth * HOP * 0.6;
  const turn = Math.floor(since / duration);
  const back = ((turn % 2) + 2) % 2 === 1;
  const head = (since / duration - turn) * (path.length + tail);
  const cycle = Math.abs(Math.floor(turn / 2));
  const failed = back && Math.floor((cycle + 1) * trouble) > Math.floor(cycle * trouble);
  const colour = failed ? colours.failed : back ? colours.reply : colours.request;
  // The whole wire warms while light is inside it.
  trace(c, path, 0, path.length);
  c.strokeStyle = colour;
  c.lineWidth = 1;
  c.globalAlpha = Math.sin(Math.PI * (head / (path.length + tail))) * (failed ? 0.55 : bright ? 0.28 : 0.2) * strength;
  c.stroke();
  sweep(c, path, head, tail, back, colour, strength * (back && !failed ? (bright ? 0.9 : 0.8) : 1), width, bloom, bright);
  c.restore();
}
