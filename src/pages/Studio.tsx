import { StackyDock, StackyStart } from '../features/stacky/Stacky';
import { Loader } from '../app/Loader';
/** The canvas workspace: playground, your designs, presets and shared links. */
import { ReactFlowProvider } from '@xyflow/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ExportDialog } from '../app/ExportDialog';
import { copyLink, ShareDialog } from '../app/ShareDialog';
import { AskName, EmptyRack, TopBar } from '../app/ui';
import { Canvas } from '../features/canvas/Canvas';
import { Avatars } from '../features/canvas/Collaborators';
import { newNode } from '../features/canvas/catalog';
import { Library } from '../features/canvas/Library';
import { useCanvas } from '../features/canvas/store';
import { Toolbar } from '../features/canvas/Toolbar';
import { useShortcuts } from '../features/canvas/useShortcuts';
import { CoachPanel } from '../features/panels/CoachPanel';
import { HistoryPanel } from '../features/panels/HistoryPanel';
import { MetricsPanel } from '../features/panels/MetricsPanel';
import { MyScenarios } from '../features/panels/ScenarioBuilder';
import { Timeline } from '../features/panels/Timeline';
import { ScenarioList, TrafficPanel } from '../features/panels/TrafficPanel';
import { choices, DISCLAIMER, globalChoices, presetBySlug } from '../features/presets/catalog';
import { DEFAULT_TRAFFIC, sim, useSim, type ScenarioChoice } from '../features/simulation/store';
import { api, messageOf } from '../lib/api';
import { useAuth } from '../lib/auth';
import { runShared, startLive, useLive, type Role } from '../lib/live';
import { isLocal, parseGraph, pending, repo, type Design } from '../lib/repo';
import { startAutosave, useSave, type Autosave } from '../lib/save';
import { toast, useErrorToast } from '../lib/toast';
import { useUi } from '../lib/ui';
import { emptyGraph, type GraphNode } from '../shared/graph';

export type Mode = 'playground' | 'own' | 'preset' | 'shared';

interface Meta {
  title: string;
  id: string | null;
  isPublic?: boolean;
  description?: string;
  learnNotes?: string[];
  scenarios: ScenarioChoice[];
  /** Your access to a saved design. */
  role?: Role;
  canRename?: boolean;
  workspaceId?: string | null;
  /** The live design behind a public share link. */
  liveId?: string;
}

