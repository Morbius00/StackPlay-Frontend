import { useReactFlow } from '@xyflow/react';
import { useState } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import type { NodeKind } from '../../shared/graph';
import { DRAG_TYPE } from './Canvas';
import { DESCRIPTIONS, LIBRARY, NODE_NAMES } from './catalog';
import { InfoButton } from './InfoCard';
import { useCanvas } from './store';

export function Library() {
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<string[]>([]);
  const flow = useReactFlow();
  const q = query.trim().toLowerCase();

  /** Click or Enter places the node in the middle of the view, for keyboard and touch. */
  function place(kind: NodeKind) {
    const box = document.querySelector('.canvas-ground')!.getBoundingClientRect();
    const centre = flow.screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    const x0 = Math.round((centre.x - 48) / 8) * 8;
    const y0 = Math.round((centre.y - 48) / 8) * 8;
    const taken = useCanvas.getState().graph.nodes;
    // The nearest free spot to the middle, trying sideways before up and down.
    const spots = [0, 1, -1, 2, -2].flatMap((row) => [0, 1, -1, 2, -2, 3, -3].map((col) => [x0 + col * 192, y0 + row * 160] as const));
    spots.sort((a, b) => Math.hypot(a[0] - x0, (a[1] - y0) * 1.6) - Math.hypot(b[0] - x0, (b[1] - y0) * 1.6) || b[0] - a[0]);
    const [x, y] = spots.find(([sx, sy]) => !taken.some((n) => Math.abs(n.position.x - sx) < 110 && Math.abs(n.position.y - sy) < 130)) ?? [x0, y0];
    useCanvas.getState().addNode(kind, x, y);
  }

  const groups = LIBRARY.map((g) => ({ ...g, kinds: g.kinds.filter((k) => !q || `${NODE_NAMES[k]} ${g.group}`.toLowerCase().includes(q)) })).filter((g) => g.kinds.length);

  return (
    <aside className="flex w-[264px] min-h-0 flex-col border-r border-line-soft flex-none bg-ink-850 max-lg:w-[76px]" aria-label="Components">
      <div className="p-3 max-lg:hidden">
        <input className="input" type="search" placeholder="Search components" aria-label="Search components" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {groups.length === 0 && <p className="small px-4 text-slate-400">No component matches “{query}”.</p>}
        {groups.map((g) => {
          const open = q !== '' || !closed.includes(g.group);
          return (
            <section key={g.group}>
              <button className="label flex w-full items-center justify-between px-4 py-2 hover:!text-bone-100 max-lg:hidden" aria-expanded={open}
                onClick={() => setClosed(open ? [...closed, g.group] : closed.filter((c) => c !== g.group))}>
                {g.group}<span aria-hidden>{open ? '−' : '+'}</span>
              </button>
              {(open || window.innerWidth < 1024) && g.kinds.map((kind) => (
                <div key={kind} className="group relative">
                <button
                  draggable title={window.innerWidth < 1024 ? NODE_NAMES[kind] : undefined}
                  className="flex h-14 w-full cursor-grab items-center gap-3 pl-4 pr-9 text-left hover:bg-ink-800 active:cursor-grabbing max-lg:justify-center max-lg:!px-0"
                  onClick={() => place(kind)}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_TYPE, kind);
                    e.dataTransfer.effectAllowed = 'copy';
                    e.dataTransfer.setDragImage(e.currentTarget.querySelector('svg')!, 22, 22);
                  }}
                >
                  <NodeArt kind={kind} size={40} />
                  <span className="min-w-0 max-lg:hidden">
                    <span className="block truncate text-[13px] leading-5 text-bone-100">{NODE_NAMES[kind]}</span>
                    <span className="hidden truncate text-[12px] leading-4 text-slate-400 group-hover:block group-focus-visible:block">{DESCRIPTIONS[kind]}</span>
                  </span>
                </button>
                <InfoButton kind={kind} label={NODE_NAMES[kind]} className="absolute right-3 top-[19px] opacity-60 group-hover:opacity-100 max-lg:hidden" />
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
