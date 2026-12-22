/** A quiet, self running picture of the product: real traffic through a real engine, in a pane of glass. */
import type { PointerEvent } from 'react';
import { miniGraph, MiniSim } from '../../features/effects/MiniSim';
import type { ScenarioConfig } from '../../shared/scenario';

const GRAPH = miniGraph(
  [['users', 'users', 'Users', 16, 160], ['lb', 'loadBalancer', 'Load balancer', 246, 160], ['a', 'appService', 'Orders', 486, 20, 2], ['b', 'appService', 'Menu', 486, 160, 2], ['c', 'appService', 'Search', 486, 300, 2], ['cache', 'cache', 'Cache', 736, 86], ['db', 'sqlDb', 'Database', 736, 236, 2, 750]],
  [['users', 'lb'], ['lb', 'a'], ['lb', 'b'], ['lb', 'c'], ['a', 'db'], ['b', 'cache'], ['b', 'db'], ['c', 'cache']],
);
// A gentle wave, so instances come and go without anything turning red.
const WAVE: ScenarioConfig = { traffic: { kind: 'wave', peakUsers: 4000, durationSeconds: 60, requestsPerUserPerSec: 0.2, readRatio: 0.8 }, failures: [], seed: 7 };

export function HeroDiagram() {
  // A soft light follows the pointer across the glass.
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
  };
  return (
    <div className="hero-diagram mx-auto max-w-[760px]" onPointerMove={follow}>
      <div className="hero-diagram-bar" aria-hidden="true">
        <span className="hero-diagram-live"><i />Live simulation</span>
        <span className="hero-diagram-hint">Hover a component</span>
      </div>
      <MiniSim glass graph={GRAPH} scenario={WAVE} width={848} height={422} quiet
        label="A live simulation: users send requests through a load balancer to three services, a cache and a database." />
    </div>
  );
}
