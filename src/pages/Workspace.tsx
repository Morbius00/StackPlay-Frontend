import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Thumbnail } from '../app/Thumbnail';
import { AskName, Dialog, EmptyRack, TopBar } from '../app/ui';
import { api, messageOf } from '../lib/api';
import { useAuth } from '../lib/auth';
import { isLocal, repo, type DesignMeta, type Folder, type Trashed } from '../lib/repo';
import { toast } from '../lib/toast';
import { ExportDialog } from '../app/ExportDialog';
import type { Graph } from '../shared/graph';

type Data = Awaited<ReturnType<typeof repo.list>>;
const TABS = ['All', 'Starred', 'Recent', 'Trash'] as const;
const DOT = { healthy: 'bg-ok', degraded: 'bg-warn', failed: 'bg-bad' } as const;
const DRAG = 'application/stackplay-item';
const edited = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

type Ask =
  | { type: 'newFolder'; parentId: string | null }
  | { type: 'renameFolder'; folder: Folder }
  | { type: 'rename'; design: DesignMeta }
  | { type: 'move'; design: DesignMeta }
  | { type: 'confirm'; title: string; text: string; action: string; run: () => Promise<unknown> };

export default function Workspace() {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const navigate = useNavigate();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<{ title: string; graph: Graph } | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('All');
  const [folder, setFolder] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [list, setList] = useState(() => localStorage.getItem('stackplay:view') === 'list');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    repo.list().then((d) => { setData(d); setError(''); }).catch((e) => setError(messageOf(e)));
  }, []);
  useEffect(() => {
    if (ready) load();
  }, [ready, user?.id, load]);
  useEffect(() => {
    const close = () => setMenu(null);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('click', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', key);
    };
  }, []);

  /** Every change goes through here: do it, reload, and say what went wrong if it did. */
  const act = async (work: () => Promise<unknown>, done?: string) => {
    setAsk(null);
    try {
      await work();
      if (done) toast(done);
    } catch (e) {
      toast(messageOf(e));
    }
    load();
  };

  const folders = data?.folders ?? [];
  const path: Folder[] = [];
  for (let f = folders.find((x) => x.id === folder); f; f = folders.find((x) => x.id === f!.parentId)) path.unshift(f);

  const q = query.trim().toLowerCase();
  const shown = (data?.designs ?? [])
    .filter((d) => (q ? d.title.toLowerCase().includes(q) : tab !== 'All' || d.folderId === folder))
    .filter((d) => tab !== 'Starred' || d.isStarred)
    .sort((a, b) => (tab === 'Recent' ? (b.lastOpenedAt ?? b.updatedAt).localeCompare(a.lastOpenedAt ?? a.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)))
    .slice(0, tab === 'Recent' ? 12 : undefined);
  const childFolders = tab === 'All' && !q ? folders.filter((f) => f.parentId === folder) : [];

  const drop = (target: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG)) return;
      e.preventDefault();
      setOver(target ?? 'root');
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setOver(null);
      const [type, id] = e.dataTransfer.getData(DRAG).split(':') as [string, string];
      if (type === 'design') act(() => repo.patch(id, { folderId: target }), 'Moved.');
      if (type === 'folder' && id !== target) act(() => repo.patchFolder(id, { parentId: target }), 'Moved.');
    },
  });
  const drag = (value: string) => ({ draggable: true, onDragStart: (e: React.DragEvent) => e.dataTransfer.setData(DRAG, value) });
  const outline = (id: string) => (over === id ? 'outline outline-1 outline-focus' : '');

  const tree = (parent: string | null, depth: number): React.ReactNode =>
    folders.filter((f) => f.parentId === parent).map((f) => (
      <li key={f.id}>
        <button {...drag(`folder:${f.id}`)} {...drop(f.id)} 
          className={`small w-full truncate rounded-md px-3 py-1.5 text-left hover:bg-ink-800 ${folder === f.id && tab === 'All' ? 'bg-ink-700 text-bone-100' : ''} ${outline(f.id)}`}
          onClick={() => { setTab('All'); setFolder(f.id); }}>
          {f.name}
        </button>
        <ul className="ml-4 border-l border-line-soft">{tree(f.id, depth + 1)}</ul>
      </li>
    ));

  async function importFile(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen) return;
    act(async () => {
      if (chosen.size > 600_000) throw new Error('That file is too large to be a Stackplay design.');
      let json: any;
      try {
        json = JSON.parse(await chosen.text());
      } catch {
        throw new Error('That file is not a Stackplay export.');
      }
      const { graphSchema } = await import('../shared/graph');
      const graph = graphSchema.safeParse(json?.graph);
      if (json?.format !== 'stackplay' || !graph.success) throw new Error('That file is not a Stackplay export.');
      await repo.create(String(json.title || 'Imported design').slice(0, 80), graph.data, folder);
    }, 'Imported.');
  }

  const menuFor = (d: DesignMeta) => {
    const item = (label: string, run: () => void, danger = false) => (
      <button key={label} role="menuitem" className={`btn btn-ghost !h-8 w-full !justify-start ${danger ? '!text-bad' : ''}`} onClick={run}>{label}</button>
    );
    return (
      <div role="menu" className="popover absolute right-0 top-8 z-20 w-40 p-1">
        {item('Rename', () => setAsk({ type: 'rename', design: d }))}
        {item('Move', () => setAsk({ type: 'move', design: d }))}
        {item(d.isStarred ? 'Unstar' : 'Star', () => act(() => repo.patch(d.id, { isStarred: !d.isStarred })))}
        {item('Duplicate', () => act(async () => { const x = await repo.open(d.id); if (x) await repo.create(`${d.title} (copy)`, x.graph, d.folderId); }, 'Duplicated.'))}
        {!isLocal(d.id) && item('Copy share link', () => act(async () => { const r = await api(`/architectures/${d.id}/share`, { method: 'POST' }); await navigator.clipboard.writeText(`${location.origin}/s/${r.slug}`); }, 'Share link copied.'))}
        {item('Export', () => act(async () => { const x = await repo.open(d.id); if (x) setExporting({ title: x.title, graph: x.graph }); }))}
        {item('Delete', () => act(async () => { await repo.trash(d.id); if (localStorage.getItem('stackplay:last') === d.id) localStorage.removeItem('stackplay:last'); }, 'Moved to trash.'), true)}
      </div>
    );
  };

  const trashRow = (t: Trashed) => (
    <li key={t.id} className="flex items-center gap-3 border-b border-line-soft py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-bone-100">{t.name}</span>
        <span className="small text-slate-400">{t.type === 'folder' ? 'Folder. ' : ''}Removed for good on {edited(t.purgeAt)}</span>
      </span>
      <button className="btn btn-secondary !h-8" onClick={() => act(() => repo.restore(t.type, t.id), 'Restored.')}>Restore</button>
      <button className="btn btn-danger !h-8" onClick={() => setAsk({ type: 'confirm', title: 'Delete for good?', text: `“${t.name}” cannot be brought back.`, action: 'Delete', run: () => repo.purge(t.type, t.id) })}>Delete</button>
    </li>
  );

  return (
    <>
      <TopBar />
      {!user && ready && (
        <div className="small border-y border-line-soft bg-ink-850 px-5 py-2 text-center">
          Your work is saved on this device only. <Link to="/signup" className="text-bone-100 underline underline-offset-4">Create an account</Link> to keep it.
        </div>
      )}
      <div className="mx-auto flex max-w-[1280px] gap-8 px-5 pb-24 pt-8">
        <aside className="w-52 flex-none max-md:hidden">
          <button {...drop(null)} className={`small w-full rounded-md px-3 py-1.5 text-left hover:bg-ink-800 ${!folder && tab === 'All' ? 'bg-ink-700 text-bone-100' : ''} ${outline('root')}`} onClick={() => { setTab('All'); setFolder(null); }}>All designs</button>
          <ul className="ml-3 border-l border-line-soft">{tree(null, 0)}</ul>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="h2 mr-auto">Workspace</h1>
            <input className="input !w-48" type="search" placeholder="Search designs" aria-label="Search designs" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="btn btn-ghost" onClick={() => setAsk({ type: 'newFolder', parentId: folder })}>New folder</button>
            <button className="btn btn-ghost" onClick={() => file.current?.click()}>Import</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target)} />
            <button className="btn btn-primary" onClick={async () => { try { navigate(`/a/${await repo.create('Untitled design', undefined, folder)}`); } catch (e) { toast(messageOf(e)); } }}>New architecture</button>
          </div>

          <div className="mt-6 flex items-center gap-5 border-b border-line-soft" role="tablist">
            {TABS.map((t) => <button key={t} role="tab" className="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
            <button className="btn btn-ghost !h-7 ml-auto" onClick={() => { setList(!list); localStorage.setItem('stackplay:view', list ? 'grid' : 'list'); }}>{list ? 'Grid view' : 'List view'}</button>
          </div>

          {tab === 'All' && !q && path.length > 0 && (
            <nav className="small mt-4 flex flex-wrap items-center gap-2" aria-label="Folder">
              <button className="text-slate-400 hover:text-bone-100" onClick={() => setFolder(null)}>All designs</button>
              {path.map((f) => <span key={f.id} className="flex gap-2"><span className="text-slate-500">/</span><button className="hover:text-bone-100" onClick={() => setFolder(f.id)}>{f.name}</button></span>)}
              <button className="btn btn-ghost !h-7 ml-auto" onClick={() => setAsk({ type: 'renameFolder', folder: path.at(-1)! })}>Rename folder</button>
              <button className="btn btn-ghost !h-7" onClick={() => act(async () => { await repo.trashFolder(folder!); setFolder(path.at(-2)?.id ?? null); }, 'Folder moved to trash.')}>Delete folder</button>
            </nav>
          )}

          {error && <p className="mt-8" role="alert">{error} <button className="btn btn-secondary !h-8 ml-2" onClick={load}>Retry</button></p>}
          {!data && !error && <p className="mt-8 text-slate-400">Loading…</p>}

          {data && tab === 'Trash' && (
            data.trash.length ? (
              <>
                <ul className="mt-2">{data.trash.map(trashRow)}</ul>
                <button className="btn btn-danger mt-4" onClick={() => setAsk({ type: 'confirm', title: 'Empty the trash?', text: 'Everything in it will be gone for good.', action: 'Empty trash', run: async () => { for (const t of data.trash) await repo.purge(t.type, t.id); } })}>Empty trash</button>
              </>
            ) : <div className="mt-12 text-center"><EmptyRack /><p>The trash is empty. Deleted designs stay here for 30 days.</p></div>
          )}

          {data && tab !== 'Trash' && (
            <>
              {childFolders.length > 0 && (
                <ul className="mt-6 flex flex-wrap gap-2">
                  {childFolders.map((f) => (
                    <li key={f.id}><button {...drag(`folder:${f.id}`)} {...drop(f.id)} className={`btn btn-secondary !h-10 ${outline(f.id)}`} onClick={() => setFolder(f.id)}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M2 4h4l1.5 2H14v7H2z" /></svg>{f.name}
                    </button></li>
                  ))}
                </ul>
              )}
              {shown.length === 0 ? (
                <div className="mt-12 text-center">
                  <EmptyRack />
                  <p>{q ? `Nothing is called “${query}”.` : tab === 'Starred' ? 'Star a design to keep it close.' : 'No designs here yet.'}</p>
                  {!q && tab !== 'Starred' && <Link to="/explore" className="btn btn-secondary mt-4">Fork a preset</Link>}
                </div>
              ) : (
                <ul className={list ? 'mt-4' : 'mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
                  {shown.map((d) => (
                    <li key={d.id} {...drag(`design:${d.id}`)} className={`group relative ${list ? 'flex items-center gap-4 border-b border-line-soft py-2' : 'card'} ${menu === d.id ? 'z-20 !transform-none' : ''}`}>
                      <Link to={`/a/${d.id}`} className={list ? 'flex min-w-0 flex-1 items-center gap-4' : 'block'}>
                        <Thumbnail thumb={d.thumbnail} className={`rounded-sm ${list ? 'h-12 w-20 flex-none border border-line-soft' : 'aspect-[16/10] w-full'}`} />
                        <span className={`block min-w-0 ${list ? 'flex-1' : 'mt-2 pr-8'}`}>
                          <span className="flex items-center gap-2">
                            {d.lastVerdict && <span className={`h-1.5 w-1.5 flex-none rounded-full ${DOT[d.lastVerdict]}`} title={`Last run: ${d.lastVerdict}`} />}
                            <span className="truncate text-bone-100">{d.title}</span>
                          </span>
                          <span className="small block text-slate-400">{d.isStarred ? 'Starred. ' : ''}Edited {edited(d.updatedAt)}</span>
                        </span>
                      </Link>
                      <span className={list ? 'relative' : 'absolute bottom-4 right-3'}>
                        <button className="btn btn-ghost btn-icon" aria-label={`Actions for ${d.title}`} aria-expanded={menu === d.id} onClick={(e) => { e.stopPropagation(); setMenu(menu === d.id ? null : d.id); }}>⋯</button>
                        {menu === d.id && menuFor(d)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </main>
      </div>

      {exporting && <ExportDialog title={exporting.title} graph={exporting.graph} onClose={() => setExporting(null)} />}
      {ask?.type === 'newFolder' && <AskName title="New folder" action="Create" onClose={() => setAsk(null)} onDone={(name) => act(() => repo.createFolder(name, ask.parentId))} />}
      {ask?.type === 'renameFolder' && <AskName title="Rename folder" initial={ask.folder.name} action="Rename" onClose={() => setAsk(null)} onDone={(name) => act(() => repo.patchFolder(ask.folder.id, { name }))} />}
      {ask?.type === 'rename' && <AskName title="Rename design" initial={ask.design.title} action="Rename" onClose={() => setAsk(null)} onDone={(title) => act(() => repo.patch(ask.design.id, { title }))} />}
      {ask?.type === 'move' && (
        <Dialog title={`Move “${ask.design.title}”`} onClose={() => setAsk(null)}>
          <ul className="max-h-64 overflow-y-auto">
            {[{ id: null as string | null, name: 'All designs' }, ...folders].map((f) => (
              <li key={f.id ?? 'root'}><button className="btn btn-ghost w-full !justify-start" disabled={f.id === ask.design.folderId} onClick={() => act(() => repo.patch(ask.design.id, { folderId: f.id }), 'Moved.')}>{f.name}</button></li>
            ))}
          </ul>
        </Dialog>
      )}
      {ask?.type === 'confirm' && (
        <Dialog title={ask.title} onClose={() => setAsk(null)}>
          <p>{ask.text}</p>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setAsk(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => act(ask.run)}>{ask.action}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
