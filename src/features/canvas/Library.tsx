import { useReactFlow } from '@xyflow/react';
import { useState } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import { DRAG_NAME, DRAG_TYPE } from './Canvas';
import { DESCRIPTIONS, NODE_NAMES } from './catalog';
import { GROUPS, match, PROVIDERS, type Item, type Provider } from './cloud';
import { InfoButton } from './InfoCard';
import { useCanvas } from './store';

const REMEMBER = 'stackplay:provider';
const savedProvider = (): Provider => {
  try {
    const saved = localStorage.getItem(REMEMBER) as Provider;
    return PROVIDERS.includes(saved) ? saved : 'Generic';
  } catch {
    return 'Generic';
  }
};

export function Library() {
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<string[]>([]);
  const [provider, setProvider] = useState(savedProvider);
  const flow = useReactFlow();
  const q = query.trim().toLowerCase();
  const narrow = window.innerWidth < 1024;

  function choose(next: Provider) {
    setProvider(next);
    try {
      localStorage.setItem(REMEMBER, next);
    } catch {
      /* private window: the choice lasts for this visit only */
    }
  }

  /** A plain component keeps its usual name; a service or extra block is named after itself. */
  const custom = (item: Item, name: string) => (name === NODE_NAMES[item.kind] ? undefined : name);

  /** Click or Enter places the node in the middle of the view, for keyboard and touch. */
  function place(item: Item, name: string) {
    const box = document.querySelector('.canvas-ground')!.getBoundingClientRect();
    const centre = flow.screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    const x0 = Math.round((centre.x - 48) / 8) * 8;
    const y0 = Math.round((centre.y - 48) / 8) * 8;
    const taken = useCanvas.getState().graph.nodes;
    // The nearest free spot to the middle, trying sideways before up and down.
    const spots = [0, 1, -1, 2, -2].flatMap((row) => [0, 1, -1, 2, -2, 3, -3].map((col) => [x0 + col * 192, y0 + row * 160] as const));
    spots.sort((a, b) => Math.hypot(a[0] - x0, (a[1] - y0) * 1.6) - Math.hypot(b[0] - x0, (b[1] - y0) * 1.6) || b[0] - a[0]);
    const [x, y] = spots.find(([sx, sy]) => !taken.some((n) => Math.abs(n.position.x - sx) < 110 && Math.abs(n.position.y - sy) < 130)) ?? [x0, y0];
    useCanvas.getState().addNode(item.kind, x, y, undefined, custom(item, name));
  }

  const groups = GROUPS.map((g) => ({
    group: g.group,
    entries: g.items.flatMap((item) => {
      const name = match(item, g.group, provider, q);
      return name ? [{ item, name }] : [];
    }),
  })).filter((g) => g.entries.length);

  return (
    <aside className="flex w-[232px] min-h-0 flex-col border-r border-line-soft flex-none bg-ink-850 max-lg:w-[56px]" aria-label="Components">
      <div className="space-y-2 px-2.5 pb-1.5 pt-2.5 max-lg:hidden">
        <div className="relative">
          <svg className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input className="input !h-8 w-full !pl-8" type="search" placeholder="Search, e.g. S3 or cache" aria-label="Search components" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="flex items-center gap-2">
          <span className="small flex-none text-slate-400">Names</span>
          {/* Our own arrow: the browser's sits against the edge and ignores padding. */}
          <span className="relative min-w-0 flex-1">
            <select className="input !h-8 w-full cursor-pointer appearance-none !pr-8" value={provider} onChange={(e) => choose(e.target.value as Provider)}>
              {PROVIDERS.map((p) => <option key={p}>{p}</option>)}
            </select>
            <svg className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 9 7 7 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        {groups.length === 0 && <p className="small px-3 text-slate-400">No component matches “{query}”.</p>}
        {groups.map((g) => {
          const open = q !== '' || !closed.includes(g.group);
          return (
            <section key={g.group}>
              <button className="label flex w-full items-center justify-between px-3 py-1.5 hover:!text-bone-100 max-lg:hidden" aria-expanded={open}
                onClick={() => setClosed(open ? [...closed, g.group] : closed.filter((c) => c !== g.group))}>
                {g.group}<span aria-hidden>{open ? '−' : '+'}</span>
              </button>
              {(open || narrow) && g.entries.map(({ item, name }) => (
                <div key={item.name} className="group relative">
                  <button
                    draggable title={item.extra ? `${name}. Simulated like ${NODE_NAMES[item.kind]}.` : `${name}. ${DESCRIPTIONS[item.kind]}`}
                    className="flex h-9 w-full cursor-grab items-center gap-2.5 pl-3 pr-8 text-left hover:bg-ink-800 active:cursor-grabbing max-lg:justify-center max-lg:!px-0"
                    onClick={() => place(item, name)}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_TYPE, item.kind);
                      e.dataTransfer.setData(DRAG_NAME, custom(item, name) ?? '');
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setDragImage(e.currentTarget.querySelector('svg')!, 12, 12);
                    }}
                  >
                    <NodeArt kind={item.kind} size={24} />
                    <span className="min-w-0 truncate text-[12.5px] text-bone-100 max-lg:hidden">{name}</span>
                  </button>
                  <InfoButton kind={item.kind} label={name} className="absolute right-2 top-[9px] opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-lg:hidden" />
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
