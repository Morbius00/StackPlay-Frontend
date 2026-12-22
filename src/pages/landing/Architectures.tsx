/** The reference designs, filterable, each with its real shape. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { BrandMark } from '../../app/BrandMark';
import { Thumbnail } from '../../app/Thumbnail';
import { CATEGORY, DIFFICULTY, PRESETS } from '../../features/presets/catalog';
import { thumbOf } from '../../lib/repo';

const FILTERS = ['All', ...new Set(PRESETS.map((p) => CATEGORY[p.slug]!))];

export function Architectures() {
  const [filter, setFilter] = useState('All');
  const thumbs = useMemo(() => Object.fromEntries(PRESETS.map((p) => [p.slug, thumbOf(p.graph)])), []);
  /** The light on a card follows the pointer. */
  const follow = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
  };
  return (
    <>
      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter by industry">
        {FILTERS.map((f) => (
          <button key={f} className={`btn btn-secondary !h-8 ${filter === f ? 'chosen' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PRESETS.filter((p) => filter === 'All' || CATEGORY[p.slug] === filter).map((p) => (
          <li key={p.slug} className="enter">
            <Link to={`/explore/${p.slug}`} className="spot group flex h-full flex-col overflow-hidden" onPointerMove={follow}>
              <Thumbnail thumb={thumbs[p.slug]!} className="h-48 w-full border-b border-line-soft p-2 [&_.thumb-flow]:transition-opacity group-hover:[&_.thumb-flow]:opacity-100 group-focus-visible:[&_.thumb-flow]:opacity-100" />
              <div className="flex flex-1 flex-col p-4">
                <h3 className="h3 flex items-center gap-2.5"><BrandMark slug={p.slug} size={26} />{p.title}</h3>
                <p className="small mt-1 flex-1">{p.description}</p>
                <p className="small mt-3 flex justify-between text-slate-400"><span>{DIFFICULTY[p.slug]}</span><span>{p.scenarios.length} scenarios</span></p>
              </div>
            </Link>
          </li>
        ))}
        {filter === 'All' && (
          <li className="enter">
            <Link to="/playground" className="spot flex h-full min-h-48 flex-col justify-end p-4" onPointerMove={follow}>
              <h3 className="h3">Blank canvas</h3>
              <p className="small mt-1">Design your own system from the first component.</p>
              <p className="small mt-3 text-slate-400">All scenario types</p>
            </Link>
          </li>
        )}
      </ul>
    </>
  );
}