/** Browser designs autosave; server designs are saved by their live session. */
function startSaving(design: Design): Autosave {
  if (isLocal(design.id)) return startAutosave(design.id);
  return startLive(design.id, design.graph, design.revision);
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
  useErrorToast(problem);
  /** The problem is a failed load worth retrying, not a design that is not there. */
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState('Traffic');
  const [dialog, setDialog] = useState<'version' | 'rename' | 'share' | 'export' | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [banner, setBanner] = useState(true);
  const [reload, setReload] = useState(0);
  const [showLibrary, setShowLibrary] = useState(true);
  const [showPanel, setShowPanel] = useState(true);
  const wide = useWide();
  const detail = useUi((s) => s.detail);
  const autosave = useRef<Autosave | null>(null);
  const loaded = useRef<string | null>(null);
  const saveStatus = useSave((s) => s.status);
  const liveRole = useLive((s) => s.role);
  const lost = useLive((s) => s.lost);
  useErrorToast(lost);
  useErrorToast(useSim((s) => (s.status === 'error' ? s.error : null)));
  const sharedRun = useLive((s) => s.run);
  const scenariosChanged = useLive((s) => s.scenariosChanged);
  const [mine, setMine] = useState<ScenarioChoice[]>([]);
  const result = useSim((s) => s.result);
  const simStatus = useSim((s) => s.status);
  const scenario = useSim((s) => s.scenario);
  const error = useSim((s) => s.error);

  useShortcuts();

  const designId = meta?.id ?? null;
  const fixed = mode === 'preset' || mode === 'shared';
  // The owner can change what you may do while you are here, so the live role wins.
  const role = liveRole ?? meta?.role ?? 'owner';
  const viewing = fixed || role === 'viewer';
  const owner = !viewing && role === 'owner';
  const canRename = owner || (!viewing && !!meta?.canRename);
  // Where "back" goes: the workspace holding this design, or the list it was shared into.
  const home = meta?.workspaceId ?? (role === 'owner' ? 'mine' : 'shared');

  // Load whatever the address points at.
  useEffect(() => {
    if (!ready) return;
    const key = `${mode}:${routeId ?? slug ?? ''}:${reload}:${mode === 'preset' && detail}`;
    // A new draft that has just been saved keeps the canvas it already has.
    if (loaded.current === key) return;
    loaded.current = key;
    let gone = false;
    autosave.current?.stop();
    autosave.current = null;
    sim.reset();
    useSim.setState({ scenario: null, traffic: DEFAULT_TRAFFIC });
    useCanvas.getState().load(emptyGraph(), fixed);
    setMeta(null);
    setProblem(null);
    setFailed(false);
    setBanner(true);
    setTab(mode === 'preset' ? 'Scenarios' : 'Traffic');

    (async () => {
      if (mode === 'playground') {
        setMeta({ title: 'Untitled design', id: null, workspaceId: params.get('ws'), scenarios: globalChoices });
        return;
      }
      if (mode === 'preset') {
        const p = presetBySlug(slug!, detail);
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
        setMeta({ title: a.title, id: null, liveId: a.id, description: a.sharedBy ? `Shared by ${a.sharedBy}` : 'Shared design', scenarios: own.length ? own : globalChoices });
        return;
      }
      const design = await repo.open(routeId!).catch((e) => {
        if (e.status === 404) return null;
        throw e;
      });
      if (gone) return;
      if (!design) {
        return setProblem('That design is not here. It may have been deleted, or it is private. Ask the owner to share it with you.');
      }
      const canEdit = design.role !== 'viewer';
      let graph = design.graph;
      let unsaved = false;
      if (!isLocal(design.id) && canEdit) {
        // The recovery copy is a bonus: blocked browser storage must not stop the design opening.
        const kept = await pending.get(design.id).catch(() => undefined);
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
      useCanvas.getState().load(graph, !canEdit);
      useCanvas.setState({ shared: !isLocal(design.id) });
      setMeta({
        title: design.title, id: design.id, isPublic: design.isPublic, role: design.role, canRename: design.canRename, workspaceId: design.workspaceId, scenarios: globalChoices,
        description: design.role === 'owner' ? undefined : `${design.ownerName ?? 'Someone'}’s design, you can ${canEdit ? 'edit' : 'view'}`,
      });
      autosave.current = startSaving(design);
      if (unsaved) useCanvas.setState((s) => ({ version: s.version + 1 }));
    })().catch((e) => {
      if (!gone) setFailed(e.status !== 404);
      if (!gone) setProblem(mode === 'shared' && e.status === 404 ? 'This link is no longer shared.' : messageOf(e));
    });
    return () => {
      // Only a load that is still in flight is abandoned.
      gone = true;
    };
  }, [mode, routeId, slug, ready, reload, mode === 'preset' && detail]);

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
      .create('Untitled design', useCanvas.getState().graph, null, meta.workspaceId)
      .then(async (id) => {
        const design = await repo.open(id);
        if (!design) return;
        loaded.current = `own:${id}:${reload}`;
        useCanvas.setState({ shared: !isLocal(id) });
        autosave.current = startSaving(design);
        useCanvas.setState((s) => ({ version: s.version + 1 }));
        setMeta((m) => m && { ...m, id, title: design?.title ?? m.title });
        navigate(`/a/${id}`, { replace: true });
      })
      .catch((e) => toast(`Not saved yet. ${messageOf(e)}`, 'error'))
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
    })().catch((e) => toast(`This run was not saved. ${messageOf(e)}`, 'error'));
  }, [result?.runId]);

  const saveVersion = useCallback(() => setDialog('version'), []);

  // Someone added, changed or removed a scenario, or a design was just opened.
  useEffect(() => {
    if (!designId) return setMine([]);
    let gone = false;
    repo.scenarios(designId).then((list) => {
      if (gone) return;
      setMine(list);
      // Keep the chosen one in step with what a collaborator saved.
      const chosen = useSim.getState().scenario;
      const fresh = list.find((s) => s.id === chosen?.id);
      if (fresh && JSON.stringify(fresh) !== JSON.stringify(chosen)) useSim.getState().chooseScenario(fresh);
    }, (e) => toast(`Your scenarios could not be loaded. ${messageOf(e)}`, 'error'));
    return () => {
      gone = true;
    };
  }, [designId, scenariosChanged]);

  async function saveScenario(scenario: ScenarioChoice) {
    const saved = await repo.saveScenario(designId!, scenario);
    setMine((all) => (all.some((s) => s.id === saved.id) ? all.map((s) => (s.id === saved.id ? saved : s)) : [...all, saved]));
    return saved;
  }
  async function deleteScenario(id: string) {
    await repo.deleteScenario(designId!, id);
    setMine((all) => all.filter((s) => s.id !== id));
  }

  async function fork() {
    if (!meta) return;
    // Presets are open to everyone, but keeping a copy needs an account.
    if (!user) return navigate('/login', { state: { from: location.pathname } });
    try {
      const id = await repo.create(mode === 'preset' ? `${meta.title} (my copy)` : meta.title, useCanvas.getState().graph);
      toast('Forked. This copy is yours to change.');
      navigate(`/a/${id}`);
    } catch (e) {
      toast(messageOf(e), 'error');
    }
  }

  if (problem) {
    return (
      <div className="flex min-h-full flex-col">
        <TopBar />
        <div className="m-auto max-w-sm px-4 text-center">
          <h1 className="h3">{failed ? 'This design could not be opened' : 'Not found'}</h1>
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
      <TopBar docked beforeNav={!fixed && (
        <Link to={`/workspace/${home}`} className="btn btn-ghost !h-8 flex-none !px-2" title="Back to workspace" aria-label="Back to workspace">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </Link>
      )}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <FileName title={meta?.title} onRename={designId && canRename ? () => setDialog('rename') : undefined} />
          {meta?.description && <span className="small truncate text-slate-400 max-lg:hidden">{meta.description}</span>}
          {meta && (viewing || role !== 'owner') && <button className="btn btn-primary !h-8 flex-none" onClick={fork}>{mode === 'preset' ? 'Fork to my workspace' : 'Fork'}</button>}
          {meta?.liveId && <Link className="btn btn-ghost !h-8 flex-none" to={`/a/${meta.liveId}`}>Open live</Link>}
          <Avatars />
          {!fixed && designId && (
            <span className="flex flex-none gap-1 max-md:hidden">
              {!isLocal(designId) && (owner
                ? <button className="btn btn-secondary !h-8" onClick={() => setDialog('share')}>Share</button>
                : <button className="btn btn-ghost !h-8" onClick={() => copyLink(designId)}>Copy link</button>)}
              <button className="btn btn-ghost !h-8" onClick={() => setDialog('export')}>Export</button>
              <Link className="btn btn-ghost !h-8" to={meta?.workspaceId ? `/playground?new&ws=${meta.workspaceId}` : '/playground?new'}>New</Link>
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

      {lost && <div className="small border-b border-line-soft bg-ink-850 px-5 py-2 text-bad" role="alert">{lost}</div>}
      {sharedRun && (
        <div className="small flex items-center gap-3 border-b border-line-soft bg-ink-850 px-5 py-2" role="status">
          <p className="min-w-0 flex-1 truncate"><span className="text-bone-100">{sharedRun.by}</span> ran {sharedRun.title}.</p>
          <button className="btn btn-primary !h-7" onClick={() => runShared(sharedRun)}>Run it here too</button>
          <button className="close-btn" aria-label="Dismiss" onClick={() => useLive.setState({ run: null })} />
        </div>
      )}

      <div className="flex min-h-0 flex-1 max-md:flex-col">
        {!viewing && (
          <div className="panel-slot max-md:hidden" style={{ width: showLibrary ? (wide ? 232 : 56) : 0 }} inert={!showLibrary}>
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
              {meta && <EmptyHint stacky={viewing ? undefined : <StackyStart target={{ designId: meta.id, workspaceId: meta.workspaceId }} />} />}
              {meta && !viewing && <StackyDock target={{ designId: meta.id, workspaceId: meta.workspaceId }} />}
              {!meta && !problem && <Loader fill label="Opening the design…" />}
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
            {current === 'Traffic' && (
              <TrafficPanel scenarios={mode === 'preset' ? undefined : meta?.scenarios}
                mine={fixed ? undefined : designId
                  ? <MyScenarios scenarios={mine} canEdit={!viewing} onSave={saveScenario} onDelete={deleteScenario} />
                  : <p className="small text-slate-400">Add a component, then you can create your own scenarios.</p>} />
            )}
            {current === 'Scenarios' && meta && <><ScenarioList scenarios={meta.scenarios} /><p className="label mb-2 mt-6">On any design</p><ScenarioList scenarios={globalChoices} /></>}
            {current === 'Metrics' && <MetricsPanel />}
            {current === 'Coach' && <CoachPanel designId={viewing ? null : designId} />}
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
              toast(messageOf(e), 'error');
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
            } catch (e) {
              toast(messageOf(e), 'error');
            }
          }} />
      )}
      {dialog === 'share' && designId && <ShareDialog id={designId} onClose={() => setDialog(null)} />}
      {dialog === 'export' && meta && <ExportDialog title={meta.title} graph={useCanvas.getState().graph} onClose={() => setDialog(null)} />}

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
      <button className="close-btn" aria-label="Dismiss" onClick={onClose} />
    </div>
  );
}

