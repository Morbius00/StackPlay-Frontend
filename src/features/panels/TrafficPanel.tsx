import { useRef } from 'react';
import { Slider } from '../canvas/QuickPanel';
import { useCanvas } from '../canvas/store';
import { sim, useSim, type ScenarioChoice } from '../simulation/store';
import { usersAt, type Traffic } from '../simulation/traffic';

/** The users slider is logarithmic, so 1,000 is as easy to reach as 100,000. */
const toSlider = (users: number) => Math.round((Math.log10(Math.max(100, users)) - 2) * 100);
const fromSlider = (v: number) => {
  const users = 10 ** (v / 100 + 2);
  const step = users >= 10_000 ? 1000 : users >= 1000 ? 100 : 10;
  return Math.min(100_000, Math.round(users / step) * step);
};

const KINDS: { kind: Traffic['kind']; name: string }[] = [
  { kind: 'steady', name: 'Steady' }, { kind: 'ramp', name: 'Ramp' }, { kind: 'spike', name: 'Spike' }, { kind: 'wave', name: 'Wave' }, { kind: 'custom', name: 'Draw' },
];

export function curve(traffic: Traffic, width: number, height: number, samples = 40) {
  const peak = Math.max(1, traffic.peakUsers);
  return Array.from({ length: samples + 1 }, (_, i) => {
    const t = (i / samples) * traffic.durationSeconds;
    return `${(i / samples) * width},${height - 2 - (usersAt(traffic, t) / peak) * (height - 4)}`;
  }).join(' ');
}

const POINTS = 12;

/** A starting shape for a hand-drawn curve. */
export const drawnPoints = (traffic: Traffic) =>
  Array.from({ length: POINTS }, (_, i) => ({ t: (i / (POINTS - 1)) * traffic.durationSeconds, users: Math.round(traffic.peakUsers * (0.2 + 0.6 * Math.sin((i / (POINTS - 1)) * Math.PI))) }));

export function Draw({ traffic, onChange }: { traffic: Traffic; onChange: (points: NonNullable<Traffic['points']>) => void }) {
  const drawing = useRef(false);
  const points = traffic.points ?? [];
  function paint(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * (POINTS - 1));
    if (i < 0 || i >= POINTS) return;
    const users = Math.round(Math.max(0, Math.min(1, 1 - (e.clientY - box.top) / box.height)) * traffic.peakUsers);
    onChange(points.map((p, n) => (n === i ? { ...p, users } : p)));
  }
  return (
    <svg
      viewBox="0 0 300 80" preserveAspectRatio="none" className="h-20 w-full cursor-crosshair touch-none rounded-md border border-line bg-ink-900" role="img" aria-label="Draw your traffic curve"
      onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); paint(e); }}
      onPointerMove={(e) => drawing.current && paint(e)}
      onPointerUp={() => (drawing.current = false)}
    >
      <polyline fill="none" stroke="var(--bone-100)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={curve(traffic, 300, 80, 80)} />
    </svg>
  );
}

