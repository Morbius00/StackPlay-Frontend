import { StackyComposer } from '../features/stacky/Composer';
import { Loader } from '../app/Loader';
/** Where projects live. Each workspace has its own link: /workspace/:id. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { ExportDialog } from '../app/ExportDialog';
import { copyLink, copyPath, ShareDialog } from '../app/ShareDialog';
import { Thumbnail } from '../app/Thumbnail';
import { AskName, Dialog, EmptyRack, TopBar } from '../app/ui';
import { api, messageOf } from '../lib/api';
import { useAuth } from '../lib/auth';
import { repo, type DesignMeta, type Folder, type Trashed } from '../lib/repo';
import { toast, useErrorToast } from '../lib/toast';
import Community from './Community';
import type { Graph } from '../shared/graph';

type Role = 'owner' | 'editor' | 'viewer';
interface Space { id: string; name: string; isPersonal: boolean; role: Role; ownerName: string; projectCount: number }
interface Member { userId: string; displayName: string; role: Role }
type Project = DesignMeta & { role?: 'viewer' | 'editor'; ownerName?: string };
interface Data { spaces: Space[]; space: Space | null; members: Member[]; projects: Project[]; folders: Folder[]; trash: Trashed[]; mine: DesignMeta[]; shared: Project[] }

type Ask =
  | { type: 'newSpace' }
  | { type: 'renameSpace' }
  | { type: 'newFolder' }
  | { type: 'renameFolder'; folder: Folder }
  | { type: 'rename'; project: Project }
  | { type: 'move'; project: Project }
  | { type: 'confirm'; title: string; text: string; action: string; run: () => Promise<unknown> };

/** Views that are not a workspace: what to call them, and what to say about them. */
const VIEWS: Record<string, { title: string; about: string; empty: [string, string] }> = {
  starred: { title: 'Starred', about: 'Projects you starred, from all your workspaces.', empty: ['No starred projects', 'Press the star on a project to keep it here.'] },
  drafts: { title: 'Drafts', about: 'Projects you have started but not run yet.', empty: ['No drafts', 'Every project you own has been run at least once.'] },
  shared: { title: 'Shared with me', about: 'Projects other people invited you to, one at a time.', empty: ['Nothing shared with you yet', 'When someone invites you to a project, it appears here.'] },
};

