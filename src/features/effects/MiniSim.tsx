/**
 * A small live simulation for the landing page: the real engine, drawn lightly.
 * It keeps its own state, so several can run without touching the editor.
 */
import { useEffect, useRef, useState } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import { useReducedMotion } from '../../lib/ui';
import type { Graph, NodeKind } from '../../shared/graph';
import type { ScenarioConfig } from '../../shared/scenario';
import { edgeCurve, toPath } from '../canvas/geometry';
import { newNode } from '../canvas/catalog';
import { Simulation } from '../simulation/engine';
import type { Snapshot } from '../simulation/types';
import { HEAD_X, STREAK_H, STREAK_W, streak } from './streak';

export type Spec = [id: string, kind: NodeKind, label: string, x: number, y: number, instances?: number, capacity?: number];

export function miniGraph(nodes: Spec[], edges: [string, string][]): Graph {
  return {
    schemaVersion: 1,
    nodes: nodes.map(([id, kind, label, x, y, instances, capacity]) => {
      const n = newNode(kind, x, y, []);
      const count = instances ?? n.config.instances;
      return {
        ...n, id, label,
        config: {
          ...n.config, instances: count, minInstances: Math.min(n.config.minInstances, count),
          maxInstances: Math.max(n.config.maxInstances, count), capacityPerInstance: capacity ?? n.config.capacityPerInstance,
          // A short loop needs scaling that happens while you watch.
          autoscaling: { ...n.config.autoscaling, sustainSeconds: 2, startupSeconds: 4, cooldownSeconds: 6 },
        },
      };
    }),
    edges: edges.map(([source, target]) => ({ id: `${source}-${target}`, source, target })),
  };
}

