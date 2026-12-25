/** Your own scenarios: a traffic shape plus failures that strike at set times. */
import { useState } from 'react';
import { Dialog } from '../../app/ui';
import { messageOf } from '../../lib/api';
import { scenarioConfigSchema, type ScenarioConfig } from '../../shared/scenario';
import type { Graph } from '../../shared/graph';
import { useCanvas } from '../canvas/store';
import { sim, useSim, type ScenarioChoice } from '../simulation/store';
import type { Traffic } from '../simulation/traffic';
import { curve, Draw, drawnPoints } from './TrafficPanel';
import { useErrorToast } from '../../lib/toast';

type Failure = ScenarioConfig['failures'][number];
type FailureType = Failure['type'];

const FAILURES: { type: FailureType; name: string; target?: 'node' | 'cache' | 'edge' | 'zone' }[] = [
  { type: 'kill', name: 'Component goes down', target: 'node' },
  { type: 'slow', name: 'Component slows down', target: 'node' },
  { type: 'cutLink', name: 'Link is cut', target: 'edge' },
  { type: 'zoneFail', name: 'Zone goes dark', target: 'zone' },
  { type: 'cacheWipe', name: 'Cache is wiped', target: 'cache' },
  { type: 'restoreAll', name: 'Everything is restored' },
];
const kindOf = (type: FailureType) => FAILURES.find((f) => f.type === type)!;
const lasts = (type: FailureType) => type === 'kill' || type === 'slow' || type === 'cutLink' || type === 'zoneFail';

/** What a failure of this type can be aimed at in this design. */
function targets(graph: Graph, type: FailureType): { value: string; label: string }[] {
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const nodes = (only: (kind: string) => boolean) => graph.nodes.filter((n) => only(n.kind)).map((n) => ({ value: n.id, label: n.label }));
  switch (kindOf(type).target) {
    case 'node':
      return nodes((k) => k !== 'users');
    case 'cache':
      return nodes((k) => k === 'cache' || k === 'cdn');
    case 'edge':
      return graph.edges.map((e) => ({ value: e.id, label: `${name(e.source)} → ${name(e.target)}` }));
    case 'zone':
      return [...new Set(graph.nodes.flatMap((n) => (n.zone ? [n.zone] : [])))].map((z) => ({ value: z, label: z }));
    default:
      return [];
  }
}

const targetOf = (f: Failure) => f.edgeId ?? f.zone ?? f.nodeId ?? '';
function aim(f: Failure, value: string): Failure {
  const target = kindOf(f.type).target;
  const { nodeId: _n, edgeId: _e, zone: _z, ...rest } = f;
  if (target === 'edge') return { ...rest, edgeId: value };
  if (target === 'zone') return { ...rest, zone: value };
  return target ? { ...rest, nodeId: value } : rest;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="label mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function Num({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      <input className="input mono" type="number" min={min} max={max} step={step} value={Number.isFinite(value) ? value : ''} onChange={(e) => onChange(e.target.valueAsNumber)} />
    </Field>
  );
}

