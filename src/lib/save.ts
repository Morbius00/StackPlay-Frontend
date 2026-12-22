/** Autosave: this device within a second, the server every few seconds. */
import { create } from 'zustand';
import { useCanvas } from '../features/canvas/store';
import { api, ApiError } from './api';
import { isLocal, pending, saveLocalGraph } from './repo';

export type SaveStatus = 'Saved' | 'Saving' | 'Offline';

export const useSave = create<{ status: SaveStatus; conflict: boolean }>(() => ({ status: 'Saved', conflict: false }));

const SERVER_EVERY = 10_000;

export function startAutosave(id: string, revision: number) {
  let base = revision;
  let saved = useCanvas.getState().version;
  let sent = saved;
  let localTimer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let sending = false;
  useSave.setState({ status: 'Saved', conflict: false });
  // This design's own latest graph, so a late write never picks up another design.
  const first = useCanvas.getState();
  let latest = { graph: first.graph, version: first.version };

  async function writeLocal() {
    clearTimeout(localTimer);
    localTimer = undefined;
    const { graph, version } = latest;
    if (version === saved) return;
    saved = version;
    try {
      if (isLocal(id)) {
        await saveLocalGraph(id, graph);
        sent = version;
        useSave.setState({ status: 'Saved' });
      } else await pending.set(id, { graph, baseRevision: base });
    } catch {
      useSave.setState({ status: 'Offline' });
    }
  }

  async function writeServer() {
    if (isLocal(id) || sending || useSave.getState().conflict) return;
    const { graph, version } = latest;
    if (version === sent) return;
    sending = true;
    useSave.setState({ status: 'Saving' });
    try {
      const result = await api<{ revision: number }>(`/architectures/${id}/draft`, { method: 'PUT', body: { graph, baseRevision: base } });
      base = result.revision;
      sent = version;
      if (latest.version === version) await pending.clear(id);
      else await pending.set(id, { graph: latest.graph, baseRevision: base });
      useSave.setState({ status: 'Saved' });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'revision_conflict') useSave.setState({ conflict: true, status: 'Offline' });
      else useSave.setState({ status: 'Offline' });
    } finally {
      sending = false;
    }
  }

  const unsubscribe = useCanvas.subscribe((s, previous) => {
    if (s.version === previous.version || stopped) return;
    latest = { graph: s.graph, version: s.version };
    useSave.setState({ status: navigator.onLine || isLocal(id) ? 'Saving' : 'Offline' });
    localTimer ??= setTimeout(writeLocal, 800);
  });
  const interval = setInterval(writeServer, SERVER_EVERY);
  const flush = () => {
    void writeLocal().then(writeServer);
  };
  window.addEventListener('online', flush);
  window.addEventListener('pagehide', flush);

  return {
    flush: async () => {
      await writeLocal();
      await writeServer();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      unsubscribe();
      clearInterval(interval);
      window.removeEventListener('online', flush);
      window.removeEventListener('pagehide', flush);
      flush();
    },
  };
}
export type Autosave = ReturnType<typeof startAutosave>;
