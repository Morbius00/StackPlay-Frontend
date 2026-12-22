/** The canvas workspace: playground, your designs, presets and shared links. */
import { ReactFlowProvider } from '@xyflow/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ExportDialog } from '../app/ExportDialog';
import { AskName, Dialog, EmptyRack, TopBar } from '../app/ui';
import { Canvas } from '../features/canvas/Canvas';
import { newNode } from '../features/canvas/catalog';
import { Library } from '../features/canvas/Library';
import { useCanvas } from '../features/canvas/store';
import { Toolbar } from '../features/canvas/Toolbar';
import { useShortcuts } from '../features/canvas/useShortcuts';
import { CoachPanel } from '../features/panels/CoachPanel';
import { HistoryPanel } from '../features/panels/HistoryPanel';
import { MetricsPanel } from '../features/panels/MetricsPanel';
import { Timeline } from '../features/panels/Timeline';
import { ScenarioList, TrafficPanel } from '../features/panels/TrafficPanel';
import { choices, DISCLAIMER, globalChoices, presetBySlug } from '../features/presets/catalog';
import { DEFAULT_TRAFFIC, sim, useSim, type ScenarioChoice } from '../features/simulation/store';
import { api, messageOf } from '../lib/api';
import { useAuth } from '../lib/auth';
import { isLocal, parseGraph, pending, repo } from '../lib/repo';
import { startAutosave, useSave, type Autosave } from '../lib/save';
import { toast } from '../lib/toast';
import { emptyGraph, type GraphNode } from '../shared/graph';

export type Mode = 'playground' | 'own' | 'preset' | 'shared';

const LAST = 'stackplay:last';

interface Meta {
  title: string;
  id: string | null;
  isPublic?: boolean;
  description?: string;
  learnNotes?: string[];
  scenarios: ScenarioChoice[];
}

export default function Studio({ mode }: { mode: Mode }) {
  return (
    <ReactFlowProvider>
      <StudioView mode={mode} />
    </ReactFlowProvider>
  );
}

