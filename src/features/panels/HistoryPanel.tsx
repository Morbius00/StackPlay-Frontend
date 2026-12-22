import { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from '../../lib/api';
import { repo, type Run, type Version } from '../../lib/repo';
import { toast } from '../../lib/toast';
import { diffGraphs } from '../history/diff';
import { useCanvas } from '../canvas/store';
import type { Graph } from '../../shared/graph';

const DOT = { healthy: 'bg-ok', degraded: 'bg-warn', failed: 'bg-bad' } as const;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Shows what changed since a version on the canvas; removed nodes come back as ghosts. */
function useDiffView(designId: string) {
  const [view, setView] = useState<{ version: Version; current: Graph; old: Graph } | null>(null);
  const shown = useRef<Graph | null>(null);
  // Put the current design back at once, so whatever happens next can edit it.
  const close = useCallback(() => {
    if (shown.current) useCanvas.setState({ graph: shown.current, diff: {}, readOnly: false });
    shown.current = null;
    setView(null);
  }, []);
  async function open(version: Version) {
    close();
    const old = await repo.versionGraph(designId, version.id);
    if (!old) return;
    const current = useCanvas.getState().graph;
    const { marks, merged } = diffGraphs(old, current);
    shown.current = current;
    setView({ version, current, old });
    useCanvas.setState({ graph: merged, diff: marks, readOnly: true, panelFor: null });
  }
  useEffect(() => close, [close]);
  return { view, open, close };
}

export function HistoryPanel({ designId, refresh, onSaveVersion, onBeforeRestore }: { designId: string; refresh: number; onSaveVersion: () => void; onBeforeRestore: () => Promise<void> }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [error, setError] = useState('');
  const { view, open, close } = useDiffView(designId);

  const load = useCallback(() => {
    Promise.all([repo.versions(designId), repo.runs(designId)])
      .then(([v, r]) => {
        setVersions(v);
        setRuns(r);
        setError('');
      })
      .catch((e) => setError(messageOf(e)));
  }, [designId]);
  useEffect(load, [load, refresh]);

  async function restore() {
    if (!view) return;
    const { old, version } = view;
    close();
    try {
      await onBeforeRestore();
    } catch (e) {
      return toast(`Not restored, because the current design could not be saved first. ${messageOf(e)}`);
    }
    useCanvas.getState().edit(() => structuredClone(old));
    load();
    toast(`Restored version ${version.versionNumber}.`);
  }

  const picked = compare.map((id) => runs.find((r) => r.id === id)).filter((r): r is Run => !!r).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [a, b] = picked;
  const nodeName = (id?: string) => (id ? (useCanvas.getState().graph.nodes.find((n) => n.id === id)?.label ?? id) : 'none');
  const peak = (r: Run) => Math.round(Math.max(0, ...Object.values(r.summary.peakUtilisation)) * 100);
  const verdictLine = (x: Run, y: Run) => {
    const drop = x.summary.droppedPercent - y.summary.droppedPercent;
    const latency = x.summary.p95LatencyMs - y.summary.p95LatencyMs;
    if (drop > 0.05) return `The later run dropped ${drop.toFixed(1)} points fewer requests.`;
    if (drop < -0.05) return `The later run dropped ${(-drop).toFixed(1)} points more requests.`;
    if (Math.abs(latency) > 10) return latency > 0 ? 'Same losses, and the later run was faster.' : 'Same losses, but the later run was slower.';
    return 'The two runs behaved about the same.';
  };

  return (
    <div className="space-y-6">
      {error && <p className="small text-bad" role="alert">{error} <button className="underline" onClick={load}>Retry</button></p>}
      <section>
        <div className="flex items-center justify-between">
          <p className="label">Versions</p>
          <button className="btn btn-secondary !h-7" onClick={onSaveVersion}>Save version</button>
        </div>
        {view && (
          <div className="surface mt-2 p-3">
            <p className="small">Compared with version {view.version.versionNumber}: mint outline is added, dashed red removed, amber changed.</p>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-secondary !h-7" onClick={restore}>Restore it</button>
              <button className="btn btn-ghost !h-7" onClick={close}>Back to current</button>
            </div>
          </div>
        )}
        {versions.length === 0 && !error && <p className="small mt-2">No versions yet. Save one before a big change.</p>}
        <ol className="ml-1 mt-2 border-l border-line">
          {versions.map((v) => (
            <li key={v.id}>
              <button className={`relative w-full py-1.5 pl-4 pr-2 text-left hover:bg-ink-800 ${view?.version.id === v.id ? 'bg-ink-800' : ''}`} onClick={() => (view?.version.id === v.id ? close() : open(v))}>
                <span className={`absolute -left-[3px] top-[13px] h-[5px] w-[5px] rounded-full ${view?.version.id === v.id ? 'bg-bone-50' : 'bg-slate-500'}`} />
                <span className="small block text-bone-100">v{v.versionNumber}{v.label ? ` ${v.label}` : ''}</span>
                <span className="block text-[12px] leading-4 text-slate-400">{when(v.createdAt)}{v.source !== 'manual' ? `, saved by a ${v.source}` : ''}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <p className="label">Runs</p>
        {a && b && (
          <table className="surface mt-2 w-full text-left text-[12px]">
            <thead className="text-slate-400"><tr><th className="p-2 font-normal" /><th className="p-2 font-normal">Before</th><th className="p-2 font-normal">After</th><th className="p-2 font-normal">Change</th></tr></thead>
            <tbody className="mono">
              {([
                ['Dropped', a.summary.droppedPercent, b.summary.droppedPercent, '%'],
                ['p95', a.summary.p95LatencyMs, b.summary.p95LatencyMs, ' ms'],
              ] as const).map(([label, before, after, unit]) => (
                <tr key={label} className="border-t border-line-soft">
                  <th className="p-2 font-sans font-normal">{label}</th>
                  <td className="p-2">{before.toFixed(1)}{unit}</td>
                  <td className="p-2">{after.toFixed(1)}{unit}</td>
                  <td className={`p-2 ${after < before - 0.05 ? 'text-ok' : after > before + 0.05 ? 'text-bad' : ''}`}>{after > before ? '+' : ''}{(after - before).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {a && b && (
          <>
            <dl className="small mt-2 grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-1">
              <dt className="text-slate-400">Bottleneck</dt>
              <dd>{nodeName(a.summary.bottleneckNodeId)}</dd>
              <dd>{nodeName(b.summary.bottleneckNodeId)}</dd>
              <dt className="text-slate-400">Peak use</dt>
              <dd className="mono">{peak(a)}%</dd>
              <dd className="mono">{peak(b)}%</dd>
              <dt className="text-slate-400">Version</dt>
              <dd className="mono">{a.versionNumber ? `v${a.versionNumber}` : '–'}</dd>
              <dd className="mono">{b.versionNumber ? `v${b.versionNumber}` : '–'}</dd>
            </dl>
            <p className="small mt-2 text-bone-100">{verdictLine(a, b)}</p>
          </>
        )}
        {runs.length === 0 && !error && <p className="small mt-2">Finished runs appear here.</p>}
        {runs.length > 1 && !(a && b) && <p className="small mt-1 text-slate-400">Tick two runs to compare them.</p>}
        <ul className="mt-1">
          {runs.map((r) => (
            <li key={r.id} className="flex items-center gap-2 border-b border-line-soft py-2 last:border-0">
              <input type="checkbox" aria-label={`Compare run from ${when(r.createdAt)}`} checked={compare.includes(r.id)} className="accent-[var(--bone-100)]"
                onChange={(e) => setCompare(e.target.checked ? [...compare.slice(-1), r.id] : compare.filter((i) => i !== r.id))} />
              <span className={`h-1.5 w-1.5 flex-none rounded-full ${DOT[r.summary.verdict]}`} />
              <span className="min-w-0 flex-1">
                <span className="small block capitalize text-bone-100">{r.summary.verdict}<span className="mono ml-2 text-[12px] text-slate-400">{r.summary.droppedPercent.toFixed(1)}% dropped</span></span>
                <span className="block text-[12px] leading-4 text-slate-400">{when(r.createdAt)}{r.versionNumber ? `, v${r.versionNumber}` : ''}</span>
              </span>
              <button className={`btn btn-ghost !h-7 !px-2 ${r.isPinned ? '!text-bone-50' : '!text-slate-400'}`} aria-pressed={r.isPinned}
                onClick={() => repo.pinRun(designId, r.id, !r.isPinned).then(load).catch((e) => toast(messageOf(e)))}>
                {r.isPinned ? 'Pinned' : 'Pin'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