export function MiniSim({ graph, scenario, width, height, build, label, onSnapshot, quiet, glass }: {
  graph: Graph; scenario: ScenarioConfig; width: number; height: number; label: string;
  /** Reveal the nodes and links one at a time instead of running traffic. */
  build?: boolean;
  onSnapshot?: (s: Snapshot) => void;
  /** Names only, with no load figures under them. */
  quiet?: boolean;
  /** A softer, glass look: pale links and beams, and hovering a component lights up what it is connected to. */
  glass?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [shown, setShown] = useState(build ? 1 : graph.nodes.length);
  const revealed = useRef(shown);
  revealed.current = shown;
  const latest = useRef<Snapshot | null>(null);
  const report = useRef(onSnapshot);
  report.current = onSnapshot;
  const reduced = useReducedMotion();
  const [hot, setHot] = useState<string | null>(null);
  const hotRef = useRef<string | null>(null);
  hotRef.current = hot;
  const linked = new Set(hot ? graph.edges.filter((e) => e.source === hot || e.target === hot).flatMap((e) => [e.source, e.target]) : []);

  useEffect(() => {
    const el = box.current!;
    const resize = new ResizeObserver(() => setScale(Math.min(1.15, el.clientWidth / width)));
    resize.observe(el);
    return () => resize.disconnect();
  }, [width]);

  useEffect(() => {
    const element = canvas.current!;
    const c = element.getContext('2d')!;
    const ratio = Math.min(2, devicePixelRatio);
    element.width = width * ratio;
    element.height = height * ratio;
    c.scale(ratio, ratio);
    const at = new Map(graph.nodes.map((n) => [n.id, n.position]));
    const paths = graph.edges.map((e) => ({ e, path: toPath(edgeCurve(at.get(e.source)!, at.get(e.target)!)) }));
    const css = getComputedStyle(document.documentElement);
    const colour = (name: string) => css.getPropertyValue(name).trim();
    const colours = { line: colour('--line-strong'), ok: colour('--beam-reply'), bad: colour('--beam-failed'), request: colour('--beam-request') };

    const beams = glass
      ? { request: streak('#9cb4ff'), reply: streak('#e8eeff'), failed: streak(colours.bad) }
      : { request: streak(colours.request), reply: streak(colours.ok), failed: streak(colours.bad) };
    let engine = new Simulation(graph, scenario);
    let visible = true;
    let frame = 0;
    let last = 0;
    let owed = 0;
    let phase = 0;
    let buildClock = 0;
    const observer = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    observer.observe(box.current!);

    const step = (seconds: number) => {
      owed += seconds;
      while (owed >= 0.1) {
        if (engine.done) engine = new Simulation(graph, scenario);
        engine.step();
        owed -= 0.1;
      }
      latest.current = engine.snapshot();
    };
    const publish = () => {
      if (!latest.current) return;
      setSnapshot(latest.current);
      report.current?.(latest.current);
    };

    const draw = () => {
      c.clearRect(0, 0, width, height);
      const live = new Set(graph.nodes.slice(0, revealed.current).map((n) => n.id));
      for (const { e, path } of paths) {
        if (!live.has(e.source) || !live.has(e.target)) continue;
        // In the glass look, hovering a component brightens its links and dims the rest.
        const hovered = hotRef.current;
        const on = !hovered || e.source === hovered || e.target === hovered;
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = glass ? (hovered ? (on ? 'rgba(190, 206, 255, 0.6)' : 'rgba(190, 206, 255, 0.06)') : 'rgba(190, 206, 255, 0.17)') : colours.line;
        c.lineWidth = 1;
        c.beginPath();
        for (let s = 0; s <= path.length; s += 6) {
          const p = path.at(s);
          s ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
        }
        const end = path.at(path.length);
        c.lineTo(end.x, end.y);
        c.stroke();
        const m = latest.current?.edges[e.id];
        if (!m || m.rate < 0.5 || reduced) continue;
        // The same beams as the canvas: blue for a request, green for its reply, red for a failure.
        const count = Math.max(1, Math.min(4, Math.round(path.length / 90)));
        const failures = m.droppedRate > m.rate * 0.03 ? Math.max(1, Math.round(count * Math.min(1, m.droppedRate / m.rate))) : 0;
        const beam = (s: number, back: boolean, image: HTMLCanvasElement) => {
          const p = path.at(s);
          const side = back ? -4 : 4;
          c.save();
          c.translate(p.x - Math.sin(p.angle) * side, p.y + Math.cos(p.angle) * side);
          c.rotate(back ? p.angle + Math.PI : p.angle);
          c.globalAlpha = Math.max(0, Math.min(1, s / 14, (path.length - s) / 14)) * (on ? 1 : 0.15);
          c.globalCompositeOperation = 'lighter';
          c.drawImage(image, -HEAD_X, -STREAK_H / 2, STREAK_W, STREAK_H);
          c.restore();
        };
        for (let i = 0; i < count; i++) {
          const along = (phase + (i * path.length) / count) % path.length;
          beam(along, false, beams.request);
          beam(path.length - along, true, i < failures ? beams.failed : beams.reply);
        }
      }
    };

    // With motion reduced, show one settled moment instead of a loop.
    if (reduced) {
      if (!build) step(Math.min(30, scenario.traffic.durationSeconds * 0.6));
      else setShown(graph.nodes.length);
      revealed.current = graph.nodes.length;
      publish();
      draw();
      return () => observer.disconnect();
    }

    let sincePublish = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (!visible || document.hidden) return;
      phase += 150 * dt;
      if (build) {
        buildClock = (buildClock + dt) % (graph.nodes.length * 0.9 + 3);
        const next = Math.min(graph.nodes.length, 1 + Math.floor(buildClock / 0.9));
        if (next !== revealed.current) setShown(next);
      } else {
        step(dt);
        sincePublish += dt;
        if (sincePublish > 0.25) {
          sincePublish = 0;
          publish();
        }
      }
      draw();
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [graph, scenario, width, height, reduced, build, glass]);

  return (
    <div ref={box} className="relative w-full" style={{ height: height * scale }} role="img" aria-label={label}>
      <div className="absolute top-0 origin-top-left" style={{ width, height, left: Math.max(0, ((box.current?.clientWidth ?? 0) - width * scale) / 2), transform: `scale(${scale})` }}>
        <canvas ref={canvas} className="absolute inset-0" style={{ width, height }} />
        {graph.nodes.slice(0, shown).map((n) => {
          const m = snapshot?.nodes[n.id];
          return (
            <div key={n.id} className="sp-node !absolute" onPointerEnter={glass ? () => setHot(n.id) : undefined} onPointerLeave={glass ? () => setHot(null) : undefined} data-dim={(glass && hot && hot !== n.id && !linked.has(n.id)) || undefined} data-health={n.kind === 'users' ? 'idle' : (m?.health ?? 'idle')} data-restarting={m?.restartingIn !== undefined || undefined} style={{ left: n.position.x, top: n.position.y }}>
              <div className="sp-body"><NodeArt kind={n.kind} className="sp-art" cracked={m?.health === 'down'} /></div>
              <div className="sp-ring" />
              {m && n.kind !== 'users' && (
                <div className="absolute -top-[15px] left-1/2 flex -translate-x-1/2 gap-[2px]">
                  {Array.from({ length: Math.min(12, m.instancesRunning) }, (_, i) => <span key={i} className="sp-pip" />)}
                  {Array.from({ length: Math.min(4, m.instancesStarting) }, (_, i) => <span key={`s${i}`} className="sp-pip" data-starting="true" style={{ '--startup': '4s' } as React.CSSProperties} />)}
                </div>
              )}
              <div className="absolute left-1/2 top-[102px] w-36 -translate-x-1/2 text-center">
                <div className="label !text-slate-300">{n.label}</div>
                {m && n.kind !== 'users' && (!quiet || hot === n.id) && (
                  <div className={`mono text-[12px] leading-4 ${m.health === 'overloaded' || m.health === 'down' ? 'text-bad' : 'text-slate-400'}`}>
                    {m.restartingIn !== undefined ? 'restarting' : m.health === 'down' ? 'down' : m.utilisation > 1.005 ? 'saturated' : `${Math.round(m.utilisation * 100)}%`}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