function StudioView({ mode }: { mode: Mode }) {
  const { id: routeId, slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState('Traffic');
  const [dialog, setDialog] = useState<'version' | 'rename' | 'share' | 'export' | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [banner, setBanner] = useState(true);
  const [reload, setReload] = useState(0);
  const [showLibrary, setShowLibrary] = useState(true);
  const [showPanel, setShowPanel] = useState(true);
  const wide = useWide();
  const autosave = useRef<Autosave | null>(null);
  const loaded = useRef<string | null>(null);
  const saveStatus = useSave((s) => s.status);
  const conflict = useSave((s) => s.conflict);
  const result = useSim((s) => s.result);
  const simStatus = useSim((s) => s.status);
  const scenario = useSim((s) => s.scenario);
  const error = useSim((s) => s.error);

  useShortcuts();

  const designId = meta?.id ?? null;
  const viewing = mode === 'preset' || mode === 'shared';

  // Load whatever the address points at.
  useEffect(() => {
    if (!ready) return;
    const key = `${mode}:${routeId ?? slug ?? ''}:${reload}`;
    // A new draft that has just been saved keeps the canvas it already has.
    if (loaded.current === key) return;
    loaded.current = key;
    let gone = false;
    autosave.current?.stop();
    autosave.current = null;
    sim.reset();
    useSim.setState({ scenario: null, traffic: DEFAULT_TRAFFIC });
    useCanvas.getState().load(emptyGraph(), viewing);
    setMeta(null);
    setProblem(null);
    setBanner(true);
    setTab(mode === 'preset' ? 'Scenarios' : 'Traffic');

    (async () => {
      if (mode === 'playground') {
        const last = localStorage.getItem(LAST);
        if (last && !params.has('new')) return navigate(`/a/${last}`, { replace: true });
        setMeta({ title: 'Untitled design', id: null, scenarios: globalChoices });
        return;
      }
      if (mode === 'preset') {
        const p = presetBySlug(slug!);
        if (!p) return setProblem('There is no preset with that name.');
        useCanvas.getState().load(p.graph, true);
        setMeta({ title: p.title, id: null, description: p.description, learnNotes: p.learnNotes, scenarios: choices(p.scenarios) });
        return;
      }
      if (mode === 'shared') {
        const { architecture: a, scenarios } = await api(`/s/${encodeURIComponent(slug!)}`);
        if (gone) return;
        useCanvas.getState().load(parseGraph(a.graph), true);
        const own = (scenarios ?? []).map((s: any): ScenarioChoice => ({ id: s.id, title: s.title, story: s.story ?? '', question: s.question ?? '', config: { traffic: s.traffic, failures: s.failures ?? [], seed: s.seed ?? 1 } }));
        setMeta({ title: a.title, id: null, description: a.sharedBy ? `Shared by ${a.sharedBy.displayName ?? a.sharedBy}` : 'Shared design', scenarios: own.length ? own : globalChoices });
        return;
      }
      const design = await repo.open(routeId!);
      if (gone) return;
      if (!design) {
        if (localStorage.getItem(LAST) === routeId) {
          localStorage.removeItem(LAST);
          return navigate('/playground', { replace: true });
        }
        return setProblem('That design is not here. It may have been deleted, or it belongs to another account.');
      }
      let graph = design.graph;
      let unsaved = false;
      if (!isLocal(design.id)) {
        const kept = await pending.get(design.id);
        if (kept && kept.baseRevision === design.revision) {
          graph = kept.graph;
          unsaved = true;
        } else if (kept) {
          await repo.create(`${design.title} (unsaved changes)`, kept.graph);
          await pending.clear(design.id);
          toast('A newer copy was on the server. Your unsaved changes are in a separate design.');
        }
      }
      if (gone) return;
      useCanvas.getState().load(graph);
      setMeta({ title: design.title, id: design.id, isPublic: design.isPublic, scenarios: globalChoices });
      localStorage.setItem(LAST, design.id);
      autosave.current = startAutosave(design.id, design.revision);
      if (unsaved) useCanvas.setState((s) => ({ version: s.version + 1 }));
    })().catch((e) => {
      if (!gone) setProblem(mode === 'shared' && e.status === 404 ? 'This link is no longer shared.' : messageOf(e));
    });
    return () => {
      // Only a load that is still in flight is abandoned.
      gone = true;
    };
  }, [mode, routeId, slug, ready, reload]);

  useEffect(() => () => {
    autosave.current?.stop();
    autosave.current = null;
    loaded.current = null;
    sim.reset();
  }, []);

  // The first change to a new draft turns it into a saved design.
  const creating = useRef(false);
  const version = useCanvas((s) => s.version);
  useEffect(() => {
    if (mode !== 'playground' || !version || creating.current || !meta || meta.id) return;
    creating.current = true;
    repo
      .create('Untitled design', useCanvas.getState().graph)
      .then(async (id) => {
        const design = await repo.open(id);
        loaded.current = `own:${id}:${reload}`;
        localStorage.setItem(LAST, id);
        autosave.current = startAutosave(id, design?.revision ?? 1);
        useCanvas.setState((s) => ({ version: s.version + 1 }));
        setMeta((m) => m && { ...m, id, title: design?.title ?? m.title });
        navigate(`/a/${id}`, { replace: true });
      })
      .catch((e) => toast(`Not saved yet. ${messageOf(e)}`))
      .finally(() => (creating.current = false));
  }, [version, mode, meta]);

  // A finished run opens the coach and is kept in history.
  useEffect(() => {
    if (!result) return;
    setTab('Coach');
    if (!designId || viewing) return;
    (async () => {
      await autosave.current?.flush();
      await repo.addRun(designId, result.graph, result.summary, result.scenario, result.scenarioId);
      setRefresh((n) => n + 1);
    })().catch((e) => toast(`This run was not saved. ${messageOf(e)}`));
  }, [result?.runId]);

  const saveVersion = useCallback(() => setDialog('version'), []);

  async function fork() {
    if (!meta) return;
    if (mode === 'shared' && !user) return navigate('/login', { state: { from: location.pathname } });
    try {
      const id = await repo.create(mode === 'preset' ? `${meta.title} (my copy)` : meta.title, useCanvas.getState().graph);
      toast('Forked. This copy is yours to change.');
      navigate(`/a/${id}`);
    } catch (e) {
      toast(messageOf(e));
    }
  }

  if (problem) {
    return (
      <div className="flex min-h-full flex-col">
        <TopBar />
        <div className="m-auto max-w-sm px-4 text-center">
          <h1 className="h3">Not found</h1>
          <p className="mt-2">{problem}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button className="btn btn-secondary" onClick={() => setReload(reload + 1)}>Try again</button>
            <Link className="btn btn-primary" to="/explore">Explore presets</Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs = [
    ...(mode === 'preset' ? ['Scenarios'] : []),
    'Traffic', 'Metrics', 'Coach',
    ...(mode === 'preset' ? ['Learn'] : []),
    ...(!viewing ? ['History'] : []),
  ];
  const current = tabs.includes(tab) ? tab : tabs[0]!;

  return (
    <div className="flex h-full flex-col max-md:h-auto">
      <TopBar docked>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {designId && !viewing ? (
            <button className="truncate text-[15px] text-bone-100 hover:underline hover:underline-offset-4" title="Rename" onClick={() => setDialog('rename')}>{meta?.title}</button>
          ) : (
            <h1 className="truncate text-[15px]">{meta?.title ?? 'Loading…'}</h1>
          )}
          {meta?.description && <span className="small truncate text-slate-400 max-lg:hidden">{meta.description}</span>}
          {viewing && meta && <button className="btn btn-primary !h-8 flex-none" onClick={fork}>{mode === 'preset' ? 'Fork to my workspace' : 'Fork'}</button>}
          {!viewing && designId && (
            <span className="flex flex-none gap-1 max-md:hidden">
              {!isLocal(designId) && <button className="btn btn-ghost !h-8" onClick={() => setDialog('share')}>Share</button>}
              <button className="btn btn-ghost !h-8" onClick={() => setDialog('export')}>Export</button>
              <Link className="btn btn-ghost !h-8" to="/playground?new">New</Link>
            </span>
          )}
        </div>
      </TopBar>

      {banner && mode === 'shared' && <Banner onClose={() => setBanner(false)}>Shared by name. Run it, or fork it to build on it.</Banner>}
      {banner && mode === 'preset' && (
        <Banner onClose={() => setBanner(false)}>
          {scenario ? <><span className="text-bone-100">{scenario.story}</span> {scenario.question}</> : <>{DISCLAIMER} Pick a scenario, predict what breaks, then press Run.</>}
        </Banner>
      )}

      <div className="flex min-h-0 flex-1 max-md:flex-col">
        {!viewing && (
          <div className="panel-slot max-md:hidden" style={{ width: showLibrary ? (wide ? 264 : 76) : 0 }} inert={!showLibrary}>
            <Library />
          </div>
        )}
        <main className="relative flex min-w-0 flex-1 flex-col max-md:h-[62vh] max-md:flex-none">
          <div className="relative min-h-0 flex-1">
            {!viewing && (
              <button className="edge-tab left-0 rounded-r-md !border-l-0 max-md:hidden" aria-label={showLibrary ? 'Hide components' : 'Show components'} aria-expanded={showLibrary} onClick={() => setShowLibrary(!showLibrary)}>{showLibrary ? '‹' : '›'}</button>
            )}
            <button className="edge-tab right-0 rounded-l-md !border-r-0 max-md:hidden" aria-label={showPanel ? 'Hide panel' : 'Show panel'} aria-expanded={showPanel} onClick={() => setShowPanel(!showPanel)}>{showPanel ? '›' : '‹'}</button>
            <Canvas>
              <Toolbar status={!viewing && designId ? saveStatus : undefined} onSaveVersion={!viewing && designId ? saveVersion : undefined} />
              <EmptyHint />
              {simStatus === 'error' && (
                <div className="surface absolute left-1/2 top-1/2 z-20 w-72 -translate-x-1/2 -translate-y-1/2 p-4 text-center" role="alert">
                  <p className="text-bone-100">The simulation stopped</p>
                  <p className="small mt-1">{error}</p>
                  <button className="btn btn-primary mt-3" onClick={() => { sim.reset(); sim.start(useCanvas.getState().graph); }}>Retry</button>
                </div>
              )}
            </Canvas>
          </div>
          <Timeline />
        </main>

        <div className="panel-slot max-md:!w-full" style={{ width: showPanel ? (wide ? 360 : 300) : 0 }} inert={!showPanel && wide}>
        <aside className="flex min-h-0 w-[360px] flex-none flex-col border-l border-line-soft bg-ink-850 max-lg:w-[300px] max-md:w-full" aria-label="Panel">
          <div className="flex gap-5 border-b border-line-soft px-4" role="tablist">
            {tabs.map((t) => <button key={t} role="tab" aria-selected={current === t} className="tab" onClick={() => setTab(t)}>{t}</button>)}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
            {current === 'Traffic' && <TrafficPanel scenarios={mode === 'preset' ? undefined : meta?.scenarios} />}
            {current === 'Scenarios' && meta && <><ScenarioList scenarios={meta.scenarios} /><p className="label mb-2 mt-6">On any design</p><ScenarioList scenarios={globalChoices} /></>}
            {current === 'Metrics' && <MetricsPanel />}
            {current === 'Coach' && <CoachPanel designId={designId} />}
            {current === 'Learn' && (
              <>
                <ul className="space-y-3">{meta?.learnNotes?.map((n) => <li key={n} className="border-b border-line-soft pb-3 last:border-0">{n}</li>)}</ul>
                <p className="small mt-4 text-slate-400">{DISCLAIMER}</p>
              </>
            )}
            {current === 'History' && (designId ? <HistoryPanel designId={designId} refresh={refresh} onSaveVersion={saveVersion} onBeforeRestore={async () => {
              await autosave.current?.flush();
              await repo.saveVersion(designId, 'Before restore');
            }} /> : <p className="small">History starts once you add your first component.</p>)}
          </div>
        </aside>
        </div>
      </div>

      {dialog === 'version' && designId && (
        <AskName title="Name this version" initial="Before changes" action="Save version" onClose={() => setDialog(null)}
          onDone={async (label) => {
            setDialog(null);
            try {
              await autosave.current?.flush();
              await repo.saveVersion(designId, label);
              setRefresh((n) => n + 1);
              toast('Version saved.');
            } catch (e) {
              toast(messageOf(e));
            }
          }} />
      )}
      {dialog === 'rename' && designId && (
        <AskName title="Rename design" initial={meta?.title} action="Rename" onClose={() => setDialog(null)}
          onDone={async (title) => {
            setDialog(null);
            try {
              await autosave.current?.flush();
              await repo.patch(designId, { title });
              setMeta((m) => m && { ...m, title });
              // A rename moves the server revision on, so start saving from the new one.
              if (!isLocal(designId)) setReload((n) => n + 1);
            } catch (e) {
              toast(messageOf(e));
            }
          }} />
      )}
      {dialog === 'share' && designId && <ShareDialog id={designId} onClose={() => setDialog(null)} />}
      {dialog === 'export' && meta && <ExportDialog title={meta.title} graph={useCanvas.getState().graph} onClose={() => setDialog(null)} />}

      {conflict && designId && (
        <Dialog title="This design changed somewhere else" onClose={() => {}}>
          <p>Another tab or device saved a newer copy. Reload it, or keep yours as a separate design.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={async () => { await pending.clear(designId); autosave.current?.stop(); useSave.setState({ conflict: false }); await pending.clear(designId); setReload((n) => n + 1); }}>Reload</button>
            <button className="btn btn-primary" onClick={async () => {
              try {
                const id = await repo.create(`${meta?.title} (copy)`, useCanvas.getState().graph);
                await pending.clear(designId);
                useSave.setState({ conflict: false });
                navigate(`/a/${id}`);
              } catch (e) {
                toast(messageOf(e));
              }
            }}>Save as copy</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** True from 1024 px, where the panels have their full widths. */
function useWide() {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const query = matchMedia('(min-width: 1024px)');
    const change = () => setWide(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return wide;
}

function Banner({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="small flex items-center gap-3 border-b border-line-soft bg-ink-850 px-5 py-2">
      <p className="min-w-0 flex-1">{children}</p>
      <button className="btn btn-ghost btn-icon !h-6 !w-6" aria-label="Dismiss" onClick={onClose}>×</button>
    </div>
  );
}

/** A first system that already works, to take apart and learn from. */
function addStarter() {
  const nodes = (['users', 'loadBalancer', 'appService', 'sqlDb'] as const).reduce<GraphNode[]>((all, kind, i) => [...all, newNode(kind, i * 200, 0, all)], []);
  useCanvas.getState().edit((g) => ({ ...g, nodes, edges: nodes.slice(1).map((n, i) => ({ id: `${nodes[i]!.id}-${n.id}`, source: nodes[i]!.id, target: n.id })) }));
  useCanvas.setState((s) => ({ loads: s.loads + 1 }));
}

function EmptyHint() {
  const empty = useCanvas((s) => s.graph.nodes.length === 0);
  if (!empty) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center">
      <div>
        <EmptyRack />
        <p className="h3">Start with a Users node</p>
        <p className="mt-1">Drag it from the left, add a service, and connect them. Then press Run.</p>
        <div className="pointer-events-auto mt-4 flex flex-wrap justify-center gap-2">
          <button className="btn btn-primary" onClick={addStarter}>Start with an example</button>
          <Link to="/explore" className="btn btn-secondary">Open a preset instead</Link>
        </div>
      </div>
    </div>
  );
}

function ShareDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/architectures/${id}/share`, { method: 'POST' })
      .then((r) => setLink(`${location.origin}/s/${r.slug}`))
      .catch((e) => setError(messageOf(e)));
  }, [id]);
  return (
    <Dialog title="Share this design" onClose={onClose}>
      <p>Anyone with this link can view and run it. They cannot change yours.</p>
      {error ? <p className="small mt-3 text-bad" role="alert">{error}</p> : <input className="input mono mt-3" readOnly aria-label="Share link" value={link || 'Creating link…'} onFocus={(e) => e.target.select()} />}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn btn-danger" disabled={!link} onClick={async () => { try { await api(`/architectures/${id}/share`, { method: 'DELETE' }); toast('Sharing turned off.'); onClose(); } catch (e) { setError(messageOf(e)); } }}>Stop sharing</button>
        <button className="btn btn-primary" disabled={!link} onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied.'), () => toast('Select the link and copy it.'))}>Copy link</button>
      </div>
    </Dialog>
  );
}


