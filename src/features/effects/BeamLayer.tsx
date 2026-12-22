/**
 * Traffic drawn as beams of light. Blue beams are requests going out, green beams
 * are replies coming back, and red beams with a burst of sparks are failures.
 * It only reads the simulation and the graph. It sits under the nodes.
 */
import type { ReactFlowInstance } from '@xyflow/react';
import { Application, Container, Sprite, Texture } from 'pixi.js';
import { useEffect, useRef } from 'react';
import { useUi } from '../../lib/ui';
import { edgeCurve, toPath, type Path } from '../canvas/geometry';
import { useCanvas } from '../canvas/store';
import { useSim } from '../simulation/store';
import { HEAD_X, STREAK_W, streak } from './streak';

/** How far each direction sits from the line, so the two never overlap. */
const LANE = 4;
const SPARK_LIFE = 0.5;

/** Colours come from the same CSS tokens as the interface. */
function readColours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string) => parseInt(css.getPropertyValue(name).trim().slice(1), 16);
  return { request: get('--beam-request'), reply: get('--beam-reply'), failed: get('--beam-failed') };
}

class Pool {
  private sprites: Sprite[] = [];
  private used = 0;
  constructor(private layer: Container, private shape: Texture) {}
  /** (x, y) is the head of the beam; the tail trails away behind it. */
  put(x: number, y: number, angle: number, tint: number, alpha: number, length = 1, width = 1) {
    let sprite = this.sprites[this.used];
    if (!sprite) {
      sprite = new Sprite(this.shape);
      sprite.anchor.set(HEAD_X / STREAK_W, 0.5);
      sprite.blendMode = 'add';
      this.layer.addChild(sprite);
      this.sprites.push(sprite);
    }
    this.used++;
    sprite.visible = true;
    sprite.position.set(x, y);
    sprite.rotation = angle;
    // The texture is drawn at twice the size so it stays sharp when zoomed.
    sprite.scale.set(length / 2, width / 2);
    sprite.tint = tint;
    sprite.alpha = alpha;
  }
  finish() {
    for (let i = this.used; i < this.sprites.length; i++) this.sprites[i]!.visible = false;
    this.used = 0;
  }
}

interface Lane { out: number; back: number; burst: number; path?: Path; key: string; gain?: number }
interface Spark { x: number; y: number; angle: number; speed: number; age: number }

