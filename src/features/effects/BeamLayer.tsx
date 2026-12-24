/**
 * The beams on the editor canvas. It only reads the simulation and the graph.
 * It sits under the nodes.
 */
import type { ReactFlowInstance } from '@xyflow/react';
import { useEffect, useRef } from 'react';
import { useUi } from '../../lib/ui';
import { edgeCurve, toPath, type Path } from '../canvas/geometry';
import { useCanvas } from '../canvas/store';
import { useSim } from '../simulation/store';
import { depths, drawBeams, HOP, type BeamColours } from './beam';

/** Colours come from the same CSS tokens as the interface. */
function readColours(): BeamColours {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string) => css.getPropertyValue(name).trim();
  return { request: get('--beam-request'), reply: get('--beam-reply'), failed: get('--beam-failed') };
}

interface Lane { path: Path; key: string; gain: number }

export function BeamLayer({ flow }: { flow: ReactFlowInstance<any, any> | null }) {
  const element = useRef<HTMLCanvasElement>(null);
  const instance = useRef(flow);
  instance.current = flow;

  useEffect(() => {
    const canvas = element.current!;
    const c = canvas.getContext('2d')!;
    const lanes = new Map<string, Lane>();
    let colours = readColours();
    let safe = useUi.getState().safeColours;
    let ratio = 1;
    let frame = 0;
    let last = 0;
    let clock = 0;
    // The graph only changes on edits, so the hop counts are worked out then.
    let counted: unknown;
    let depth = new Map<string, number>();

    const resize = new ResizeObserver(() => {
      ratio = Math.min(2, devicePixelRatio);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
    });
    resize.observe(canvas);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = last ? now - last : 0;
      last = now;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);

      const ui = useUi.getState();
      if (ui.safeColours !== safe) {
        safe = ui.safeColours;
        requestAnimationFrame(() => (colours = readColours()));
      }
      const { status, snapshot, speed } = useSim.getState();
      const { graph, tour, hovered } = useCanvas.getState();
      // The walk-through shows one request at a time, so everything else stops.
      if (!snapshot || status === 'idle' || tour !== null) return;
      if (status === 'running') clock += (Math.min(50, elapsed) / 1000) * (0.6 + speed * 0.4);

      const viewport = instance.current?.getViewport();
      if (viewport) c.setTransform(ratio * viewport.zoom, 0, 0, ratio * viewport.zoom, ratio * viewport.x, ratio * viewport.y);
      if (counted !== graph) {
        counted = graph;
        depth = depths(graph.nodes, graph.edges);
        const live = new Set(graph.edges.map((e) => e.id));
        for (const id of lanes.keys()) if (!live.has(id)) lanes.delete(id);
      }
      const at = new Map(graph.nodes.map((n) => [n.id, n.position]));

      for (const edge of graph.edges) {
        const metrics = snapshot.edges[edge.id];
        const from = at.get(edge.source);
        const to = at.get(edge.target);
        if (!metrics || !from || !to || metrics.rate <= 0.5) continue;
        const key = `${from.x},${from.y},${to.x},${to.y}`;
        let lane = lanes.get(edge.id);
        if (lane?.key !== key) lanes.set(edge.id, (lane = { key, path: toPath(edgeCurve(from, to)), gain: lane?.gain ?? 1 }));
        // Beams on links away from the hovered component fade down, and come back when the pointer leaves.
        const goal = hovered === null || edge.source === hovered || edge.target === hovered ? 1 : 0.12;
        lane.gain += (goal - lane.gain) * Math.min(1, elapsed / 90);
        const health = snapshot.nodes[edge.target]?.health;
        // More traffic means a slightly thicker, brighter beam, up to a limit.
        const busy = Math.min(3, Math.max(1, Math.log10(1 + metrics.rate)));
        drawBeams(c, lane.path, {
          clock, depth: depth.get(edge.source) ?? 0, colours, bloom: !ui.lowEffects, bright: true,
          // Zoomed out, the lines would thin to nothing, so they give some of that back.
          strength: lane.gain * 0.92, width: (0.85 + busy * 0.13) * Math.max(0.35, Math.min(1, viewport?.zoom ?? 1)) ** -0.4,
          duration: HOP * (health === 'overloaded' ? 1.9 : health === 'strained' ? 1.4 : 1),
          failing: metrics.droppedRate / metrics.rate,
        });
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, []);

  return <canvas ref={element} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" />;
}
