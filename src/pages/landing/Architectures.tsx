/** A few of the reference designs, each with its real shape. All of them are on Explore. */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { BrandLogo } from '../../app/BrandLogo';
import { Thumbnail } from '../../app/Thumbnail';
import { CATEGORY, presetsAt } from '../../features/presets/catalog';
import { thumbOf } from '../../lib/repo';
import { useUi } from '../../lib/ui';

/** The best-known systems go on the front page, in this order. */
const SHOWN = ['chatgpt', 'claude', 'netflix', 'uber', 'chat', 'streaming'];

export function Architectures() {
  const detail = useUi((s) => s.detail);
  const presets = useMemo(() => SHOWN.map((slug) => presetsAt(detail).find((p) => p.slug === slug)!), [detail]);
  const thumbs = useMemo(() => Object.fromEntries(presets.map((p) => [p.slug, thumbOf(p.graph)])), [presets]);
  return (
    <ul className="lp-bento lp-presets">
      {presets.map((p) => (
        <li key={p.slug} className="lp-cell !p-0">
          <Link to={`/explore/${p.slug}`} className="group flex h-full flex-col">
            <Thumbnail thumb={thumbs[p.slug]!} className="h-44 w-full !bg-transparent p-3" />
            <div className="border-t border-line-soft p-5">
              <h3 className="brand-title"><BrandLogo slug={p.slug} title={p.title} scale={0.8} /></h3>
              <p className="small mt-2 flex justify-between text-slate-400"><span>{CATEGORY[p.slug]}</span><span className="transition-transform group-hover:translate-x-1">Run it →</span></p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
