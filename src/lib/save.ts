/**
 * Autosave for designs that live in this browser. Server designs are saved by
 * their live session (lib/live.ts), which reports through the same status.
 */
import { create } from 'zustand';
import { useCanvas } from '../features/canvas/store';
import { saveLocalGraph } from './repo';

export type SaveStatus = 'Saved' | 'Saving' | 'Offline';

export const useSave = create<{ status: SaveStatus }>(() => ({ status: 'Saved' }));

export function startAutosave(id: string) {
  let saved = useCanvas.getState().version;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  useSave.setState({ status: 'Saved' });
  // This design's own latest graph, so a late write never picks up another design.
  const first = useCanvas.getState();
  let latest = { graph: first.graph, version: first.version };

  async function write() {
    clearTimeout(timer);
    timer = undefined;
    const { graph, version } = latest;
    if (version === saved) return;
    saved = version;
    try {
      await saveLocalGraph(id, graph);
      useSave.setState({ status: 'Saved' });
    } catch {
      useSave.setState({ status: 'Offline' });
    }
  }

  const unsubscribe = useCanvas.subscribe((s, previous) => {
    if (s.version === previous.version || stopped) return;
    latest = { graph: s.held ?? s.graph, version: s.version };
    useSave.setState({ status: 'Saving' });
    timer ??= setTimeout(write, 800);
  });
  const flushNow = () => void write();
  window.addEventListener('pagehide', flushNow);

  return {
    flush: write,
    stop() {
      if (stopped) return;
      stopped = true;
      unsubscribe();
      window.removeEventListener('pagehide', flushNow);
      flushNow();
    },
  };
}
export type Autosave = ReturnType<typeof startAutosave>;
