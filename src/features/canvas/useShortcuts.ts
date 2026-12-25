import { useEffect } from 'react';
import { sim, useSim } from '../simulation/store';
import { useCanvas } from './store';
import { busy, stopStacky } from '../stacky/store';
import { runSimulation } from './Toolbar';

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable], dialog')) return;
      // While Stacky is building, the keyboard can only stop it.
      if (busy()) return void (e.key === 'Escape' && stopStacky());
      const s = useCanvas.getState();
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const focused = target.closest<HTMLElement>('.react-flow__node')?.dataset.id;
      const chosen = s.selected.length ? s.selected : focused ? [focused] : [];

      if (e.key === 'Escape') useCanvas.setState({ panelFor: null, info: null, selected: [], selectedEdges: [] });
      else if (e.key === 'Enter' && focused) useCanvas.setState({ panelFor: focused });
      else if (e.key === ' ' && !target.closest('button, a')) {
        e.preventDefault();
        const status = useSim.getState().status;
        if (status === 'running') sim.pause();
        else if (status === 'paused') sim.resume();
        else runSimulation();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && (chosen.length || s.selectedEdges.length)) {
        e.preventDefault();
        s.remove(chosen, s.selectedEdges);
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        s.redo();
      } else if (mod && key === 'c') s.copy();
      else if (mod && key === 'v') s.paste();
      else if (mod && key === 'd' && chosen.length) {
        e.preventDefault();
        s.select(chosen);
        useCanvas.getState().copy();
        useCanvas.getState().paste();
      } else if (mod && key === 'g' && !s.readOnly && chosen.length) {
        e.preventDefault();
        if (e.shiftKey) s.setGroup(chosen, null);
        else useCanvas.setState({ naming: chosen });
      } else if (mod && key === 'a') {
        e.preventDefault();
        s.select(s.graph.nodes.map((n) => n.id), []);
      } else if (e.key.startsWith('Arrow') && chosen.length && !s.readOnly) {
        e.preventDefault();
        const by = e.shiftKey ? 24 : 8;
        const dx = e.key === 'ArrowLeft' ? -by : e.key === 'ArrowRight' ? by : 0;
        const dy = e.key === 'ArrowUp' ? -by : e.key === 'ArrowDown' ? by : 0;
        if (!e.repeat) s.checkpoint();
        s.move(Object.fromEntries(s.graph.nodes.filter((n) => chosen.includes(n.id)).map((n) => [n.id, { x: n.position.x + dx, y: n.position.y + dy }])));
      }
    };
    // Capture, so React Flow's own arrow handling does not move nodes twice.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
