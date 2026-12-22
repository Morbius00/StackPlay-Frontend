import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { BrandMark } from '../app/BrandMark';
import { Thumbnail } from '../app/Thumbnail';
import { TopBar } from '../app/ui';
import { CATEGORY, DIFFICULTY, DISCLAIMER, PRESETS } from '../features/presets/catalog';
import { thumbOf } from '../lib/repo';

const FILTERS = ['All', ...new Set(PRESETS.map((p) => CATEGORY[p.slug]!))];

export default function Explore() {
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, f === 'All' ? PRESETS.length : PRESETS.filter((p) => CATEGORY[p.slug] === f).length])), []);
  // The category menu closes on Escape, or on a click anywhere outside it.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const thumbs = useMemo(() => Object.fromEntries(PRESETS.map((p) => [p.slug, thumbOf(p.graph)])), []);
  const q = query.trim().toLowerCase();
  const list = PRESETS.filter((p) => (filter === 'All' || CATEGORY[p.slug] === filter) && (!q || `${p.title} ${p.description} ${CATEGORY[p.slug]}`.toLowerCase().includes(q)));
  /** The light on a card follows the pointer. */
  const follow = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
  };
  return (
    <div className="relative overflow-x-clip">
      <div className="docs-glow" aria-hidden="true" />
      <TopBar floating />
      <main className="relative mx-auto max-w-[1120px] px-5 pb-24 pt-28">
        <header className="enter max-w-[720px]">
          <span className="docs-pill">{PRESETS.length} architectures</span>
          <h1 className="mt-4 text-balance text-[40px] font-medium leading-[44px] tracking-[-0.03em] sm:text-[48px] sm:leading-[52px]">
            Systems to run and <span className="font-[family-name:var(--font-accent)] font-normal italic">break</span>
          </h1>
          <p className="mt-3 text-[16px] leading-7">Ready-made designs from products you know. Read one, predict what fails, then send it traffic.</p>
        </header>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <label className="docs-search w-full sm:w-[300px]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search, like “ride” or “cache”" aria-label="Search architectures" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
          </label>
          <div ref={menu} className="relative">
            <button type="button" className="filter-add" aria-haspopup="true" aria-expanded={open} data-active={filter !== 'All' || undefined} onClick={() => setOpen(!open)}>
              <span className="filter-plus" aria-hidden="true">+</span>
              {filter === 'All' ? 'Category' : filter}
            </button>
            {filter !== 'All' && <button type="button" className="filter-clear" aria-label="Clear category" onClick={() => setFilter('All')}>×</button>}
            {open && (
              <div className="filter-menu" role="group" aria-label="Category">
                {FILTERS.map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} className="filter-option" onClick={() => { setFilter(f); setOpen(false); }}>
                    <span>{f}</span>
                    <span className="mono text-[12px] text-slate-500">{counts[f]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => (
            <li key={p.slug} className="enter" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <Link to={`/explore/${p.slug}`} className="explore-card group" onPointerMove={follow}>
                <div className="relative">
                  <Thumbnail thumb={thumbs[p.slug]!} className="explore-thumb aspect-[16/9] w-full [&_.thumb-flow]:opacity-0 [&_.thumb-flow]:transition-opacity group-hover:[&_.thumb-flow]:opacity-100 group-focus-visible:[&_.thumb-flow]:opacity-100" />
                  <BrandMark slug={p.slug} size={44} className="absolute left-3.5 top-3.5" />
                  <span className="level-chip absolute right-3.5 top-3.5" data-level={DIFFICULTY[p.slug]}>{DIFFICULTY[p.slug]}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <span className="small text-slate-400">{CATEGORY[p.slug]}</span>
                  <h2 className="h3 mt-1">{p.title}</h2>
                  <p className="small mt-1.5 flex-1 text-slate-400">{p.description}</p>
                  <p className="small mt-4 flex items-center justify-between text-slate-400">
                    <span>{p.scenarios.length} scenarios · {p.graph.nodes.length} components</span>
                    <span className="explore-open">Open <span aria-hidden="true">→</span></span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p className="docs-card mt-8 px-6 py-8">Nothing matches. Try “food”, “ride” or “cache”, or clear the filter.</p>}
        <p className="small mt-16 text-slate-400">{DISCLAIMER} Logos belong to their owners.</p>
      </main>
    </div>
  );
}