export function ScenarioList({ scenarios }: { scenarios: ScenarioChoice[] }) {
  const chosen = useSim((s) => s.scenario?.id);
  return (
    <ul className="-mx-4">
      {scenarios.map((s) => (
        <li key={s.id}>
          <button
            className={`w-full border-l px-4 py-2 text-left hover:bg-ink-800 ${chosen === s.id ? 'border-focus bg-ink-800' : 'border-transparent'}`}
            aria-pressed={chosen === s.id}
            onClick={() => {
              sim.reset();
              useSim.getState().chooseScenario(chosen === s.id ? null : s);
            }}
          >
            <span className="flex justify-between gap-3 text-[13px] leading-5 text-bone-100">
              {s.title}<span className="mono flex-none text-[12px] text-slate-400">{s.config.traffic.peakUsers.toLocaleString('en-IN')}</span>
            </span>
            {chosen === s.id && <span className="small mt-1 block text-slate-300">{s.story} {s.question}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TrafficPanel({ scenarios, mine }: { scenarios?: ScenarioChoice[]; mine?: React.ReactNode }) {
  const traffic = useSim((s) => s.traffic);
  const set = useSim((s) => s.setTraffic);
  const status = useSim((s) => s.status);
  const runTraffic = useSim((s) => s.runTraffic);
  const changed = (status === 'running' || status === 'paused') && runTraffic !== traffic;

  function choose(kind: Traffic['kind']) {
    const points = kind === 'custom' && !traffic.points?.length
      ? drawnPoints(traffic)
      : traffic.points;
    set({ kind, points });
  }

  return (
    <div className="space-y-6">
      {changed && (
        <div className="surface flex items-center justify-between gap-3 p-3">
          <p className="small">This run still uses the old settings.</p>
          <button className="btn btn-primary !h-8 flex-none" onClick={() => sim.start(useCanvas.getState().graph)}>Restart run</button>
        </div>
      )}
      <section>
        <p className="label">Users at the same time</p>
        <p className="metric mt-1">{traffic.peakUsers.toLocaleString('en-US')}</p>
        <p className="small">At the busiest moment they send {Math.round(traffic.peakUsers * traffic.requestsPerUserPerSec).toLocaleString('en-US')} requests every second.</p>
        <Slider label="" value={toSlider(traffic.peakUsers)} min={0} max={300} format={() => ''} onChange={(v) => set({ peakUsers: fromSlider(v) })} />
        <div className="mt-2 flex gap-2">
          {[1000, 10_000, 100_000].map((n) => (
            <button key={n} className={`btn btn-secondary mono !h-7 ${traffic.peakUsers === n ? 'chosen' : ''}`} onClick={() => set({ peakUsers: n })}>{n.toLocaleString('en-US')}</button>
          ))}
        </div>
      </section>

      <section>
        <p className="label mb-2">How the users arrive</p>
        <div className="grid grid-cols-5 gap-1.5">
          {KINDS.map(({ kind, name }) => (
            <button key={kind} aria-pressed={traffic.kind === kind} onClick={() => choose(kind)} className={`rounded-md border p-1 hover:border-line-strong ${traffic.kind === kind ? 'chosen' : 'border-line'}`}>
              <svg viewBox="0 0 48 24" className="w-full" aria-hidden="true">
                <polyline fill="none" stroke="var(--slate-300)" strokeWidth="1.25" points={kind === 'custom' ? '2,18 12,8 20,16 30,4 38,14 46,10' : curve({ ...traffic, kind, durationSeconds: 60 }, 48, 24, 24)} />
              </svg>
              <span className="block text-center text-[11px] leading-4 text-slate-400">{name}</span>
            </button>
          ))}
        </div>
        {traffic.kind === 'custom' && <div className="mt-2"><Draw traffic={traffic} onChange={(points) => set({ points })} /></div>}
      </section>

      <section className="space-y-3">
        <Slider label="Looking vs saving" value={Math.round(traffic.readRatio * 100)} min={0} max={100} step={5} format={(v) => `${v}% read, ${100 - v}% write`} onChange={(v) => set({ readRatio: v / 100 })} />
        <Slider label="Requests per user" value={traffic.requestsPerUserPerSec} min={0.05} max={1} step={0.05} format={(v) => `${v.toFixed(2)} per second`} onChange={(v) => set({ requestsPerUserPerSec: v })} />
        <Slider label="Length" value={traffic.durationSeconds} min={30} max={300} step={30} format={(v) => `${v}s`} onChange={(v) => set({ durationSeconds: v, points: traffic.points?.map((p) => ({ ...p, t: (p.t / traffic.durationSeconds) * v })) })} />
        <p className="small text-slate-400">A read only looks something up. A write saves something, which is harder work.</p>
      </section>

      {mine}

      {scenarios && scenarios.length > 0 && (
        <section>
          <p className="label mb-2">{mine ? 'Built-in scenarios' : 'Scenarios'}</p>
          <ScenarioList scenarios={scenarios} />
        </section>
      )}
    </div>
  );
}
