/** What else is in the box, each shown moving rather than only described. */
import { Mascot } from '../../app/Mascot';
import type { PointerEvent } from 'react';
import { miniGraph, MiniSim } from '../../features/effects/MiniSim';
import type { ScenarioConfig } from '../../shared/scenario';

const GRAPH = miniGraph(
  [['users', 'users', 'Users', 16, 100], ['lb', 'loadBalancer', 'Load balancer', 216, 100], ['a', 'appService', 'Orders', 416, 16, 2], ['b', 'appService', 'Menu', 416, 184, 2], ['db', 'sqlDb', 'Database', 616, 100, 1]],
  [['users', 'lb'], ['lb', 'a'], ['lb', 'b'], ['a', 'db'], ['b', 'db']],
);
const OUTAGE: ScenarioConfig = { traffic: { kind: 'steady', peakUsers: 5000, durationSeconds: 20, requestsPerUserPerSec: 0.2, readRatio: 0.8 }, failures: [{ type: 'kill', atSecond: 6, nodeId: 'a', durationSeconds: 8 }], seed: 7 };

/** A soft light on a cell, where the pointer is. */
const follow = (e: PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
};

function Cell({ title, text, wide, children }: { title: string; text: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <li className={`lp-cell ${wide ? 'lg:col-span-2' : ''}`} onPointerMove={follow}>
      <h3 className="text-[17px] font-medium text-bone-50">{title}</h3>
      <p className="mt-1.5 max-w-[46ch] text-slate-400">{text}</p>
      <div className="lp-art">{children}</div>
    </li>
  );
}

const Pointer = ({ name, className }: { name: string; className: string }) => (
  <g className={className}>
    <path className="lp-pointer" d="M0 0l5 15 3-6 6-3z" />
    <rect className="lp-pointer" x="10" y="14" width="36" height="17" rx="5" />
    <text className="lp-pointer-name" x="28" y="26" textAnchor="middle">{name}</text>
  </g>
);

export function Bento() {
  return (
    <ul className="lp-bento">
      <Cell wide title="Failures you can cause on purpose" text="Kill a service in the middle of a run. See the load move to what is left, and whether it copes.">
        <MiniSim glass quiet graph={GRAPH} scenario={OUTAGE} width={728} height={310} label="A service is killed during a live run and the other service takes the load." />
      </Cell>

      <Cell title="Traffic of any shape" text="Ramp, spike, wave, or draw the curve yourself.">
        <svg viewBox="0 0 280 120" className="w-full" fill="none" aria-hidden="true">
          {[30, 60, 90].map((y) => <path key={y} className="lp-grid" d={`M0 ${y}H280`} />)}
          <path className="lp-curve lp-curve-1" pathLength="100" d="M4 104 L90 104 L160 24 L276 24" />
          <path className="lp-curve lp-curve-2" pathLength="100" d="M4 100 L110 96 C130 90 134 14 148 14 S166 90 188 96 L276 100" />
          <path className="lp-curve lp-curve-3" pathLength="100" d="M4 70 C40 10 80 10 116 62 S190 116 228 60 S264 24 276 34" />
        </svg>
      </Cell>

      <Cell title="Design together, live" text="Invite teammates as editors or viewers and watch them work.">
        <svg viewBox="0 0 280 130" className="w-full" fill="none" aria-hidden="true">
          <path className="loader-link" d="M70 65H120M160 65C190 65 190 32 218 32M160 65C190 65 190 98 218 98" />
          {[[30, 45], [120, 45], [218, 12], [218, 78]].map(([x, y]) => <rect key={`${x}${y}`} className="soon-node" x={x} y={y} width="40" height="40" rx="10" />)}
          <Pointer name="Asha" className="lp-cursor-a" />
          <Pointer name="Ravi" className="lp-cursor-b" />
        </svg>
      </Cell>

      <Cell title="Every version, kept" text="Save a version, compare two runs side by side, and restore either.">
        <ol className="lp-versions">
          {['Single database', 'Cache in front', 'Read replicas added'].map((label, i) => (
            <li key={label} style={{ '--i': i } as React.CSSProperties}><i /><span className="mono text-[12px] text-slate-500">v{i + 1}</span><span>{label}</span></li>
          ))}
        </ol>
      </Cell>

      <Cell title="Meet Stacky, your AI builder and coach" text="Describe your app and Stacky builds it on your canvas. After any run, it says what broke, why, and what to try.">
        <Mascot pose="wave" className="mx-auto h-44" />
      </Cell>
    </ul>
  );
}
