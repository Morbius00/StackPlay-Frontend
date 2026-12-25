/** Everything you see of Stacky while it designs: the prompt, the cursor and the thumbs up. */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useEffect } from 'react';
import { Mascot } from '../../app/Mascot';
import { edgeCurve, NODE } from '../canvas/geometry';
import { useCanvas } from '../canvas/store';
import { runSimulation } from '../canvas/Toolbar';
import { ChatBox } from './ChatBox';
import { askStacky, stage, stopStacky, useStacky } from './store';
import { useNewFile } from './useNewFile';

const IDEAS = ['A food ordering app', 'A chat app for 10,000 users', 'A URL shortener'];

/** The design to work on. A blank draft has no id until its first change. */
export interface Target {
  designId: string | null;
  workspaceId?: string | null;
}

function PromptForm({ target, placeholder, autoFocus }: { target: Target; placeholder: string; autoFocus?: boolean }) {
  const { start, starting } = useNewFile();
  const empty = useCanvas((s) => s.graph.nodes.length === 0);

  function ask(prompt: string) {
    // A blank draft is made into a file first: building into it would reload the screen half way.
    if (target.designId) void askStacky(prompt);
    else void start(prompt, { graph: useCanvas.getState().graph, workspaceId: target.workspaceId, replace: true });
  }

  return (
    <ChatBox placeholder={placeholder} autoFocus={autoFocus} busy={starting} onSend={ask}>
      {empty && IDEAS.map((idea) => <button key={idea} type="button" className="chat-chip" disabled={starting} onClick={() => ask(idea)}>{idea}</button>)}
    </ChatBox>
  );
}

/** For the middle of an empty canvas. */
export function StackyStart({ target }: { target: Target }) {
  const status = useStacky((s) => s.status);
  if (status !== 'idle' && status !== 'error') return null;
  return (
    <div className="pointer-events-auto w-[min(460px,100%)]">
      <div className="glow-ring"><PromptForm target={target} placeholder="I want to build a food ordering app…" /></div>
    </div>
  );
}

export function StackyDock({ target }: { target: Target }) {
  const { status, open, say, note, step, total, pending, speed } = useStacky();
  const empty = useCanvas((s) => s.graph.nodes.length === 0);
  const flow = useReactFlow();

  useEffect(() => {
    stage.mounted++;
    stage.fit = (box) => void flow.fitBounds(box, { duration: 500 });
    stage.centre = () => {
      const r = document.querySelector('.canvas-ground')!.getBoundingClientRect();
      return flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    };
    return () => {
      stage.mounted--;
    };
  }, [flow]);

  // A request made on a blank draft starts once the saved design has opened.
  useEffect(() => {
    // Read afresh: the request is taken the moment it starts, so it can never be sent twice.
    const waiting = useStacky.getState().pending;
    if (waiting && waiting.id === target.designId) void askStacky(waiting.prompt);
  }, [pending, target.designId]);

  const working = status === 'thinking' || status === 'building';

  return (
    <>
      {/* Hands off while Stacky draws, so the two do not fight over the canvas. */}
      {working && <div className="absolute inset-0 z-40 cursor-progress" />}
      <div data-idle={status === 'idle' || undefined} className="stacky-dock pointer-events-none absolute bottom-3 left-3 z-50 w-[min(360px,calc(100%-24px))] [&>*]:pointer-events-auto">
        {working && (
          <div className="popover stacky-card" role="status">
            <Mascot pose={status === 'thinking' ? 'plan' : 'build'} className="stacky-face" />
            <div className="min-w-0 flex-1">
              <p className="label mono">{status === 'thinking' ? 'Stacky is thinking' : `Building ${step} of ${total}`}</p>
              <p className="small mt-1 text-bone-100">{status === 'thinking' ? 'Working out what your app needs…' : say || 'Connecting the pieces…'}</p>
            </div>
            <button className="stacky-speed mono" aria-label={`Speed ${speed}x. Change it`} title="Change speed" onClick={() => useStacky.setState({ speed: speed === 1 ? 2 : 1 })}>{speed}x</button>
            <button className="stacky-stop" aria-label="Stop" title="Stop (Esc)" onClick={stopStacky}><span /></button>
          </div>
        )}
        {(status === 'done' || status === 'error') && (
          <div className="popover flex flex-col gap-3 p-3" role="status">
            <div className="flex items-center gap-3">
              <Mascot pose={status === 'done' && total > 0 ? 'done' : 'hello'} className="stacky-face" />
              <p className="min-w-0 flex-1 text-[14px] font-medium text-bone-100">{status === 'error' ? 'That did not work' : total > 0 ? 'Your design is ready' : 'Stacky'}</p>
              <button className="close-btn flex-none self-start" aria-label="Close" onClick={() => useStacky.setState({ status: 'idle' })} />
            </div>
            <p className="small max-h-32 overflow-y-auto px-1">{note}</p>
            {status === 'done' && total > 0 && (
              <button className="btn btn-primary w-full justify-center" onClick={() => { useStacky.setState({ status: 'idle' }); runSimulation(); }}>Run it</button>
            )}
            {!empty && <PromptForm target={target} placeholder="Ask for a change…" />}
          </div>
        )}
        {status === 'idle' && (open ? (
          <div className="popover enter p-3" onKeyDownCapture={(e) => e.key === 'Escape' && useStacky.setState({ open: false })}>
            <div className="mb-2 flex items-center gap-2">
              <img src="/mascot/stacky-face.webp" alt="" className="stacky-alive" />
              <span className="flex-1 text-[13px] font-medium text-bone-100">{empty ? 'What should Stacky build?' : 'What should Stacky change?'}</span>
              <button className="close-btn" aria-label="Close" onClick={() => useStacky.setState({ open: false })} />
            </div>
            <PromptForm target={target} placeholder={empty ? 'A food ordering app…' : 'Add a cache in front of the database…'} autoFocus />
          </div>
        ) : (
          <button className="stacky-head glow-ring" aria-label="Ask Stacky" title="Ask Stacky" onClick={() => useStacky.setState({ open: true })}>
            <span><img src="/mascot/stacky-face.webp" alt="" /></span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Drawn in canvas coordinates, so it goes inside a ViewportPortal. */
export function StackyCursor() {
  const cursor = useStacky((s) => s.cursor);
  const from = useStacky((s) => s.wireFrom);
  const pressing = useStacky((s) => s.pressing);
  const { zoom } = useViewport();
  if (!cursor) return null;
  let wire: string | null = null;
  if (from) {
    // edgeCurve takes node corners; these are the two ends of the line.
    const [a, b, c, d] = edgeCurve({ x: from.x - NODE, y: from.y - NODE / 2 }, { x: cursor.x, y: cursor.y - NODE / 2 });
    wire = `M${a.x} ${a.y} C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;
  }
  return (
    <>
      {wire && <svg className="stacky-wire" width="1" height="1" aria-hidden="true"><path d={wire} /></svg>}
      <div className="stacky-cursor" style={{ transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${1 / zoom})` }} aria-hidden="true">
        {pressing && <span className="stacky-tap" />}
        <svg width="18" height="18" viewBox="0 0 16 16"><path d="M1 1l5.5 14 2-6.5L15 6.5z" fill="var(--signal-focus)" stroke="var(--ink-950)" strokeWidth="1" /></svg>
        <span className="stacky-tag"><img src="/mascot/stacky-face.webp" alt="" /><b>Stacky</b></span>
      </div>
    </>
  );
}
