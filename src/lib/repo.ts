/**
 * One way to store designs, with two homes: this browser (guests) and the
 * server (signed in). Ids starting "local-" always live in the browser.
 */
import { createStore, del, get, set, update } from 'idb-keyval';
import { emptyGraph, graphSchema, type Graph } from '../shared/graph';
import type { RunSummary } from '../shared/run';
import type { ScenarioConfig } from '../shared/scenario';
import type { ScenarioChoice } from '../features/simulation/store';
import { api } from './api';
import { useAuth } from './auth';
import { toast } from './toast';

export type Verdict = RunSummary['verdict'];

export interface Thumb {
  nodes: { id: string; kind: string; x: number; y: number }[];
  edges: { source: string; target: string }[];
}

export interface DesignMeta {
  id: string;
  title: string;
  folderId: string | null;
  /** null or missing means the personal workspace. */
  workspaceId?: string | null;
  isStarred: boolean;
  isPublic: boolean;
  createdAt?: string;
  updatedAt: string;
  lastOpenedAt: string | null;
  lastVerdict: Verdict | null;
  thumbnail: Thumb;
}

export interface Design {
  id: string;
  title: string;
  graph: Graph;
  revision: number;
  isPublic: boolean;
  /** 'owner' for your own; otherwise what the owner allows you. */
  role: 'owner' | 'editor' | 'viewer';
  ownerName?: string;
  workspaceId?: string | null;
  /** Workspace editors may rename the team's projects. */
  canRename?: boolean;
}

export interface Folder {
  id: string;
  parentId: string | null;
  name: string;
}

export interface Trashed {
  type: 'architecture' | 'folder';
  id: string;
  name: string;
  purgeAt: string;
}

export interface Version {
  id: string;
  versionNumber: number;
  label: string | null;
  source: string;
  createdAt: string;
}

export interface Run {
  id: string;
  versionId: string | null;
  versionNumber: number | null;
  versionLabel: string | null;
  summary: RunSummary;
  isPinned: boolean;
  createdAt: string;
}

interface LocalDesign extends Omit<Design, 'role' | 'ownerName' | 'workspaceId' | 'canRename'> {
  folderId: string | null;
  isStarred: boolean;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  deletedAt: string | null;
  versions: (Version & { graph: Graph })[];
  runs: Run[];
  scenarios?: ScenarioChoice[];
}

type LocalFolder = Folder & { deletedAt: string | null };

const db = createStore('stackplay', 'kv');

/** Stored graphs are checked before use; a damaged one opens empty instead of crashing. */
export function parseGraph(value: unknown): Graph {
  const parsed = graphSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  console.warn('A stored design could not be read', parsed.error);
  toast('A stored design could not be read, so it opened empty.', 'error');
  return emptyGraph();
}
const DESIGNS = 'designs';
const FOLDERS = 'folders';
export const TRASH_DAYS = 30;

const now = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
export const isLocal = (id: string) => id.startsWith('local-');
const signedIn = () => !!useAuth.getState().user;

export const thumbOf = (graph: Graph): Thumb => ({
  nodes: graph.nodes.map((n) => ({ id: n.id, kind: n.kind, x: n.position.x, y: n.position.y })),
  edges: graph.edges.map((e) => ({ source: e.source, target: e.target })),
});

const designs = async (): Promise<Record<string, LocalDesign>> => (await get(DESIGNS, db)) ?? {};
const folders = async (): Promise<LocalFolder[]> => (await get(FOLDERS, db)) ?? [];
const editDesigns = (change: (all: Record<string, LocalDesign>) => void) =>
  update<Record<string, LocalDesign>>(DESIGNS, (all = {}) => (change(all), all), db);
const editFolders = (change: (all: LocalFolder[]) => LocalFolder[]) => update<LocalFolder[]>(FOLDERS, (all = []) => change(all), db);
const editOne = (id: string, change: (d: LocalDesign) => void) =>
  editDesigns((all) => {
    if (all[id]) change(all[id]!);
  });