/** A first system that already works, to take apart and learn from. */
function addStarter() {
  const nodes = (['users', 'loadBalancer', 'appService', 'sqlDb'] as const).reduce<GraphNode[]>((all, kind, i) => [...all, newNode(kind, i * 200, 0, all)], []);
  useCanvas.getState().edit((g) => ({ ...g, nodes, edges: nodes.slice(1).map((n, i) => ({ id: `${nodes[i]!.id}-${n.id}`, source: nodes[i]!.id, target: n.id })) }));
  useCanvas.setState((s) => ({ loads: s.loads + 1 }));
}

function EmptyHint({ stacky }: { stacky?: React.ReactNode }) {
  const empty = useCanvas((s) => s.graph.nodes.length === 0);
  if (!empty) return null;
  return (
    <div className="empty-hint pointer-events-none absolute inset-0 grid place-items-center px-6 text-center">
      <div>
        <EmptyRack />
        <p className="h3">{stacky ? 'Tell Stacky what you want to build' : 'Start with a Users node'}</p>
        <p className="mt-1">{stacky ? 'Or drag a Users node from the left, add a service, and connect them.' : 'Drag it from the left, add a service, and connect them. Then press Run.'}</p>
        {stacky && <div className="mt-4 flex justify-center">{stacky}</div>}
        <div className="pointer-events-auto mt-4 flex flex-wrap justify-center gap-2">
          <button className="btn btn-primary" onClick={addStarter}>Start with an example</button>
          <Link to="/explore" className="btn btn-secondary">Open a preset instead</Link>
        </div>
      </div>
    </div>
  );
}

const FILE_ICON = 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6';
const PENCIL_ICON = 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3';

/** The design's name, drawn as a file (page icon, its own field) so it does not read as a page heading. */
function FileName({ title, onRename }: { title?: string; onRename?: () => void }) {
  const icon = (d: string, className: string) => (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={d} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
  const name = <>{icon(FILE_ICON, 'flex-none text-slate-400')}<span className="truncate">{title ?? 'Loading…'}</span></>;
  return (
    <h1 className="flex min-w-0">
      {onRename
        ? <button className="file-name" title="File name. Click to rename" aria-label={`File: ${title ?? ''}. Rename`} onClick={onRename}>{name}{icon(PENCIL_ICON, 'file-name-edit')}</button>
        : <span className="file-name" title="File name">{name}</span>}
    </h1>
  );
}
