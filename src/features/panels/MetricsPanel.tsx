import { useTween } from '../../lib/tween';
import { useCanvas } from '../canvas/store';
import { rate } from '../canvas/NodeView';
import { useSim } from '../simulation/store';
import { LineChart } from './charts';

function Metric({ label, value, format, bad }: { label: string; value: number; format: (v: number) => string; bad?: boolean }) {
  const shown = useTween(value);
  return (
    <div>
      <dt className="small text-slate-400">{label}</dt>
      <dd className={`metric ${bad ? '!text-bad' : ''}`}>{format(shown)}</dd>
    </div>
  );
}

export function MetricsPanel() {
  const totals = useSim((s) => s.snapshot?.totals);
  const nodes = useSim((s) => s.snapshot?.nodes);
  const history = useSim((s) => s.history);
  const selected = useCanvas((s) => s.selected);
  const graph = useCanvas((s) => s.graph);

  if (!totals) return <p className="small">Press Run to see requests, drops and latency as they happen.</p>;

  const chosen = graph.nodes.filter((n) => selected.includes(n.id) && n.kind !== 'users').slice(0, 4);
  // A fixed order, so a row does not move away as you reach for it.
  const parts = graph.nodes.filter((n) => n.kind !== 'users' && nodes?.[n.id]);

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Metric label="Requests per second" value={totals.offeredRps} format={rate} />
        <Metric label="Error rate" value={totals.droppedPercent} format={(v) => `${v.toFixed(1)}%`} bad={totals.droppedPercent >= 1} />
        <Metric label="Latency p95 (ms)" value={totals.p95LatencyMs} format={rate} />
        <Metric label="Running instances" value={totals.pods} format={(v) => String(Math.round(v))} />
      </dl>

      {chosen.length ? (
        chosen.map((n) => (
          <LineChart key={n.id} label={n.label} max={1.2} threshold={0.7} format={(v) => (v > 1.005 ? 'saturated' : `${Math.round(v * 100)}%`)} points={history.map((p) => ({ t: p.t, v: p.util[n.id] ?? 0 }))} />
        ))
      ) : (
        <>
          <LineChart label="Requests per second" colour="var(--signal-focus)" format={rate} points={history.map((p) => ({ t: p.t, v: p.rps }))} />
          <LineChart label="Error rate" colour="var(--signal-bad)" format={(v) => `${v.toFixed(1)}%`} points={history.map((p) => ({ t: p.t, v: p.dropped }))} />
          <LineChart label="Latency (p95)" colour="var(--signal-cache)" format={(v) => `${Math.round(v)} ms`} points={history.map((p) => ({ t: p.t, v: p.p95 }))} />
        </>
      )}

      <section>
        <p className="label mb-1">Utilisation by component</p>
        <ul className="-mx-4">
          {parts.map((n) => {
            const m = nodes![n.id]!;
            return (
              <li key={n.id}>
                <button className="flex w-full items-center gap-2 px-4 py-1.5 text-left hover:bg-ink-800" aria-pressed={selected.includes(n.id)}
                  onClick={() => useCanvas.getState().select(selected.includes(n.id) ? selected.filter((i) => i !== n.id) : [n.id])}>
                  <span className={`h-1.5 w-1.5 flex-none rounded-full ${m.health === 'overloaded' || m.health === 'down' ? 'bg-bad' : m.health === 'strained' ? 'bg-warn' : m.health === 'idle' ? 'bg-slate-500' : 'bg-ok'}`} />
                  <span className="small min-w-0 flex-1 truncate">{n.label}</span>
                  <span className="mono text-[12px] text-bone-100">{m.health === 'down' ? 'down' : m.utilisation > 1.005 ? 'saturated' : `${Math.round(m.utilisation * 100)}%`}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="small mt-1 text-slate-400">Select a part to chart it. The dashed line is 70%.</p>
      </section>
    </div>
  );
}