/** A folder and everything inside it. */
function subtree(all: LocalFolder[], id: string): string[] {
  return [id, ...all.filter((f) => f.parentId === id).flatMap((f) => subtree(all, f.id))];
}

function uniqueTitle(taken: string[], wanted: string) {
  let title = wanted;
  for (let i = 2; taken.includes(title); i++) title = `${wanted} (${i})`;
  return title;
}

const local = {
  async list() {
    const cutoff = Date.now() - TRASH_DAYS * 86_400_000;
    await editDesigns((all) => {
      for (const d of Object.values(all)) if (d.deletedAt && Date.parse(d.deletedAt) < cutoff) delete all[d.id];
    });
    const all = Object.values(await designs());
    const dirs = await folders();
    const purge = (at: string) => new Date(Date.parse(at) + TRASH_DAYS * 86_400_000).toISOString();
    return {
      designs: all
        .filter((d) => !d.deletedAt)
        .map((d): DesignMeta => ({
          id: d.id, title: d.title, folderId: d.folderId, isStarred: d.isStarred, isPublic: false, updatedAt: d.updatedAt,
          lastOpenedAt: d.lastOpenedAt, lastVerdict: d.runs[0]?.summary.verdict ?? null, thumbnail: thumbOf(d.graph),
        })),
      folders: dirs.filter((f) => !f.deletedAt),
      trash: [
        ...dirs.filter((f) => f.deletedAt && !dirs.some((p) => p.id === f.parentId && p.deletedAt)).map((f): Trashed => ({ type: 'folder', id: f.id, name: f.name, purgeAt: purge(f.deletedAt!) })),
        ...all.filter((d) => d.deletedAt && !dirs.some((f) => f.id === d.folderId && f.deletedAt)).map((d): Trashed => ({ type: 'architecture', id: d.id, name: d.title, purgeAt: purge(d.deletedAt!) })),
      ],
    };
  },
  async create(title: string, graph: Graph = emptyGraph(), folderId: string | null = null) {
    const id = uid('local');
    await editDesigns((all) => {
      const taken = Object.values(all).filter((d) => !d.deletedAt && d.folderId === folderId).map((d) => d.title);
      all[id] = {
        id, title: uniqueTitle(taken, title), graph: structuredClone(graph), revision: 1, isPublic: false, folderId, isStarred: false,
        createdAt: now(), updatedAt: now(), lastOpenedAt: now(), deletedAt: null, versions: [], runs: [],
      };
    });
    return id;
  },
  async open(id: string): Promise<Design | null> {
    const d = (await designs())[id];
    if (!d || d.deletedAt) return null;
    await editOne(id, (x) => (x.lastOpenedAt = now()));
    return { id, title: d.title, graph: parseGraph(d.graph), revision: d.revision, isPublic: false, role: 'owner' };
  },
  save: (id: string, graph: Graph) =>
    editOne(id, (d) => {
      d.graph = graph;
      d.revision++;
      d.updatedAt = now();
    }),
  patch: (id: string, patch: { title?: string; folderId?: string | null; isStarred?: boolean }) =>
    editOne(id, (d) => Object.assign(d, patch, { updatedAt: now() })),
  trash: (id: string) => editOne(id, (d) => (d.deletedAt = now())),
  async restore(type: Trashed['type'], id: string) {
    if (type === 'architecture') {
      const dirs = await folders();
      await editOne(id, (d) => {
        d.deletedAt = null;
        if (dirs.some((f) => f.id === d.folderId && f.deletedAt)) d.folderId = null;
      });
      return;
    }
    const ids = subtree(await folders(), id);
    await editFolders((all) => all.map((f) => (ids.includes(f.id) ? { ...f, deletedAt: null } : f)));
    await editDesigns((all) => {
      for (const d of Object.values(all)) if (d.folderId && ids.includes(d.folderId)) d.deletedAt = null;
    });
  },
  async purge(type: Trashed['type'], id: string) {
    if (type === 'architecture') return editDesigns((all) => void delete all[id]);
    const ids = subtree(await folders(), id);
    await editFolders((all) => all.filter((f) => !ids.includes(f.id)));
    await editDesigns((all) => {
      for (const d of Object.values(all)) if (d.folderId && ids.includes(d.folderId)) delete all[d.id];
    });
  },
  async createFolder(name: string, parentId: string | null) {
    await editFolders((all) => [...all, { id: uid('folder'), parentId, name, deletedAt: null }]);
  },
  async patchFolder(id: string, patch: { name?: string; parentId?: string | null }) {
    const all = await folders();
    if (patch.parentId && subtree(all, id).includes(patch.parentId)) throw new Error('A folder cannot go inside itself.');
    await editFolders((list) => list.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  },
  async trashFolder(id: string) {
    const ids = subtree(await folders(), id);
    const at = now();
    await editFolders((all) => all.map((f) => (ids.includes(f.id) ? { ...f, deletedAt: at } : f)));
    await editDesigns((all) => {
      for (const d of Object.values(all)) if (d.folderId && ids.includes(d.folderId) && !d.deletedAt) d.deletedAt = at;
    });
  },
  async versions(id: string): Promise<Version[]> {
    return (await designs())[id]?.versions ?? [];
  },
  async versionGraph(id: string, versionId: string) {
    const version = (await designs())[id]?.versions.find((v) => v.id === versionId);
    return version ? parseGraph(version.graph) : null;
  },
  saveVersion: (id: string, label: string, source = 'manual') =>
    editOne(id, (d) => {
      d.versions.unshift({ id: uid('v'), versionNumber: (d.versions[0]?.versionNumber ?? 0) + 1, label: label || null, source, createdAt: now(), graph: structuredClone(d.graph) });
      d.versions.length = Math.min(d.versions.length, 30);
    }),
  async runs(id: string): Promise<Run[]> {
    return (await designs())[id]?.runs ?? [];
  },
  async addRun(id: string, graph: Graph, summary: RunSummary) {
    const same = (await designs())[id]?.versions[0];
    if (!same || JSON.stringify(same.graph) !== JSON.stringify(graph)) await local.saveVersion(id, '', 'run');
    await editOne(id, (d) => {
      const v = d.versions[0]!;
      d.runs.unshift({ id: uid('r'), versionId: v.id, versionNumber: v.versionNumber, versionLabel: v.label, summary, isPinned: false, createdAt: now() });
      // Keep pinned runs and the newest twenty.
      let kept = 0;
      d.runs = d.runs.filter((r) => r.isPinned || ++kept <= 20);
    });
  },
  pinRun: (id: string, runId: string, isPinned: boolean) => editOne(id, (d) => d.runs.forEach((r) => r.id === runId && (r.isPinned = isPinned))),
  scenarios: async (id: string): Promise<ScenarioChoice[]> => (await designs())[id]?.scenarios ?? [],
  async saveScenario(id: string, scenario: ScenarioChoice) {
    const saved = { ...scenario, id: scenario.id || uid('sc') };
    await editOne(id, (d) => {
      const all = (d.scenarios ??= []);
      const at = all.findIndex((s) => s.id === saved.id);
      if (at < 0) all.push(saved);
      else all[at] = saved;
    });
    return saved;
  },
  deleteScenario: (id: string, scenarioId: string) => editOne(id, (d) => (d.scenarios = d.scenarios?.filter((s) => s.id !== scenarioId))),
};

const toChoice = (s: any): ScenarioChoice => ({ id: s.id, title: s.title, story: s.story ?? '', question: s.question ?? '', config: { traffic: s.traffic, failures: s.failures ?? [], seed: s.seed ?? 1 } });

const at = (id: string) => `/architectures/${encodeURIComponent(id)}`;

const remote = {
  async list() {
    const [a, f, t] = await Promise.all([api('/architectures'), api('/folders'), api('/trash')]);
    return {
      designs: a.architectures as DesignMeta[],
      folders: f.folders as Folder[],
      trash: [
        ...t.folders.map((x: any): Trashed => ({ type: 'folder', id: x.id, name: x.name, purgeAt: x.purgeAt })),
        ...t.architectures.map((x: any): Trashed => ({ type: 'architecture', id: x.id, name: x.title, purgeAt: x.purgeAt })),
      ],
    };
  },
  async create(title: string, graph: Graph = emptyGraph(), folderId: string | null = null, workspaceId: string | null = null): Promise<string> {
    for (let i = 1; ; i++) {
      try {
        return (await api('/architectures', { method: 'POST', body: { title: i > 1 ? `${title} (${i})` : title, graph, folderId, workspaceId } })).architecture.id;
      } catch (error: any) {
        if (error.code !== 'duplicate_name' || i > 20) throw error;
      }
    }
  },
  async open(id: string): Promise<Design | null> {
    const { architecture: a } = await api(at(id));
    return { id, title: a.title, graph: parseGraph(a.graph), revision: a.revision, isPublic: a.isPublic, role: a.role, ownerName: a.sharedBy, workspaceId: a.workspaceId, canRename: a.canRename };
  },
  patch: (id: string, patch: { title?: string; folderId?: string | null; isStarred?: boolean }) =>
    (async () => {
      if (patch.title !== undefined) {
        const { architecture } = await api(at(id));
        await api(at(id), { method: 'PUT', body: { title: patch.title, baseRevision: architecture.revision } });
      }
      if (patch.folderId !== undefined) await api(`${at(id)}/move`, { method: 'POST', body: { folderId: patch.folderId } });
      if (patch.isStarred !== undefined) await api(`${at(id)}/star`, { method: patch.isStarred ? 'POST' : 'DELETE' });
    })(),
  trash: (id: string) => api(at(id), { method: 'DELETE' }),
  restore: (type: Trashed['type'], id: string) => api(`/trash/${type}/${id}/restore`, { method: 'POST' }),
  purge: (type: Trashed['type'], id: string) => api(`/trash/${type}/${id}`, { method: 'DELETE' }),
  createFolder: (name: string, parentId: string | null) => api('/folders', { method: 'POST', body: { name, parentId } }),
  patchFolder: (id: string, patch: { name?: string; parentId?: string | null }) => api(`/folders/${id}`, { method: 'PATCH', body: patch }),
  trashFolder: (id: string) => api(`/folders/${id}`, { method: 'DELETE' }),
  versions: async (id: string): Promise<Version[]> => (await api(`${at(id)}/versions`)).versions,
  versionGraph: async (id: string, versionId: string) => parseGraph((await api(`${at(id)}/versions/${versionId}`)).version.graph),
  saveVersion: (id: string, label: string) => api(`${at(id)}/versions`, { method: 'POST', body: label ? { label } : {} }),
  runs: async (id: string): Promise<Run[]> => (await api(`${at(id)}/runs`)).runs,
  addRun: (id: string, graph: Graph, summary: RunSummary, scenarioConfig: ScenarioConfig, scenarioId: string | null) =>
    api(`${at(id)}/runs`, { method: 'POST', body: { graph, summary, scenarioConfig, ...(scenarioId && { scenarioId }) } }),
  pinRun: (_id: string, runId: string, isPinned: boolean) => api(`/runs/${runId}`, { method: 'PATCH', body: { isPinned } }),
  scenarios: async (id: string): Promise<ScenarioChoice[]> => (await api(`/scenarios?architectureId=${encodeURIComponent(id)}`)).scenarios.map(toChoice),
  async saveScenario(id: string, { id: scenarioId, title, story, question, config }: ScenarioChoice) {
    const body = { title, story, question, ...config };
    const result = scenarioId
      ? await api(`/scenarios/${scenarioId}`, { method: 'PUT', body })
      : await api('/scenarios', { method: 'POST', body: { architectureId: id, ...body } });
    return toChoice(result.scenario);
  },
  deleteScenario: (_id: string, scenarioId: string) => api(`/scenarios/${scenarioId}`, { method: 'DELETE' }),
};

const home = (id?: string) => (id ? isLocal(id) : !signedIn()) ? local : remote;

export const repo = {
  list: () => home().list(),
  create: (title: string, graph?: Graph, folderId?: string | null, workspaceId?: string | null) => home().create(title, graph, folderId ?? null, workspaceId ?? null),
  open: (id: string) => home(id).open(id),
  patch: async (id: string, patch: { title?: string; folderId?: string | null; isStarred?: boolean }) => void (await home(id).patch(id, patch)),
  trash: async (id: string) => void (await home(id).trash(id)),
  restore: async (type: Trashed['type'], id: string) => void (await home().restore(type, id)),
  purge: async (type: Trashed['type'], id: string) => void (await home().purge(type, id)),
  createFolder: async (name: string, parentId: string | null) => void (await home().createFolder(name, parentId)),
  patchFolder: async (id: string, patch: { name?: string; parentId?: string | null }) => void (await home().patchFolder(id, patch)),
  trashFolder: async (id: string) => void (await home().trashFolder(id)),
  versions: (id: string) => home(id).versions(id),
  versionGraph: (id: string, versionId: string) => home(id).versionGraph(id, versionId),
  saveVersion: async (id: string, label: string) => void (await home(id).saveVersion(id, label)),
  runs: (id: string) => home(id).runs(id),
  addRun: async (id: string, graph: Graph, summary: RunSummary, config: ScenarioConfig, scenarioId: string | null) =>
    void (isLocal(id) ? await local.addRun(id, graph, summary) : await remote.addRun(id, graph, summary, config, scenarioId)),
  pinRun: async (id: string, runId: string, isPinned: boolean) => void (await home(id).pinRun(id, runId, isPinned)),
  scenarios: (id: string) => home(id).scenarios(id),
  /** An empty scenario id means a new one. */
  saveScenario: (id: string, scenario: ScenarioChoice) => home(id).saveScenario(id, scenario),
  deleteScenario: async (id: string, scenarioId: string) => void (await home(id).deleteScenario(id, scenarioId)),
};

export const saveLocalGraph = (id: string, graph: Graph) => local.save(id, graph);

/** A crash-safe copy of a server design, kept until the server has it. */
export interface Pending {
  graph: Graph;
  baseRevision: number;
}
export const pending = {
  get: (id: string) => get<Pending>(`pending:${id}`, db),
  set: (id: string, value: Pending) => set(`pending:${id}`, value, db),
  clear: (id: string) => del(`pending:${id}`, db),
};

/** Guest work, for the import offer after signing up. */
export async function guestDesigns() {
  return Object.values(await designs()).filter((d) => !d.deletedAt && d.graph.nodes.length > 0);
}

export async function importGuestDesigns() {
  const items = await guestDesigns();
  if (!items.length) return 0;
  const existing = (await api('/folders')).folders as Folder[];
  const folderId =
    existing.find((f) => f.name === 'Imported from guest' && !f.parentId)?.id ??
    (await api('/folders', { method: 'POST', body: { name: 'Imported from guest' } })).folder.id;
  let imported = 0;
  for (let i = 0; i < items.length; i += 20) {
    const batch = items.slice(i, i + 20);
    const result = await api('/architectures/import', { method: 'POST', body: { folderId, items: batch.map((d) => ({ title: d.title, graph: d.graph, scenarios: (d.scenarios ?? []).map((s) => ({ title: s.title, story: s.story, question: s.question, ...s.config })) })) } });
    imported += result.imported.length;
    const failed = new Set(result.failed.map((x: any) => x.index));
    // Only remove what the server now has (skipped ones were already there).
    await editDesigns((all) => batch.forEach((d, index) => !failed.has(index) && delete all[d.id]));
  }
  return imported;
}
