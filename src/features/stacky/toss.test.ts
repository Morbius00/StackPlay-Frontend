import { describe, expect, it } from 'vitest';
import { BODY, hop, needsChute, step, type Body, type Room } from './toss';

const room: Room = { width: 1000, height: 800, ledge: { left: 200, right: 800, top: 600 } };

function settle(start: Body) {
  let body = start;
  let hardest = 0;
  for (let i = 0; i < 600; i++) {
    const next = step(body, 1 / 60, room);
    body = next.body;
    hardest = Math.max(hardest, next.impact);
    expect(body.x).toBeGreaterThanOrEqual(0);
    expect(body.x).toBeLessThanOrEqual(room.width - BODY.width);
    expect(body.y).toBeGreaterThanOrEqual(0);
    if (next.resting) return { body, hardest };
  }
  throw new Error('never came to rest');
}

describe('throwing Stacky', () => {
  it('lands on the chat box when dropped above it', () => {
    const { body, hardest } = settle({ x: 400, y: 50, vx: 0, vy: 0 });
    expect(body.y).toBe(600 - BODY.height);
    expect(hardest).toBeGreaterThan(1400);
  });

  it('falls to the bottom of the screen beside the box', () => {
    expect(settle({ x: 20, y: 50, vx: 0, vy: 0 }).body.y).toBe(800 - BODY.height);
  });

  it('stays on screen and stops however hard it is thrown', () => {
    settle({ x: 500, y: 300, vx: 3000, vy: -3000 });
    settle({ x: 500, y: 700, vx: -2500, vy: -500 });
  });

  it('opens the parachute for a gentle drop from high up, not for a throw or a short fall', () => {
    expect(needsChute({ x: 400, y: 40, vx: 0, vy: 0 }, room)).toBe(true);
    expect(needsChute({ x: 400, y: 40, vx: 1500, vy: 0 }, room)).toBe(false);
    expect(needsChute({ x: 400, y: 450, vx: 0, vy: 0 }, room)).toBe(false);
  });

  it('comes down softly under the parachute', () => {
    let body: Body = { x: 400, y: 40, vx: 300, vy: 0 };
    let hardest = 0;
    for (let i = 0; i < 600; i++) {
      const next = step(body, 1 / 60, room, true);
      body = next.body;
      hardest = Math.max(hardest, next.impact);
      if (next.resting) break;
    }
    expect(body.y).toBe(600 - BODY.height);
    expect(hardest).toBeLessThan(260);
  });

  it('hops from where it lies to exactly its seat', () => {
    expect(hop({ x: 10, y: 700 }, { x: 600, y: 500 }, 0)).toEqual({ x: 10, y: 700 });
    const home = hop({ x: 10, y: 700 }, { x: 600, y: 500 }, 1);
    expect(home.x).toBeCloseTo(600);
    expect(home.y).toBeCloseTo(500);
  });
});
