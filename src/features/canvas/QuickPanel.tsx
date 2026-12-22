import { useState } from 'react';
import type { GraphNode, NodeConfig } from '../../shared/graph';
import { sim, useSim } from '../simulation/store';
import { NODE_NAMES } from './catalog';
import { EXPLAIN } from './explain';
import { InfoButton } from './InfoCard';
import type { NodeMetrics } from '../simulation/types';
import { useCanvas } from './store';

export function Slider({ label, value, min, max, step = 1, disabled, format, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; disabled?: boolean;
  format?: (v: number) => string; onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  // Commit on release, so one drag is one undo step.
  const commit = () => {
    if (draft !== null && draft !== value) onChange(draft);
    setDraft(null);
  };
  return (
    <label className="block">
      <span className="flex justify-between small"><span>{label}</span><span className="mono text-bone-100">{format ? format(shown) : shown}</span></span>
      <input
        type="range" className="slider nodrag nowheel" min={min} max={max} step={step} value={shown} disabled={disabled}
        style={{ '--fill': `${((shown - min) / Math.max(1e-9, max - min)) * 100}%` } as React.CSSProperties}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit}
      />
    </label>
  );
}

export function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between small">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="toggle nodrag" onClick={() => onChange(!checked)} />
    </div>
  );
}

function Num({ label, value, disabled, onChange, max = 10_000_000 }: { label: string; value: number; disabled?: boolean; max?: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 small">
      <span>{label}</span>
      <input
        key={value} type="number" min={0} max={max} step="any" defaultValue={value} disabled={disabled} aria-label={label}
        className="input nodrag mono !h-7 !w-24 text-right"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(v) && v >= 0 && v <= max) onChange(v);
          else e.target.value = String(value);
        }}
      />
    </label>
  );
}

const KNOBS: Record<string, string> = {
  hitRate: 'Hit rate (0 to 1)', warmupSeconds: 'Warm-up, seconds', connectionPool: 'Connection pool', limitPerSecond: 'Limit per second',
  flakiness: 'Random failures (0 to 1)', tripAt: 'Opens at error rate', openSeconds: 'Stays open, seconds', skew: 'Hot partition (0 to 1)',
};

/** Every button shows its effect: it changes label, or waits while the work is under way. */
function Actions({ node, m }: { node: GraphNode; m: NodeMetrics | undefined }) {
  const id = node.id;
  const down = m?.health === 'down' && m.restartingIn === undefined;
  const starting = m?.restartingIn !== undefined;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line-soft pt-3">
      {starting ? (
        <button className="btn btn-secondary !h-7" disabled>Restarting, {m!.restartingIn}s</button>
      ) : down ? (
        <button className="btn btn-primary !h-7" onClick={() => sim.inject({ type: 'restore', nodeId: id, quick: true })}>Restore</button>
      ) : (
        <button className="btn btn-danger !h-7" onClick={() => sim.inject({ type: 'kill', nodeId: id })}>Terminate</button>
      )}
      {!down && !starting && (
        <>
          <button className="btn btn-secondary !h-7" onClick={() => sim.inject({ type: 'slow', nodeId: id, factor: m?.slow ? 1 : 3 })}>
            {m?.slow ? 'Clear latency' : 'Inject latency'}
          </button>
          {(node.kind === 'cache' || node.kind === 'cdn') && (
            <button className="btn btn-secondary !h-7" disabled={m?.warming} onClick={() => sim.inject({ type: 'cacheWipe', nodeId: id })}>{m?.warming ? 'Warming up' : 'Flush cache'}</button>
          )}
          <button className="btn btn-secondary !h-7" disabled={m?.largest} title="It restarts for a few seconds, then handles more" onClick={() => sim.inject({ type: 'vertical', nodeId: id })}>
            {m?.largest ? 'Max size' : 'Scale up'}
          </button>
        </>
      )}
    </div>
  );
}

