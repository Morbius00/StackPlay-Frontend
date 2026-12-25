/** How Stacky falls, bounces and hops home after being picked up and thrown. All in screen pixels. */

export type Body = { x: number; y: number; vx: number; vy: number };

export type Room = {
  width: number;
  height: number;
  /** The top of the chat box, which Stacky lands on when above it. */
  ledge: { left: number; right: number; top: number } | null;
};

export const BODY = { width: 44, height: 58 };

const GRAVITY = 2600;
const FASTEST = 3200;
/** How fast Stacky comes down under the parachute. */
const DRIFT = 170;

/** Whether being let go like this opens the parachute: set down gently, high above where it would land. */
export function needsChute(body: Body, room: Room, size = BODY) {
  const middle = body.x + size.width / 2;
  const { ledge } = room;
  const over = ledge && middle > ledge.left && middle < ledge.right && body.y + size.height <= ledge.top;
  const drop = (over ? ledge.top : room.height) - (body.y + size.height);
  return drop > 220 && Math.hypot(body.vx, body.vy) < 600;
}

/** Moves a thrown body on by dt seconds. `impact` is how hard it hit something, `resting` that it has stopped. */
export function step(body: Body, dt: number, room: Room, chute = false, size = BODY): { body: Body; impact: number; resting: boolean } {
  let { x, y, vx, vy } = body;
  let impact = 0;
  vy = Math.min(FASTEST, vy + GRAVITY * dt);
  if (chute) {
    // The canopy holds the fall to a drift and soaks up sideways speed.
    vy = Math.min(vy, DRIFT);
    vx *= Math.max(0, 1 - 2.5 * dt);
  }
  const feet = y + size.height;
  x += vx * dt;
  y += vy * dt;

  const right = room.width - size.width;
  if (x < 0 || x > right) {
    impact = Math.abs(vx);
    x = x < 0 ? 0 : right;
    vx = -vx * 0.6;
  }
  if (y < 0) {
    impact = Math.max(impact, -vy);
    y = 0;
    vy = -vy * 0.4;
  }

  const middle = x + size.width / 2;
  const { ledge } = room;
  // The ledge only catches from above, so a throw from underneath passes it.
  const onLedge = !!ledge && middle > ledge.left && middle < ledge.right && feet <= ledge.top + 1 && vy > 0 && y + size.height >= ledge.top;
  const floor = (onLedge ? ledge!.top : room.height) - size.height;
  let resting = false;
  if (y >= floor && vy > 0) {
    impact = Math.max(impact, vy);
    y = floor;
    vy = vy > 260 ? -vy * 0.42 : 0;
    vx *= 0.72;
    resting = vy === 0 && Math.abs(vx) < 40;
  }
  return { body: { x, y, vx, vy }, impact, resting };
}

/** A point along the hop back to the seat, with t from 0 to 1. */
export function hop(from: { x: number; y: number }, to: { x: number; y: number }, t: number) {
  const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const lift = 90 + Math.abs(to.y - from.y) * 0.15;
  return { x: from.x + (to.x - from.x) * ease, y: Math.max(0, from.y + (to.y - from.y) * ease - Math.sin(Math.PI * t) * lift) };
}