export function BeamLayer({ flow }: { flow: ReactFlowInstance<any, any> | null }) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef(flow);
  instance.current = flow;

  useEffect(() => {
    let disposed = false;
    let ready = false;
    const app = new Application();
    const element = host.current!;

    app
      .init({ backgroundAlpha: 0, antialias: true, resolution: Math.min(2, devicePixelRatio), autoDensity: true, resizeTo: element, preference: 'webgl' })
      .then(() => {
        ready = true;
        if (disposed) return app.destroy(true, { children: true });
        element.appendChild(app.canvas);

        const world = new Container();
        app.stage.addChild(world);
        const pool = new Pool(world, Texture.from(streak('#fff')));
        let sparks: Spark[] = [];
        const lanes = new Map<string, Lane>();
        let colours = readColours();
        let safe = useUi.getState().safeColours;

        app.ticker.add((ticker) => {
          const viewport = instance.current?.getViewport();
          if (viewport) {
            world.position.set(viewport.x, viewport.y);
            world.scale.set(viewport.zoom);
          }
          const ui = useUi.getState();
          if (ui.safeColours !== safe) {
            safe = ui.safeColours;
            requestAnimationFrame(() => (colours = readColours()));
          }

          const { status, snapshot, speed } = useSim.getState();
          const { graph, tour, hovered } = useCanvas.getState();
          const dt = status === 'running' ? Math.min(0.05, ticker.deltaMS / 1000) : 0;
          const at = new Map(graph.nodes.map((n) => [n.id, n.position]));

          // The walk-through shows one request at a time, so everything else stops.
          if (snapshot && status !== 'idle' && tour === null) {
            for (const edge of graph.edges) {
              const metrics = snapshot.edges[edge.id];
              const from = at.get(edge.source);
              const to = at.get(edge.target);
              if (!metrics || !from || !to || metrics.rate <= 0.5) continue;
              let lane = lanes.get(edge.id);
              if (!lane) lanes.set(edge.id, (lane = { out: Math.random() * 90, back: Math.random() * 90, burst: 0, key: '' }));
              const key = `${from.x},${from.y},${to.x},${to.y}`;
              if (lane.key !== key) {
                lane.key = key;
                lane.path = toPath(edgeCurve(from, to));
              }
              const path = lane.path!;
              const health = snapshot.nodes[edge.target]?.health;
              // Quick when all is well, visibly slower when the far end struggles.
              const px = (health === 'overloaded' ? 80 : health === 'strained' ? 110 : 170) * (0.6 + speed * 0.4);
              // More traffic means more beams, slightly brighter and thicker, up to a limit.
              const busy = Math.min(3, Math.max(1, Math.log10(1 + metrics.rate)));
              const count = Math.max(1, Math.min(8, Math.round((busy * path.length) / (ui.lowEffects ? 280 : 140))));
              const gap = path.length / count;
              const width = 0.85 + busy * 0.1;
              const length = 0.7 + px / 500;
              lane.out = (lane.out + px * dt) % path.length;
              lane.back = (lane.back + px * dt) % path.length;
              const failing = Math.min(1, metrics.droppedRate / metrics.rate);
              // The odd failed call is normal; red on screen should mean real trouble.
              const failures = failing > 0.03 ? Math.max(1, Math.round(count * failing)) : 0;

              // Beams on links away from the hovered component fade down, and come back when the pointer leaves.
              const goal = hovered === null || edge.source === hovered || edge.target === hovered ? 1 : 0.12;
              lane.gain = (lane.gain ?? 1) + (goal - (lane.gain ?? 1)) * Math.min(1, ticker.deltaMS / 90);
              const gain = lane.gain;
              const place = (s: number, back: boolean, tint: number) => {
                const p = path.at(s);
                const side = back ? -LANE : LANE;
                const fade = Math.min(1, s / 14, (path.length - s) / 14);
                pool.put(p.x - Math.sin(p.angle) * side, p.y + Math.cos(p.angle) * side,
                  back ? p.angle + Math.PI : p.angle, tint, Math.max(0, fade) * gain, length, width);
              };
              for (let i = 0; i < count; i++) {
                place((lane.out + i * gap) % path.length, false, colours.request);
                place(path.length - ((lane.back + i * gap) % path.length), true, i < failures ? colours.failed : colours.reply);
              }

              if (!failures) continue;
              lane.burst -= dt;
              if (lane.burst > 0) continue;
              lane.burst = 0.9 - 0.4 * failing;
              const hit = path.at(path.length - 10);
              for (let i = 0; i < (ui.lowEffects ? 4 : 8); i++) {
                sparks.push({ x: hit.x, y: hit.y, angle: Math.random() * Math.PI * 2, speed: 30 + Math.random() * 45, age: 0 });
              }
            }
            for (const spark of sparks) {
              spark.age += dt;
              const travelled = spark.speed * spark.age;
              pool.put(spark.x + Math.cos(spark.angle) * travelled, spark.y + Math.sin(spark.angle) * travelled,
                spark.angle, colours.failed, Math.max(0, 1 - spark.age / SPARK_LIFE), 0.35, 0.8);
            }
            sparks = sparks.filter((spark) => spark.age < SPARK_LIFE);
          } else sparks = [];

          pool.finish();
          if (lanes.size > graph.edges.length) {
            const live = new Set(graph.edges.map((e) => e.id));
            for (const id of lanes.keys()) if (!live.has(id)) lanes.delete(id);
          }
        });
      })
      .catch((error) => console.warn('Effects are off: WebGL is not available.', error));

    return () => {
      disposed = true;
      if (ready) app.destroy(true, { children: true });
    };
  }, []);

  return <div ref={host} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" />;
}
