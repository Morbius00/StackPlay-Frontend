import { clock } from '../simulation/hints';
import { sim, useSim } from '../simulation/store';
import { curve } from './TrafficPanel';

/** The whole run at a glance: traffic in bone, scaling in white ticks, failures in red. */
export function Timeline() {
  const status = useSim((s) => s.status);
  const traffic = useSim((s) => s.traffic);
  const planned = useSim((s) => s.scenario?.config.failures);
  const history = useSim((s) => s.history);
  const events = useSim((s) => s.events);
  const t = useSim((s) => s.snapshot?.t ?? 0);
  const duration = useSim((s) => s.snapshot?.durationSeconds ?? s.traffic.durationSeconds);
  const peak = Math.max(1, traffic.peakUsers, ...history.map((p) => p.users));
  const x = (s: number) => (s / duration) * 1000;
  const idle = status === 'idle';

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    if (idle) return;
    const box = e.currentTarget.getBoundingClientRect();
    sim.seek(Math.max(0, Math.min(duration, ((e.clientX - box.left) / box.width) * duration)));
  }

  const marks = [
    ...events.filter((e) => e.type === 'scaleUp' || e.type === 'scaleDown' || e.type === 'fail' || e.type === 'breaker').map((e) => ({ at: e.atSecond, bad: e.type === 'fail' || e.type === 'breaker', text: e.text })),
    ...(idle ? (planned ?? []).map((f) => ({ at: f.atSecond, bad: true, text: `Planned: ${f.type}` })) : []),
  ];

  return (
    <div className="flex h-24 items-stretch gap-4 border-t border-line-soft bg-ink-850 px-4 py-3">
      <div className="mono w-24 flex-none text-[12px] leading-4">
        <p className="text-bone-100">{clock(t)} <span className="text-slate-400">/ {clock(duration)}</span></p>
        <p className="mt-1 text-slate-400">{history.length ? `${Math.round(history.at(-1)!.users).toLocaleString('en-US')} users` : `${traffic.peakUsers.toLocaleString('en-US')} peak`}</p>
      </div>
      <div
        className={`relative min-w-0 flex-1 ${idle ? '' : 'cursor-pointer'}`} onClick={seek}
        role="slider" tabIndex={idle ? -1 : 0} aria-label="Run timeline" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.round(t)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') sim.seek(Math.max(0, t - 5));
          if (e.key === 'ArrowRight') sim.seek(Math.min(duration, t + 5));
        }}
      >
        <svg viewBox="0 0 1000 56" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
          {idle ? (
            <polyline fill="none" stroke="var(--slate-500)" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" points={curve(traffic, 1000, 44, 80)} />
          ) : (
            <>
              {history.length > 1 && <polygon fill="var(--signal-focus)" opacity="0.1" points={`${x(history[0]!.t)},47 ${history.map((p) => `${x(p.t)},${42 - (p.users / peak) * 40}`).join(' ')} ${x(history.at(-1)!.t)},47`} />}
              <polyline fill="none" stroke="var(--signal-focus)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={history.map((p) => `${x(p.t)},${42 - (p.users / peak) * 40}`).join(' ')} />
            </>
          )}
          <line x1="0" x2="1000" y1="47" y2="47" stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          {!idle && <line x1={x(t)} x2={x(t)} y1="0" y2="56" stroke="var(--bone-50)" vectorEffect="non-scaling-stroke" />}
        </svg>
        {marks.map((m, i) => (
          <span key={i} title={`${clock(m.at)} ${m.text}`} className={`absolute bottom-0 h-2 w-[2px] ${m.bad ? 'bg-bad' : 'bg-bone-50'}`} style={{ left: `${(m.at / duration) * 100}%` }} />
        ))}
      </div>
    </div>
  );
}