function Builder({ initial, onClose, onSave }: { initial: ScenarioChoice; onClose: () => void; onSave: (s: ScenarioChoice) => Promise<void> }) {
  const graph = useCanvas((s) => s.held ?? s.graph);
  const [title, setTitle] = useState(initial.title);
  const [story, setStory] = useState(initial.story);
  const [question, setQuestion] = useState(initial.question);
  const [traffic, setTraffic] = useState<Traffic>(initial.config.traffic);
  const [failures, setFailures] = useState<Failure[]>(initial.config.failures);
  const [error, setError] = useState('');
  useErrorToast(error);
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<Traffic>) => setTraffic((t) => ({ ...t, ...patch }));
  const change = (i: number, next: Failure) => setFailures((all) => all.map((f, n) => (n === i ? next : f)));
  /** Changing the type drops a target that no longer fits. */
  const retype = (f: Failure, type: FailureType) =>
    aim({ atSecond: f.atSecond, type, ...(lasts(type) && { durationSeconds: f.durationSeconds ?? 20 }), ...(type === 'slow' && { factor: f.factor ?? 4 }) }, targets(graph, type)[0]?.value ?? '');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing = failures.findIndex((f) => kindOf(f.type).target && !targets(graph, f.type).some((t) => t.value === targetOf(f)));
    if (missing >= 0) return setError(`Failure ${missing + 1} needs a target that is in this design.`);
    const parsed = scenarioConfigSchema.safeParse({ traffic, failures: [...failures].sort((a, b) => a.atSecond - b.atSecond), seed: initial.config.seed });
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      return setError(`${issue.path.join(' ')}: ${issue.message}`);
    }
    setBusy(true);
    try {
      await onSave({ id: initial.id, title: title.trim(), story: story.trim(), question: question.trim(), config: parsed.data });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Dialog wide title={initial.id ? 'Edit scenario' : 'New scenario'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input autoFocus required className="input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Festival sale at midnight" /></Field>
        <Field label="What happens"><textarea className="input !h-auto py-2" rows={2} maxLength={500} value={story} onChange={(e) => setStory(e.target.value)} /></Field>
        <Field label="Question to answer"><input className="input" maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What breaks first?" /></Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Arrival">
            <select className="input" value={traffic.kind} onChange={(e) => {
              const kind = e.target.value as Traffic['kind'];
              set({ kind, ...(kind === 'custom' && !traffic.points?.length && { points: drawnPoints(traffic) }) });
            }}>
              <option value="steady">Steady</option><option value="ramp">Ramp</option><option value="spike">Spike</option><option value="wave">Wave</option><option value="custom">Drawn by hand</option>
            </select>
          </Field>
          <Num label="Peak users" value={traffic.peakUsers} min={0} max={100_000} onChange={(v) => {
            const ratio = traffic.peakUsers > 0 ? v / traffic.peakUsers : 1;
            set({ peakUsers: v, points: traffic.points?.map((p) => ({ ...p, users: Math.round(p.users * ratio) || 0 })) });
          }} />
          <Num label="Length, seconds" value={traffic.durationSeconds} min={1} max={3600} onChange={(v) => set({ durationSeconds: v, points: traffic.points?.map((p) => ({ ...p, t: (p.t / traffic.durationSeconds) * v || 0 })) })} />
          <Num label="Reads, %" value={Math.round(traffic.readRatio * 100)} min={0} max={100} onChange={(v) => set({ readRatio: v / 100 })} />
          <Num label="Requests per user per second" value={traffic.requestsPerUserPerSec} min={0} max={100} step={0.05} onChange={(v) => set({ requestsPerUserPerSec: v })} />
        </div>
        {traffic.kind === 'custom' ? (
          <Draw traffic={traffic} onChange={(points) => set({ points })} />
        ) : (
          <svg viewBox="0 0 300 48" preserveAspectRatio="none" className="h-12 w-full rounded-md border border-line bg-ink-900" aria-hidden="true">
            <polyline fill="none" stroke="var(--slate-300)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" points={curve(traffic, 300, 48, 80)} />
          </svg>
        )}

        <fieldset>
          <legend className="label mb-2">Failures</legend>
          {failures.length === 0 && <p className="small text-slate-400">None yet. This scenario is traffic only.</p>}
          <ul className="space-y-2">
            {failures.map((f, i) => {
              const options = targets(graph, f.type);
              return (
                <li key={i} className="surface flex flex-wrap items-end gap-2 p-3">
                  <div className="min-w-0 flex-[1_1_150px]">
                    <Field label="What">
                      <select className="input" value={f.type} onChange={(e) => change(i, retype(f, e.target.value as FailureType))}>
                        {FAILURES.map((x) => <option key={x.type} value={x.type}>{x.name}</option>)}
                      </select>
                    </Field>
                  </div>
                  {kindOf(f.type).target && (
                    <div className="min-w-0 flex-[1_1_150px]">
                      <Field label="Where">
                        <select className="input" value={targetOf(f)} onChange={(e) => change(i, aim(f, e.target.value))}>
                          {!options.some((o) => o.value === targetOf(f)) && <option value={targetOf(f)}>{options.length ? 'Choose…' : 'Nothing to aim at'}</option>}
                          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </Field>
                    </div>
                  )}
                  <div className="w-24"><Num label="At second" value={f.atSecond} min={0} max={3600} onChange={(v) => change(i, { ...f, atSecond: v })} /></div>
                  {lasts(f.type) && <div className="w-24"><Num label="For, sec" value={f.durationSeconds ?? 0} min={0} max={3600} onChange={(v) => change(i, { ...f, durationSeconds: v || undefined })} /></div>}
                  {f.type === 'slow' && <div className="w-24"><Num label="Times slower" value={f.factor ?? 2} min={1} max={100} onChange={(v) => change(i, { ...f, factor: v })} /></div>}
                  <button type="button" className="close-btn ml-auto" aria-label={`Remove failure ${i + 1}`} onClick={() => setFailures((all) => all.filter((_, n) => n !== i))} />
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn btn-secondary !h-8 mt-2" disabled={failures.length >= 50} onClick={() => setFailures((all) => [...all, retype({ atSecond: 20, type: 'kill' }, 'kill')])}>Add failure</button>
          {failures.length > 0 && <p className="small mt-1 text-slate-400">“For” set to 0 means it stays broken until restored.</p>}
        </fieldset>

        {error && <p className="small text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>Save scenario</button>
        </div>
      </form>
    </Dialog>
  );
}

function choose(scenario: ScenarioChoice | null) {
  sim.reset();
  useSim.getState().chooseScenario(scenario);
}

export function MyScenarios({ scenarios, canEdit, onSave, onDelete }: {
  scenarios: ScenarioChoice[];
  canEdit: boolean;
  onSave: (s: ScenarioChoice) => Promise<ScenarioChoice>;
  onDelete: (id: string) => Promise<void>;
}) {
  const chosen = useSim((s) => s.scenario?.id);
  const [editing, setEditing] = useState<ScenarioChoice | null>(null);
  const [error, setError] = useState('');
  useErrorToast(error);

  const blank = (): ScenarioChoice => ({ id: '', title: '', story: '', question: '', config: { traffic: structuredClone(useSim.getState().traffic), failures: [], seed: 1 } });

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <p className="label">Your scenarios</p>
        {canEdit && <button className="btn btn-secondary !h-7" onClick={() => setEditing(blank())}>New scenario</button>}
      </div>
      {scenarios.length === 0 && <p className="small text-slate-400">{canEdit ? 'Set up your own traffic and failures, and run them any time.' : 'No scenarios have been added to this design.'}</p>}
      {error && <p className="small text-bad" role="alert">{error}</p>}
      <ul className="-mx-4">
        {scenarios.map((s) => (
          <li key={s.id} className={`border-l ${chosen === s.id ? 'border-focus bg-ink-800' : 'border-transparent'}`}>
            <button className="w-full px-4 py-2 text-left hover:bg-ink-800" aria-pressed={chosen === s.id} onClick={() => choose(chosen === s.id ? null : s)}>
              <span className="flex justify-between gap-3 text-[13px] leading-5 text-bone-100">
                {s.title}<span className="mono flex-none text-[12px] text-slate-400">{s.config.traffic.peakUsers.toLocaleString('en-US')}</span>
              </span>
              <span className="block text-[12px] leading-4 text-slate-400">
                {s.config.failures.length ? `${s.config.failures.length} failure${s.config.failures.length > 1 ? 's' : ''}` : 'Traffic only'}, {s.config.traffic.durationSeconds}s
              </span>
              {chosen === s.id && (s.story || s.question) && <span className="small mt-1 block text-slate-300">{s.story} {s.question}</span>}
            </button>
            {chosen === s.id && (
              <div className="flex gap-2 px-4 pb-2">
                <button className="btn btn-primary !h-7" onClick={() => sim.start(useCanvas.getState().graph)}>Run</button>
                {canEdit && <button className="btn btn-ghost !h-7" onClick={() => setEditing(s)}>Edit</button>}
                {canEdit && <button className="btn btn-ghost !h-7 !text-bad" onClick={() => onDelete(s.id).then(() => { choose(null); setError(''); }, (e) => setError(messageOf(e)))}>Delete</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <Builder initial={editing} onClose={() => setEditing(null)}
          onSave={async (s) => {
            const saved = await onSave(s);
            choose(saved);
            setEditing(null);
          }} />
      )}
    </section>
  );
}