const REMEMBER = 'stackplay:workspace';
const DRAG = 'application/stackplay-item';
const SORTS = { edited: 'Last edited', created: 'Newest', name: 'Name' } as const;
const VERDICT = { healthy: { dot: 'bg-ok', text: 'Healthy' }, degraded: { dot: 'bg-warn', text: 'Degraded' }, failed: { dot: 'bg-bad', text: 'Failed' } } as const;
const ROLE = { owner: 'Owner', editor: 'Can edit', viewer: 'View only' } as const;

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function ago(iso: string) {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.round(minutes / (24 * 60))} d ago`;
  return date(iso);
}

/** A workspace keeps the same colour everywhere, taken from its id. */
const hue = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0);
function Badge({ id, name, size = 24 }: { id: string; name: string; size?: number }) {
  return (
    <span className="grid flex-none place-items-center rounded-lg font-medium text-ink-950" aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.45, background: `linear-gradient(135deg, hsl(${hue(id)} 85% 78%), hsl(${(hue(id) + 40) % 360} 70% 62%))` }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

const Icon = ({ d, weight = 1.6 }: { d: string; weight?: number }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const ICON = {
  plus: 'M12 5v14M5 12h14',
  people: 'M16 19c0-2.8-2.7-4.5-6-4.5S4 16.200 4 19M10 11a3.5 3.5 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM20 19c0-2-1.300-3.400-3.200-4.100M15.500 4.300a3.500 3.500 0 0 1 0 6.400',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  folder: 'M3 6h6l2 2.500h10V19H3z',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500',
  folderPlus: 'M3 6h6l2 2.5h10V19H3zM12 11.5v5M9.5 14h5',
  upload: 'M12 15V4M7.5 8.5 12 4l4.500 4.500M4 15v5h16v-5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2',
  draft: 'M6 3h8l4 4v14H6zM14 3v4h4M9 17l1-3 5-5 2 2-5 5z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  star: 'm12 4 2.4 5 5.6.7-4.100 3.800 1 5.500-4.900-2.700L7.100 19l1-5.500L4 9.700 9.600 9z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

/** `up` opens above the button, for buttons at the bottom of a card. */
function Menu({ label, open, up, onToggle, children }: { label: string; open: boolean; up?: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <span className="relative flex-none">
      <button className="btn btn-ghost btn-icon" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }}><Icon d={ICON.more} weight={3} /></button>
      {open && <div role="menu" className={`popover absolute right-0 z-30 w-48 p-1 ${up ? 'bottom-9' : 'top-9'}`}>{children}</div>}
    </span>
  );
}
const Item = ({ children, danger, onClick }: { children: React.ReactNode; danger?: boolean; onClick: () => void }) => (
  <button role="menuitem" className={`btn btn-ghost !h-8 w-full !justify-start ${danger ? '!text-bad' : ''}`} onClick={onClick}>{children}</button>
);

/** `/workspace` alone goes to the one visited last, or your own. */
export default function Workspace() {
  const { id } = useParams();
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState('');
  useErrorToast(error);
  const alias = !id || id === 'mine';
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!alias) return;
    setTarget(null);
    setError('');
    api<{ workspaces: Space[] }>('/workspaces').then(({ workspaces }) => {
      const last = !id && localStorage.getItem(REMEMBER);
      setTarget((workspaces.find((w) => w.id === last) ?? workspaces.find((w) => w.isPersonal))!.id);
    }, (e) => setError(messageOf(e)));
  }, [id, attempt]);
  if (!alias) return <View key={id} view={id!} />;
  if (target) return <Navigate to={`/workspace/${target}`} replace />;
  return (
    <>
      <TopBar />
      {error ? (
        <p className="mt-16 text-center text-slate-400" role="alert">
          {error}
          <button className="btn btn-secondary !h-8 ml-2" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
        </p>
      ) : <Loader fill label="Opening your workspace…" />}
    </>
  );
}

function View({ view }: { view: string }) {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<{ text: string; missing: boolean } | null>(null);
  useErrorToast(error?.text);
  const [folder, setFolder] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'recent' | 'shared'>('all');
  const [sort, setSort] = useState<keyof typeof SORTS>('edited');
  const [query, setQuery] = useState('');
  const [list, setList] = useState(() => localStorage.getItem('stackplay:view') === 'list');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [sharing, setSharing] = useState<{ id: string; kind: 'design' | 'workspace'; name: string; note?: string } | null>(null);
  const [exporting, setExporting] = useState<{ title: string; graph: Graph } | null>(null);
  const [creating, setCreating] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  /** Your own projects gathered from every workspace. */
  const gathered = view === 'starred' || view === 'drafts';
  const special = view in VIEWS || view === 'trash' || view === 'community';

  const load = useCallback(async () => {
    try {
      const [{ workspaces }, mine, detail, shared] = await Promise.all([
        api<{ workspaces: Space[] }>('/workspaces'),
        repo.list(),
        special ? null : api(`/workspaces/${encodeURIComponent(view)}`),
        view === 'shared' || !special ? api('/architectures/shared') : null,
      ]);
      const space: Space | null = detail?.workspace ?? null;
      setData({
        spaces: workspaces, space, members: detail?.members ?? [], projects: detail?.projects ?? shared?.architectures ?? (gathered ? mine.designs.filter((d) => (view === 'starred' ? d.isStarred : !d.lastVerdict)) : []),
        mine: mine.designs, shared: shared?.architectures ?? [],
        folders: mine.folders, trash: mine.trash,
      });
      setError(null);
      if (space && workspaces.some((w) => w.id === space.id)) localStorage.setItem(REMEMBER, space.id);
    } catch (e: any) {
      setError({ text: messageOf(e), missing: e.status === 404 || e.status === 400 });
    }
  }, [view]);

  useEffect(() => {
    void load();
    // Teammates change things while this tab is in the background.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);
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
    setMenu(null);
    try {
      await work();
      if (done) toast(done);
    } catch (e) {
      toast(messageOf(e), 'error');
    }
    await load();
  };

  const space = data?.space ?? null;
  const personal = !!space?.isPersonal && space.role === 'owner';
  const owner = gathered || space?.role === 'owner';
  const canAdd = !!space && space.role !== 'viewer';
  const spaces = data?.spaces ?? [];
  const folders = personal ? data!.folders : [];
  const path: Folder[] = [];
  for (let f = folders.find((x) => x.id === folder); f; f = folders.find((x) => x.id === f!.parentId)) path.unshift(f);

  const q = query.trim().toLowerCase();
  // Searching and the Recent and Starred filters look through folders too.
  const flat = !!q || filter !== 'all' || !personal;
  /** Looking at what others shared with you, as a view or as a tab. */
  const inShared = view === 'shared' || filter === 'shared';
  const shown = ((filter === 'shared' ? data?.shared : data?.projects) ?? [])
    .filter((p) => flat || p.folderId === folder)
    .filter((p) => !q || p.title.toLowerCase().includes(q))
    .sort((a, b) => {
      if (filter === 'recent') return (b.lastOpenedAt ?? b.updatedAt).localeCompare(a.lastOpenedAt ?? a.updatedAt);
      if (sort === 'name') return a.title.localeCompare(b.title);
      if (sort === 'created') return (b.createdAt ?? b.updatedAt).localeCompare(a.createdAt ?? a.updatedAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, filter === 'recent' ? 12 : undefined);
  const childFolders = personal && !flat ? folders.filter((f) => f.parentId === folder) : [];

  async function newProject() {
    if (creating) return;
    setCreating(true);
    try {
      navigate(`/a/${await repo.create('Untitled design', undefined, folder, personal ? null : space!.id)}`);
    } catch (e) {
      toast(messageOf(e), 'error');
      setCreating(false);
    }
  }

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
      await repo.create(String(json.title || 'Imported design').slice(0, 80), graph.data, folder, personal ? null : space!.id);
    }, 'Imported.');
  }

  const drag = (value: string) => ({ draggable: personal, onDragStart: (e: React.DragEvent) => e.dataTransfer.setData(DRAG, value) });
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
  const outline = (id: string) => (over === id ? 'outline outline-1 outline-focus' : '');

  const side = (to: string, label: string, icon: React.ReactNode, extra?: React.ReactNode) => (
    <li key={to} className="max-md:flex-none">
      <Link to={`/workspace/${to}`} className="ws-side" aria-current={view === to ? 'page' : undefined} onClick={() => setFolder(null)}>
        {icon}<span className="min-w-0 flex-1 truncate">{label}</span>{extra}
      </Link>
    </li>
  );
  const tree = (parent: string | null): React.ReactNode =>
    folders.filter((f) => f.parentId === parent).map((f) => (
      <li key={f.id}>
        <button {...drag(`folder:${f.id}`)} {...drop(f.id)} className={`ws-side ${folder === f.id ? '!text-bone-50' : ''} ${outline(f.id)}`} onClick={() => { setFilter('all'); setFolder(f.id); }}>
          <Icon d={ICON.folder} /><span className="truncate">{f.name}</span>
        </button>
        <ul className="ml-3 border-l border-line-soft pl-1">{tree(f.id)}</ul>
      </li>
    ));

  const mySpaces = spaces.filter((w) => w.role === 'owner');
  const joined = spaces.filter((w) => w.role !== 'owner');
  const spaceRow = (w: Space) => side(w.id, w.name, <Badge id={w.id} name={w.name} />, <span className="mono text-[11px] text-slate-500">{w.projectCount}</span>);

  const projectMenu = (p: Project) => {
    // In your own workspace everything is yours; in a team it depends on your role.
    const mine = !inShared && owner;
    const edit = inShared ? p.role === 'editor' : canAdd || gathered;
    return (
      <Menu label={`Actions for ${p.title}`} up={!list} open={menu === p.id} onToggle={() => setMenu(menu === p.id ? null : p.id)}>
        <Item onClick={() => window.open(`/a/${p.id}`, '_blank', 'noopener')}>Open in new tab</Item>
        <Item onClick={() => copyLink(p.id)}>Copy link</Item>
        {mine && <Item onClick={() => setSharing({ id: p.id, kind: 'design', name: p.title, note: personal || gathered ? undefined : 'People in this workspace already have access.' })}>Share</Item>}
        {edit && !inShared && <Item onClick={() => setAsk({ type: 'rename', project: p })}>Rename</Item>}
        {edit && !inShared && <Item onClick={() => act(async () => { const x = await repo.open(p.id); if (x) await repo.create(`${p.title} (copy)`, x.graph, gathered || personal ? p.folderId : null, gathered ? (p.workspaceId ?? null) : personal ? null : space!.id); }, 'Duplicated.')}>Duplicate</Item>}
        {mine && <Item onClick={() => act(() => repo.patch(p.id, { isStarred: !p.isStarred }))}>{p.isStarred ? 'Unstar' : 'Star'}</Item>}
        {mine && !gathered && (personal || mySpaces.length > 1) && <Item onClick={() => setAsk({ type: 'move', project: p })}>Move to…</Item>}
        <Item onClick={() => act(async () => { const x = await repo.open(p.id); if (x) setExporting({ title: x.title, graph: x.graph }); })}>Export</Item>
        {mine && <Item danger onClick={() => act(() => repo.trash(p.id), 'Moved to trash.')}>Delete</Item>}
        {inShared && <Item danger onClick={() => setAsk({ type: 'confirm', title: 'Leave this project?', text: `You will lose access to “${p.title}” unless the owner adds you again.`, action: 'Leave', run: () => api(`/architectures/${p.id}/members/${user.id}`, { method: 'DELETE' }) })}>Leave</Item>}
      </Menu>
    );
  };

  const card = (p: Project) => {
    const verdict = p.lastVerdict && VERDICT[p.lastVerdict];
    const meta = inShared ? `By ${p.ownerName}. ${ROLE[p.role!]}` : `Edited ${ago(p.updatedAt)}`;
    const chips = (
      <>
        {verdict && <span className="ws-chip"><span className={`h-1.5 w-1.5 rounded-full ${verdict.dot}`} />{verdict.text}</span>}
        {p.isPublic && <span className="ws-chip">Public</span>}
      </>
    );
    const star = !inShared && owner && (
      <button type="button" className="ws-star" aria-pressed={p.isStarred} aria-label={`${p.isStarred ? 'Unstar' : 'Star'} ${p.title}`} title={p.isStarred ? 'Unstar' : 'Star'}
        onClick={() => act(() => repo.patch(p.id, { isStarred: !p.isStarred }))}>
        <Icon d={ICON.star} />
      </button>
    );
    return (
      <li key={p.id} {...(inShared ? {} : drag(`design:${p.id}`))} className={`group ${list ? 'ws-row' : 'ws-card'} ${menu === p.id ? 'z-20' : ''}`}>
        <Link to={`/a/${p.id}`} className={list ? 'flex min-w-0 flex-1 items-center gap-4' : 'block'}>
          <span className={`block overflow-hidden ${list ? 'h-12 w-20 flex-none rounded-lg border border-line-soft' : 'ws-thumb'}`}>
            <Thumbnail thumb={p.thumbnail} className="aspect-[16/10] w-full" />
          </span>
          <span className={list ? 'min-w-0 flex-1' : 'block px-4 pb-4 pr-12 pt-3'}>
            <span className="flex items-center gap-1.5">
              {p.isStarred && !star && <span className="flex-none text-warn" title="Starred"><Icon d={ICON.star} /></span>}
              <span className="truncate text-[15px] text-bone-100">{p.title}</span>
            </span>
            <span className="small block truncate text-slate-400">{meta}</span>
          </span>
          {list && <span className="flex flex-none gap-2 max-sm:hidden">{chips}</span>}
        </Link>
        {!list && <span className="pointer-events-none absolute left-3 top-3 flex gap-1.5">{chips}</span>}
        {star && <span className={list ? 'flex-none' : 'absolute right-3 top-3'}>{star}</span>}
        <span className={list ? '' : 'absolute bottom-4 right-2'}>{projectMenu(p)}</span>
      </li>
    );
  };

  const shell = (main: React.ReactNode) => (
    <div className="relative flex min-h-full flex-col overflow-x-clip">
      <div className="docs-glow" aria-hidden="true" />
      <TopBar />
      <div className="relative flex flex-1 max-md:flex-col">
        <aside className="ws-aside" aria-label="Workspaces">
          <nav>
            <ul className="ws-group">
              {side('starred', 'Starred', <Icon d={ICON.star} />, !!data?.mine.some((d) => d.isStarred) && <span className="mono text-[11px] text-slate-500">{data.mine.filter((d) => d.isStarred).length}</span>)}
              {side('drafts', 'Drafts', <Icon d={ICON.draft} />, !!data?.mine.some((d) => !d.lastVerdict) && <span className="mono text-[11px] text-slate-500">{data.mine.filter((d) => !d.lastVerdict).length}</span>)}
              {side('community', 'Community', <Icon d={ICON.globe} />, <span className="rounded-full border border-line px-1.5 text-[10px] uppercase tracking-wider text-slate-400">Soon</span>)}
            </ul>
            <div className="ws-section">
              <p className="label mb-2 px-2 max-md:hidden">Workspaces</p>
              <ul className="ws-group">
                {mySpaces.map((w) => (w.isPersonal && personal ? (
                  <li key={w.id} className="max-md:flex-none">
                    <Link to={`/workspace/${w.id}`} {...drop(null)} className={`ws-side ${outline('root')}`} aria-current="page" onClick={() => setFolder(null)}>
                      <Badge id={w.id} name={w.name} /><span className="min-w-0 flex-1 truncate">{w.name}</span><span className="mono text-[11px] text-slate-500">{w.projectCount}</span>
                    </Link>
                    <ul className="ml-4 border-l border-line-soft pl-1 max-md:hidden">{tree(null)}</ul>
                  </li>
                ) : spaceRow(w)))}
                <li className="max-md:flex-none">
                  <button className="ws-side text-slate-400" onClick={() => setAsk({ type: 'newSpace' })}>
                    <span className="grid h-6 w-6 flex-none place-items-center rounded-lg border border-dashed border-line-strong"><Icon d={ICON.plus} /></span>New team
                  </button>
                </li>
              </ul>
              {joined.length > 0 && (
                <>
                  <p className="label mb-2 mt-5 px-2 max-md:hidden">Joined</p>
                  <ul className="ws-group">{joined.map(spaceRow)}</ul>
                </>
              )}
            </div>
            <div className="ws-section">
              <ul className="ws-group">
                {side('shared', 'Shared with me', <Icon d={ICON.people} />)}
                {side('trash', 'Trash', <Icon d={ICON.trash} />, !!data?.trash.length && <span className="mono text-[11px] text-slate-500">{data.trash.length}</span>)}
              </ul>
            </div>
          </nav>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col pb-16 [&:has(.composer-dock)]:pb-0">{main}</main>
      </div>
      {dialogs}
    </div>
  );

  const dialogs = (
    <>
      {sharing && <ShareDialog {...sharing} onClose={() => { setSharing(null); void load(); }} />}
      {exporting && <ExportDialog title={exporting.title} graph={exporting.graph} onClose={() => setExporting(null)} />}
      {ask?.type === 'newSpace' && <AskName title="New team workspace" action="Create" onClose={() => setAsk(null)} onDone={(name) => act(async () => { const r = await api('/workspaces', { method: 'POST', body: { name } }); navigate(`/workspace/${r.workspace.id}`); }, 'Workspace created. Use Share to invite your team.')} />}
      {ask?.type === 'renameSpace' && <AskName title="Rename workspace" initial={space!.name} action="Rename" onClose={() => setAsk(null)} onDone={(name) => act(() => api(`/workspaces/${space!.id}`, { method: 'PATCH', body: { name } }))} />}
      {ask?.type === 'newFolder' && <AskName title="New folder" action="Create" onClose={() => setAsk(null)} onDone={(name) => act(() => repo.createFolder(name, folder))} />}
      {ask?.type === 'renameFolder' && <AskName title="Rename folder" initial={ask.folder.name} action="Rename" onClose={() => setAsk(null)} onDone={(name) => act(() => repo.patchFolder(ask.folder.id, { name }))} />}
      {ask?.type === 'rename' && <AskName title="Rename project" initial={ask.project.title} action="Rename" onClose={() => setAsk(null)} onDone={(title) => act(() => repo.patch(ask.project.id, { title }))} />}
      {ask?.type === 'move' && (
        <Dialog title={`Move “${ask.project.title}”`} onClose={() => setAsk(null)}>
          <ul className="max-h-64 overflow-y-auto">
            {personal && [{ id: null as string | null, name: 'No folder' }, ...folders].map((f) => (
              <li key={f.id ?? 'root'}><button className="btn btn-ghost w-full !justify-start" disabled={f.id === ask.project.folderId} onClick={() => act(() => repo.patch(ask.project.id, { folderId: f.id }), 'Moved.')}><Icon d={ICON.folder} />{f.name}</button></li>
            ))}
            {mySpaces.filter((w) => w.id !== space!.id).map((w) => (
              <li key={w.id}><button className="btn btn-ghost w-full !justify-start" onClick={() => act(() => api(`/architectures/${ask.project.id}/move`, { method: 'POST', body: { workspaceId: w.isPersonal ? null : w.id } }), `Moved to ${w.name}.`)}><Badge id={w.id} name={w.name} size={18} />{w.name}</button></li>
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

  // Needs nothing from the server, so it never waits.
  if (view === 'community') return shell(<div className="mx-auto max-w-[960px] px-6 py-8"><Community /></div>);

  if (error?.missing) {
    return shell(
      <div className="px-6 pt-16 text-center">
        <EmptyRack />
        <h1 className="h3">This workspace is not available</h1>
        <p className="mt-2">It may have been deleted, or it is private. Ask its owner to add you.</p>
        <Link to="/workspace/mine" className="btn btn-primary mt-5">Go to my workspace</Link>
      </div>,
    );
  }
  if (!data) {
    return shell(
      error ? <p className="p-6" role="alert">{error.text} <button className="btn btn-secondary !h-8 ml-2" onClick={load}>Retry</button></p> : (
        <Loader fill label="Loading your projects…" />
      ),
    );
  }

  if (view === 'trash') {
    return shell(
      <div className="enter px-6 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="h2 mr-auto">Trash</h1>
          {data.trash.length > 0 && <button className="btn btn-danger" onClick={() => setAsk({ type: 'confirm', title: 'Empty the trash?', text: 'Everything in it will be gone for good.', action: 'Empty trash', run: async () => { for (const t of data.trash) await repo.purge(t.type, t.id); } })}>Empty trash</button>}
        </div>
        <p className="mt-2 text-slate-400">Deleted projects stay here for 30 days.</p>
        {data.trash.length === 0 ? <div className="mt-16 text-center"><EmptyRack /><p>The trash is empty.</p></div> : (
          <ul className="mt-6 space-y-2">
            {data.trash.map((t) => (
              <li key={t.id} className="ws-row">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-bone-100">{t.name}</span>
                  <span className="small text-slate-400">{t.type === 'folder' ? 'Folder. ' : ''}Removed for good on {date(t.purgeAt)}</span>
                </span>
                <button className="btn btn-secondary !h-8" onClick={() => act(() => repo.restore(t.type, t.id), 'Restored.')}>Restore</button>
                <button className="btn btn-danger !h-8" onClick={() => setAsk({ type: 'confirm', title: 'Delete for good?', text: `“${t.name}” cannot be brought back.`, action: 'Delete', run: () => repo.purge(t.type, t.id) })}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>,
    );
  }

  const others = data.members.length;
  return shell(
    <div className="enter flex flex-1 flex-col">
      <header className="ws-bar pt-6 pb-2">
        {space && <Badge id={space.id} name={space.name} size={52} />}
        <div className="mr-auto min-w-0">
          <h1 className="h2 truncate">{space?.name ?? VIEWS[view]?.title}</h1>
          <p className="small text-slate-400">
            {space ? (
              <>
                {space.isPersonal ? 'Private to you' : owner ? 'Team workspace' : `${space.ownerName}’s team · ${ROLE[space.role]}`}
                {' · '}{data.projects.length} project{data.projects.length === 1 ? '' : 's'}
              </>
            ) : VIEWS[view]?.about}
          </p>
        </div>
        {!personal && others > 1 && (
          <ul className="flex -space-x-2" aria-label="Members">
            {data.members.slice(0, 5).map((m) => (
              <li key={m.userId} title={`${m.displayName}, ${ROLE[m.role]}`} aria-label={`${m.displayName}, ${ROLE[m.role]}`} className="rounded-full border-2 border-ink-950"><Badge id={m.userId} name={m.displayName} size={28} /></li>
            ))}
            {others > 5 && <li className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink-950 bg-ink-700 text-[11px]">+{others - 5}</li>}
          </ul>
        )}
        {space && (
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost" onClick={() => copyPath(`/workspace/${space.id}`)}><Icon d={ICON.link} />Copy link</button>
            {owner && !space.isPersonal && <button className="btn btn-secondary" onClick={() => setSharing({ id: space.id, kind: 'workspace', name: space.name })}><Icon d={ICON.people} />Share</button>}
            {!space.isPersonal && (owner || data.members.some((m) => m.userId === user.id)) && (
              <Menu label="Workspace settings" open={menu === 'space'} onToggle={() => setMenu(menu === 'space' ? null : 'space')}>
                {owner ? (
                  <>
                    <Item onClick={() => setAsk({ type: 'renameSpace' })}>Rename workspace</Item>
                    <Item danger onClick={() => setAsk({ type: 'confirm', title: 'Delete this workspace?', text: 'Its projects move to My workspace. Teammates lose access to them.', action: 'Delete workspace', run: async () => { await api(`/workspaces/${space.id}`, { method: 'DELETE' }); localStorage.removeItem(REMEMBER); navigate('/workspace/mine'); } })}>Delete workspace</Item>
                  </>
                ) : (
                  <Item danger onClick={() => setAsk({ type: 'confirm', title: 'Leave this workspace?', text: 'You will lose access to its projects unless the owner adds you again.', action: 'Leave', run: async () => { await api(`/workspaces/${space.id}/members/${user.id}`, { method: 'DELETE' }); localStorage.removeItem(REMEMBER); navigate('/workspace/mine'); } })}>Leave workspace</Item>
                )}
              </Menu>
            )}
            {canAdd && <button className="btn btn-primary btn-plus" disabled={creating} onClick={newProject}><Icon d={ICON.plus} />New project</button>}
          </div>
        )}
      </header>

      <div className="ws-bar gap-3 py-3">
        {space && (
          <div className="flex gap-4" role="tablist">
            {([['all', 'All', ICON.grid], ['recent', 'Recent', ICON.clock], ['shared', 'Shared files', ICON.people]] as const).map(([f, label, icon]) => (
              <button key={f} role="tab" className="tab inline-flex items-center gap-1.5 whitespace-nowrap" aria-selected={filter === f} onClick={() => setFilter(f)}><Icon d={icon} />{label}</button>
            ))}
          </div>
        )}
        <label className="docs-search min-w-[200px] !max-w-[360px] flex-1 max-sm:order-first max-sm:w-full max-sm:flex-none">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" />
          {query && <button type="button" className="close-btn" onClick={() => setQuery('')} aria-label="Clear search" />}
        </label>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3 pl-6 max-sm:pl-0">
        {canAdd && !inShared && (
          <>
            {personal && <button className="btn btn-ghost !h-8" onClick={() => setAsk({ type: 'newFolder' })}><Icon d={ICON.folderPlus} />New folder</button>}
            <button className="btn btn-ghost !h-8" onClick={() => file.current?.click()}><Icon d={ICON.upload} />Import</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target)} />
          </>
        )}
        <select className="input select-arrow !h-8 !w-40 !py-0" aria-label="Sort by" value={sort} disabled={filter === 'recent'} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
          {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button className="btn btn-ghost btn-icon" aria-label={list ? 'Grid view' : 'List view'} title={list ? 'Grid view' : 'List view'} onClick={() => { setList(!list); localStorage.setItem('stackplay:view', list ? 'grid' : 'list'); }}>
          <Icon d={list ? ICON.grid : ICON.list} />
        </button>
        </div>
      </div>

      <div className="px-6">
      {!flat && path.length > 0 && (
        <nav className="small mt-5 flex flex-wrap items-center gap-2" aria-label="Folder">
          <button className="text-slate-400 hover:text-bone-100" onClick={() => setFolder(null)}>{space!.name}</button>
          {path.map((f) => <span key={f.id} className="flex gap-2"><span className="text-slate-500">/</span><button className="hover:text-bone-100" onClick={() => setFolder(f.id)}>{f.name}</button></span>)}
          <span className="flex-1" />
          <button className="btn btn-ghost !h-7" onClick={() => setAsk({ type: 'renameFolder', folder: path.at(-1)! })}>Rename folder</button>
          <button className="btn btn-ghost !h-7" onClick={() => act(async () => { await repo.trashFolder(folder!); setFolder(path.at(-2)?.id ?? null); }, 'Folder moved to trash.')}>Delete folder</button>
        </nav>
      )}

      {error && <p className="small mt-4 text-bad" role="alert">{error.text}</p>}

      {childFolders.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {childFolders.map((f) => (
            <li key={f.id}><button {...drag(`folder:${f.id}`)} {...drop(f.id)} className={`btn btn-secondary !h-10 ${outline(f.id)}`} onClick={() => setFolder(f.id)}><Icon d={ICON.folder} />{f.name}</button></li>
          ))}
        </ul>
      )}

      {shown.length === 0 && childFolders.length === 0 ? (
        <div className="ws-empty mt-6">
          <EmptyRack />
          <p className="h3">{q ? `Nothing is called “${query}”` : (VIEWS[inShared ? 'shared' : view]?.empty[0] ?? 'No projects here yet')}</p>
          <p className="mt-1 text-slate-400">
            {q ? 'Try a shorter word.' : VIEWS[inShared ? 'shared' : view] ? VIEWS[inShared ? 'shared' : view]!.empty[1] : canAdd ? 'Start blank, or open a ready-made design and fork it.' : 'The team has not added anything yet.'}
          </p>
          {!q && filter === 'all' && canAdd && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button className="btn btn-primary" disabled={creating} onClick={newProject}>New project</button>
              <Link to="/explore" className="btn btn-secondary">Explore ready-made designs</Link>
            </div>
          )}
        </div>
      ) : (
        <ul className={list ? 'mt-6 space-y-2' : 'mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}>
          {canAdd && !list && !q && filter === 'all' && (
            <li>
              <button className="ws-new" disabled={creating} onClick={newProject}>
                <span className="grid h-11 w-11 place-items-center rounded-full border border-line-strong"><Icon d={ICON.plus} /></span>
                <span className="text-bone-100">New project</span>
                <span className="small text-slate-400">Start with a blank canvas</span>
              </button>
            </li>
          )}
          {shown.map(card)}
        </ul>
      )}
      </div>

      {/* Stays in reach at the foot of the screen, with the projects passing behind it. */}
      {canAdd && !inShared && (
        <div className="composer-dock">
          <StackyComposer folderId={folder} workspaceId={personal ? null : space!.id} />
        </div>
      )}
    </div>,
  );
}
