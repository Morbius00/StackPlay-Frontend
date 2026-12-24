/** A few of the reference designs, each with its real shape. All of them are on Explore. */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { BrandMark } from '../../app/BrandMark';
import { Thumbnail } from '../../app/Thumbnail';
import { CATEGORY, PRESETS } from '../../features/presets/catalog';
import { thumbOf } from '../../lib/repo';

const SHOWN = PRESETS.slice(0, 6);

export function Architectures() {
  const thumbs = useMemo(() => Object.fromEntries(SHOWN.map((p) => [p.slug, thumbOf(p.graph)])), []);
  return (
    <ul className="lp-bento lp-presets">
      {SHOWN.map((p) => (
        <li key={p.slug} className="lp-cell !p-0">
          <Link to={`/explore/${p.slug}`} className="group flex h-full flex-col">
            <Thumbnail thumb={thumbs[p.slug]!} className="h-44 w-full !bg-transparent p-3" />
            <div className="border-t border-line-soft p-5">
              <h3 className="flex items-center gap-2.5 text-[15px] text-bone-100"><BrandMark slug={p.slug} size={26} />{p.title}</h3>
              <p className="small mt-2 flex justify-between text-slate-400"><span>{CATEGORY[p.slug]}</span><span className="transition-transform group-hover:translate-x-1">Run it →</span></p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