export function QuickPanel({ node }: { node: GraphNode }) {
  const { setConfig, readOnly } = useCanvas.getState();
  const [advanced, setAdvanced] = useState(false);
  const m = useSim((s) => s.snapshot?.nodes[node.id]);
  const status = useSim((s) => s.status);
  const live = status === 'running' || status === 'paused';
  const c = node.config;
  const set = (patch: Partial<NodeConfig>) => setConfig(node.id, patch);
  const scaling = (patch: Partial<NodeConfig['autoscaling']>) => set({ autoscaling: { ...c.autoscaling, ...patch } });
  const source = node.kind === 'users';

  return (
    <div className="popover enter max-h-full w-[280px] cursor-default overflow-y-auto p-4" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] leading-6">{node.label}</h3>
          <p className="small text-slate-400">{[node.label !== NODE_NAMES[node.kind] && NODE_NAMES[node.kind], m && !source && (m.restartingIn !== undefined ? 'restarting' : m.health)].filter(Boolean).join(', ')}</p>
        </div>
        <InfoButton kind={node.kind} label={node.label} className="mt-0.5" />
        <button className="btn btn-ghost btn-icon !h-6 !w-6" aria-label="Close" onClick={() => useCanvas.setState({ panelFor: null })}>×</button>
      </div>

      <p className="small mt-2 text-slate-300">{EXPLAIN[node.kind].what}</p>

      {m && !source && (
        <dl className="mono mt-3 grid grid-cols-3 gap-2 border-y border-line-soft py-2 text-[12px] leading-4">
          <div><dt className="text-slate-400">utilisation</dt><dd className="text-bone-50">{m.health === 'down' ? '–' : m.utilisation > 1.005 ? 'saturated' : `${Math.round(m.utilisation * 100)}%`}</dd></div>
          <div><dt className="text-slate-400">queued</dt><dd className="text-bone-50">{Math.round(m.queueDepth)}</dd></div>
          <div><dt className="text-slate-400">errors</dt><dd className={m.errorRate > 0.05 ? 'text-bad' : 'text-bone-50'}>{(m.errorRate * 100).toFixed(1)}%</dd></div>
        </dl>
      )}

      {!source && (live ? <Actions node={node} m={m} /> : <p className="small mt-3 text-slate-400">Press Run to inject failures or latency.</p>)}

      {source ? (
        <p className="small mt-3">Traffic is set in the Traffic tab.</p>
      ) : readOnly ? (
        <p className="small mt-3 border-t border-line-soft pt-3 text-slate-400">
          {c.instances} {c.instances === 1 ? 'instance' : 'instances'}, capacity {c.capacityPerInstance.toLocaleString('en-US')} req/s each. This is a preset: fork it to change these.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          <Slider label="Instances" value={c.instances} min={c.autoscaling.enabled ? c.minInstances : 1} max={Math.max(c.maxInstances, 12)} disabled={readOnly}
            onChange={(v) => set({ instances: v, maxInstances: Math.max(c.maxInstances, v), minInstances: Math.min(c.minInstances, v) })} />
          <Slider label="Capacity per instance (req/s)" value={c.capacityPerInstance} min={50} step={50} max={Math.max(2000, c.capacityPerInstance)} disabled={readOnly}
            onChange={(v) => set({ capacityPerInstance: v })} />
          <Toggle label="Autoscaling" checked={c.autoscaling.enabled} disabled={readOnly}
            onChange={(v) => set({ autoscaling: { ...c.autoscaling, enabled: v }, ...(v && c.maxInstances <= c.instances ? { maxInstances: c.instances + 4 } : {}) })} />

          <button className="small text-slate-400 underline-offset-4 hover:text-bone-100 hover:underline" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
            {advanced ? 'Hide advanced' : 'Advanced'}
          </button>
          {advanced && (
            <div className="space-y-2 border-t border-line-soft pt-3">
              <Num label="Min instances" value={c.minInstances} max={c.maxInstances} disabled={readOnly} onChange={(v) => set({ minInstances: Math.round(v), instances: Math.max(c.instances, Math.round(v)) })} />
              <Num label="Max instances" value={c.maxInstances} max={1000} disabled={readOnly} onChange={(v) => v >= c.minInstances && set({ maxInstances: Math.round(v), instances: Math.min(c.instances, Math.round(v)) })} />
              <Num label="Latency, ms" value={c.baseLatencyMs} disabled={readOnly} onChange={(v) => set({ baseLatencyMs: v })} />
              <Num label="Queue limit each" value={c.queueLimit} disabled={readOnly} onChange={(v) => set({ queueLimit: v })} />
              <Num label="Timeout, ms" value={c.timeoutMs} disabled={readOnly} onChange={(v) => set({ timeoutMs: v })} />
              {c.autoscaling.enabled && (
                <>
                  <Num label="Scale up at (0 to 1)" value={c.autoscaling.scaleUpAt} max={2} disabled={readOnly} onChange={(v) => scaling({ scaleUpAt: v })} />
                  <Num label="Scale down at" value={c.autoscaling.scaleDownAt} max={2} disabled={readOnly} onChange={(v) => scaling({ scaleDownAt: v })} />
                  <Num label="Hold for, seconds" value={c.autoscaling.sustainSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ sustainSeconds: v })} />
                  <Num label="Start-up, seconds" value={c.autoscaling.startupSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ startupSeconds: v })} />
                  <Num label="Cooldown, seconds" value={c.autoscaling.cooldownSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ cooldownSeconds: v })} />
                  <Num label="Add at a time" value={c.autoscaling.step} max={100} disabled={readOnly} onChange={(v) => v >= 1 && scaling({ step: Math.round(v) })} />
                </>
              )}
              {Object.entries(c.kindConfig ?? {}).map(([key, value]) => (
                <Num key={key} label={KNOBS[key] ?? key} value={value} disabled={readOnly} onChange={(v) => set({ kindConfig: { ...c.kindConfig, [key]: v } })} />
              ))}
              <Toggle label="Retry failed requests" checked={!!c.retries?.enabled} disabled={readOnly}
                onChange={(v) => set({ retries: { retryShare: 0.5, maxAttempts: 3, ...c.retries, enabled: v } })} />
              {c.retries?.enabled && (
                <Toggle label="Back off between retries" checked={!!c.retries.backoff} disabled={readOnly} onChange={(v) => set({ retries: { ...c.retries!, backoff: v } })} />
              )}
            </div>
          )}
        </div>
      )}

    </div>
  );
}
