import { useState } from 'react';
import type { GraphNode, NodeConfig } from '../../shared/graph';
import { sim, useSim } from '../simulation/store';
import { NODE_NAMES } from './catalog';
import { EXPLAIN } from './explain';
import { InfoButton } from './InfoCard';
import type { NodeMetrics } from '../simulation/types';
import { SETTINGS } from './settings';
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
          {SETTINGS[node.kind as keyof typeof SETTINGS].scaling && <button className="btn btn-secondary !h-7" disabled={m?.largest} title="It restarts for a few seconds, then handles more" onClick={() => sim.inject({ type: 'vertical', nodeId: id })}>
            {m?.largest ? 'Max size' : 'Scale up'}
          </button>}
        </>
      )}
    </div>
  );
}

/** Users are not a server: what you set here is how many there are and what they do. */
function Traffic() {
  const t = useSim((s) => s.traffic);
  const set = useSim((s) => s.setTraffic);
  return (
    <div className="mt-3 space-y-3 border-t border-line-soft pt-3">
      <Slider label="Users at the busiest moment" value={t.peakUsers} min={0} max={100_000} step={500} format={(v) => v.toLocaleString('en-US')} onChange={(v) => set({ peakUsers: v })} />
      <Slider label="Requests per user" value={t.requestsPerUserPerSec} min={0.05} max={Math.max(1, t.requestsPerUserPerSec)} step={0.05} format={(v) => `${v.toFixed(2)} per second`} onChange={(v) => set({ requestsPerUserPerSec: v })} />
      <Slider label="Looking vs saving" value={Math.round(t.readRatio * 100)} min={0} max={100} step={5} format={(v) => `${v}% read, ${100 - v}% write`} onChange={(v) => set({ readRatio: v / 100 })} />
      <p className="small text-slate-400">About {Math.round(t.peakUsers * t.requestsPerUserPerSec).toLocaleString('en-US')} requests a second at the peak. How they arrive is in the Traffic tab.</p>
    </div>
  );
}

/** How the traffic leaving this component is shared out, when it has a choice. */
function Split({ node }: { node: GraphNode }) {
  const graph = useCanvas((s) => s.graph);
  const readOnly = useCanvas((s) => s.readOnly);
  const links = graph.edges.filter((e) => e.source === node.id);
  if (links.length < 2) return null;
  const total = links.reduce((sum, e) => sum + (e.weight ?? 1), 0);
  return (
    <div className="space-y-2">
      <p className="label">Traffic split</p>
      {links.map((e) => (
        <Slider key={e.id} label={graph.nodes.find((n) => n.id === e.target)?.label ?? e.target} value={e.weight ?? 1} min={0} max={Math.max(10, e.weight ?? 1)} disabled={readOnly}
          format={(v) => `${total ? Math.round((v / (total - (e.weight ?? 1) + v || 1)) * 100) : 0}%`}
          onChange={(weight) => useCanvas.getState().edit((g) => ({ ...g, edges: g.edges.map((x) => (x.id === e.id ? { ...x, weight } : x)) }))} />
      ))}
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
  const settings = node.kind === 'users' ? undefined : SETTINGS[node.kind];

  return (
    <div className="popover enter max-h-full w-[280px] cursor-default overflow-y-auto p-4" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] leading-6">{node.label}</h3>
          <p className="small text-slate-400">{[node.label !== NODE_NAMES[node.kind] && NODE_NAMES[node.kind], m && !source && (m.restartingIn !== undefined ? 'restarting' : m.health)].filter(Boolean).join(', ')}</p>
        </div>
        <InfoButton kind={node.kind} label={node.label} className="mt-0.5" />
        <button className="close-btn mt-0.5" aria-label="Close" onClick={() => useCanvas.setState({ panelFor: null })} />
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
        <Traffic />
      ) : (
        <div className="mt-3 space-y-3 border-t border-line-soft pt-3">
          {readOnly && <p className="small text-slate-400">This is a preset. Fork it to change these.</p>}
          {settings!.note && <p className="small text-slate-400">{settings!.note}</p>}
          {settings!.fields.map((f) => {
            const scale = f.percent ? 100 : 1;
            const value = Math.round(f.get(c) * scale * 100) / 100;
            return (
              <Slider key={f.label} label={f.label} value={value} min={f.min * scale} max={Math.max(f.max * scale, value)} step={(f.step ?? 1) * scale} disabled={readOnly}
                format={(v) => v === 0 && f.zero ? f.zero : `${v.toLocaleString('en-US')}${f.percent ? '%' : f.unit ? ` ${f.unit}` : ''}`}
                onChange={(v) => set(f.set(c, v / scale))} />
            );
          })}
          <Split node={node} />
          {settings!.scaling && (
            <Toggle label={settings!.scaling} checked={c.autoscaling.enabled} disabled={readOnly}
              onChange={(v) => set({ autoscaling: { ...c.autoscaling, enabled: v }, ...(v && c.maxInstances <= c.instances ? { maxInstances: c.instances + 4 } : {}) })} />
          )}
          <Toggle label="Callers retry failed requests" checked={!!c.retries?.enabled} disabled={readOnly}
            onChange={(v) => set({ retries: { retryShare: 0.5, maxAttempts: 3, ...c.retries, enabled: v } })} />
          {c.retries?.enabled && (
            <Toggle label="Back off between retries" checked={!!c.retries.backoff} disabled={readOnly} onChange={(v) => set({ retries: { ...c.retries!, backoff: v } })} />
          )}
          {settings!.scaling && c.autoscaling.enabled && (
            <button className="small text-slate-400 underline-offset-4 hover:text-bone-100 hover:underline" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
              {advanced ? 'Hide scaling rules' : 'Scaling rules'}
            </button>
          )}
          {advanced && settings!.scaling && c.autoscaling.enabled && (
            <div className="space-y-2 border-t border-line-soft pt-3">
              <Num label="Min instances" value={c.minInstances} max={c.maxInstances} disabled={readOnly} onChange={(v) => set({ minInstances: Math.round(v), instances: Math.max(c.instances, Math.round(v)) })} />
              <Num label="Max instances" value={c.maxInstances} max={1000} disabled={readOnly} onChange={(v) => v >= c.minInstances && set({ maxInstances: Math.round(v), instances: Math.min(c.instances, Math.round(v)) })} />
              <Num label="Scale up at (0 to 1)" value={c.autoscaling.scaleUpAt} max={2} disabled={readOnly} onChange={(v) => scaling({ scaleUpAt: v })} />
              <Num label="Scale down at" value={c.autoscaling.scaleDownAt} max={2} disabled={readOnly} onChange={(v) => scaling({ scaleDownAt: v })} />
              <Num label="Hold for, seconds" value={c.autoscaling.sustainSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ sustainSeconds: v })} />
              <Num label="Start-up, seconds" value={c.autoscaling.startupSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ startupSeconds: v })} />
              <Num label="Cooldown, seconds" value={c.autoscaling.cooldownSeconds} max={3600} disabled={readOnly} onChange={(v) => scaling({ cooldownSeconds: v })} />
              <Num label="Add at a time" value={c.autoscaling.step} max={100} disabled={readOnly} onChange={(v) => v >= 1 && scaling({ step: Math.round(v) })} />
            </div>
          )}
        </div>
      )}

    </div>
  );
}
