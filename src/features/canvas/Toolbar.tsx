import { useReactFlow, useViewport } from '@xyflow/react';
import { useState } from 'react';
import { useMatch } from 'react-router';
import { useUi } from '../../lib/ui';
import { FRAME } from './Canvas';
import { setRunLength, sim, useSim } from '../simulation/store';
import { useCanvas } from './store';
import { tourSteps } from './tour';

const Icon = ({ d, fill }: { d: string; fill?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function runSimulation() {
  const { graph } = useCanvas.getState();
  if (graph.nodes.some((n) => n.kind === 'users')) sim.start(graph);
}

const LENGTHS = [10, 15, 30, 60, 120, 300, 600];
const lengthLabel = (s: number) => (s < 60 || s % 60 ? `${s}s` : `${s / 60} min`);

/** How long a run lasts. Fixed once it has started. */
function RunLength() {
  const seconds = useSim((s) => s.traffic.durationSeconds);
  const busy = useSim((s) => s.status === 'running' || s.status === 'paused');
  const options = [...new Set([...LENGTHS, seconds])].sort((a, b) => a - b);
  return (
    <select className="run-length select-arrow mono" aria-label="Run length" title={busy ? 'Reset the run to change its length' : 'How long the run lasts'} value={seconds} disabled={busy} onChange={(e) => setRunLength(Number(e.target.value))}>
      {options.map((s) => <option key={s} value={s}>{lengthLabel(s)}</option>)}
    </select>
  );
}

export function Toolbar({ status: saveStatus, onSaveVersion }: { status?: string; onSaveVersion?: () => void }) {
  const status = useSim((s) => s.status);
  const speed = useSim((s) => s.speed);
  const progress = useSim((s) => (s.snapshot ? s.snapshot.t / s.snapshot.durationSeconds : 0));
  const canTour = useCanvas((s) => tourSteps(s.graph).length > 0);
  // Something is failing that was done by hand or by a scenario, and can be undone.
  const broken = useSim((s) =>
    (s.status === 'running' || s.status === 'paused') &&
    (Object.values(s.snapshot?.nodes ?? {}).some((n) => (n.health === 'down' && n.restartingIn === undefined) || n.slow !== undefined) ||
      Object.values(s.snapshot?.edges ?? {}).some((e) => e.blocked && e.rate === 0)));
  const hasUsers = useCanvas((s) => s.graph.nodes.some((n) => n.kind === 'users'));
  const canUndo = useCanvas((s) => s.past.length > 0);
  const canRedo = useCanvas((s) => s.future.length > 0);
  const readOnly = useCanvas((s) => s.readOnly);
  const flow = useReactFlow();
  const { zoom } = useViewport();
  const prefs = useUi();
  const [view, setView] = useState(false);
  // Only the ready-made designs come in a simple and a detailed level.
  const isPreset = !!useMatch('/explore/:slug');
  const running = status === 'running';

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-col items-center gap-2 px-3">
      <div className="popover pointer-events-auto relative flex !rounded-2xl items-center gap-1 px-2 py-1.5 max-w-full flex-wrap justify-center" role="toolbar" aria-label="Simulation">
        <button
          className="btn btn-primary !h-9 flex-none !rounded-[10px] !px-3.5"
          aria-label={running ? 'Pause' : status === 'paused' ? 'Resume' : 'Run'}
          title={!hasUsers ? 'Add a Users node to run traffic.' : running ? 'Pause (space)' : 'Run (space)'}
          disabled={!hasUsers}
          onClick={() => (running ? sim.pause() : status === 'paused' ? sim.resume() : runSimulation())}
        >
          <Icon fill d={running ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 3l8 5-8 5z'} />
          {running ? 'Pause' : status === 'paused' ? 'Resume' : 'Run'}
        </button>
        <button className="btn btn-ghost btn-icon" aria-label="Reset run" title="Reset" disabled={status === 'idle'} onClick={() => sim.reset()}>
          <Icon d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5V5h2.5" />
        </button>
        <div className="mx-1 flex" role="group" aria-label="Speed">
          {[0.5, 1, 2, 5].map((s) => (
            <button key={s} className={`btn !h-8 !px-2 mono ${speed === s ? 'bg-ink-700 !text-bone-50' : 'btn-ghost !text-slate-400'}`} aria-pressed={speed === s} onClick={() => sim.setSpeed(s)}>{s}x</button>
          ))}
        </div>
        <RunLength />
        {broken && <button className="btn btn-secondary !h-8 !px-2" onClick={() => sim.inject({ type: 'restoreAll', quick: true })}>Restore all</button>}
        {!readOnly && (
          <>
            <span className="mx-1 h-5 w-px bg-line max-md:hidden" />
            <button className="btn btn-ghost btn-icon max-md:!hidden" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={() => useCanvas.getState().undo()}><Icon d="M6 3L3 6l3 3M3 6h6a4 4 0 0 1 0 8H7" /></button>
            <button className="btn btn-ghost btn-icon max-md:!hidden" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={() => useCanvas.getState().redo()}><Icon d="M10 3l3 3-3 3M13 6H7a4 4 0 0 0 0 8h2" /></button>
          </>
        )}
        <span className="mx-1 h-5 w-px bg-line" />
        <button className="btn btn-ghost !h-8 !px-2 mono" title="Fit everything in view" onClick={() => flow.fitView(FRAME)}>{Math.round(zoom * 100)}%</button>
        <button className="btn btn-ghost !h-8 !px-2" aria-expanded={view} onClick={() => setView(!view)}>View</button>
        {onSaveVersion && <button className="btn btn-ghost !h-8 !px-2 max-md:!hidden" onClick={onSaveVersion}>Save version</button>}
        {saveStatus && <span className={`small px-2 max-xl:hidden ${saveStatus === 'Offline' ? 'text-warn' : 'text-slate-400'}`} role="status">{saveStatus}</span>}

        {running && <span className="absolute bottom-0 left-4 right-4 h-px"><span className="block h-px bg-ok" style={{ width: `${progress * 100}%` }} /></span>}
        {view && (
          <div className="popover absolute right-0 top-[calc(100%+8px)] w-72 space-y-3 p-3">
            {isPreset && (
              <div className="small flex items-center justify-between border-b border-line-soft pb-3">
                <span>Design</span>
                <div className="flex" role="group" aria-label="Level of detail">
                  {([['Simple', false], ['Detailed', true]] as const).map(([label, value]) => (
                    <button key={label} className={`btn !h-8 !px-3 ${prefs.detail === value ? 'bg-ink-700 !text-bone-50' : 'btn-ghost !text-slate-400'}`} aria-pressed={prefs.detail === value} onClick={() => prefs.set({ detail: value })}>{label}</button>
                  ))}
                </div>
              </div>
            )}
            {([
              ['Run log', !prefs.hideGuide, (v: boolean) => prefs.set({ hideGuide: !v })],
              ['Lower effects', prefs.lowEffects, (v: boolean) => prefs.set({ lowEffects: v })],
              ['Reduce motion', prefs.motion === 'reduced', (v: boolean) => prefs.set({ motion: v ? 'reduced' : 'system' })],
              ['Colour-blind colours', prefs.safeColours, (v: boolean) => prefs.set({ safeColours: v })],
            ] as const).map(([label, on, set]) => (
              <div key={label} className="flex items-center justify-between small">
                <span>{label}</span>
                <button role="switch" aria-checked={on} aria-label={label} className="toggle" onClick={() => set(!on)} />
              </div>
            ))}
            <ul className="small flex items-center justify-between border-t border-line-soft pt-3 text-slate-400" aria-label="Legend">
              <li className="flex items-center gap-1.5"><span className="key-request" />Request</li>
              <li className="flex items-center gap-1.5"><span className="key-reply" />Response</li>
              <li className="flex items-center gap-1.5"><span className="key-failed" />Error</li>
            </ul>
            {canTour && (
              <button className="btn btn-secondary !h-8 w-full" onClick={() => { setView(false); if (running) sim.pause(); useCanvas.setState({ tour: 0, panelFor: null, info: null }); }}>
                Walkthrough
              </button>
            )}
          </div>
        )}
      </div>
      {!hasUsers && <p className="users-tip small popover px-3 py-1">Add a Users node to run traffic.</p>}
    </div>
  );
}
