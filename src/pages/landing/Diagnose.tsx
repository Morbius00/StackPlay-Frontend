/** Three common incidents: what you see, why it happens and what to try. */
import { useState } from 'react';
import { Link } from 'react-router';
import { NodeArt } from '../../assets/nodes/NodeArt';
import type { NodeKind } from '../../shared/graph';

const INCIDENTS: { name: string; kind: NodeKind; node: string; reading: string; health: string; cause: string; detail: string; fixes: string[]; slug: string }[] = [
  { name: 'Database saturation', kind: 'sqlDb', node: 'Database', reading: '140% utilisation', health: 'overloaded', slug: 'swiggy',
    cause: 'The database ran out of capacity first', detail: 'Every read went straight to it. Once it was full, requests queued in the API and then timed out.',
    fixes: ['Put a cache in front of the reads', 'Add a read replica or a larger instance'] },
  { name: 'Cache flush', kind: 'cache', node: 'Menu cache', reading: 'hit rate 0%', health: 'strained', slug: 'streaming',
    cause: 'A cold cache sent every read to the database', detail: 'The load the cache had been absorbing arrived all at once, and stayed until the cache warmed up.',
    fixes: ['Size the database to survive a cold start', 'Warm the cache before it takes traffic'] },
  { name: 'Retry storm', kind: 'gateway', node: 'API gateway', reading: 'traffic 3x normal', health: 'overloaded', slug: 'swiggy',
    cause: 'Retries multiplied the load on a slow service', detail: 'Each timed out request was sent again, so a slowdown in one place became an overload everywhere behind it.',
    fixes: ['Back off between retries', 'Add a circuit breaker so calls fail fast'] },
];

export function Diagnose() {
  const [i, setI] = useState(0);
  const it = INCIDENTS[i]!;
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Example incidents">
        {INCIDENTS.map((x, k) => <button key={x.name} className={`btn btn-secondary !h-8 ${k === i ? 'chosen' : ''}`} aria-pressed={k === i} onClick={() => setI(k)}>{x.name}</button>)}
      </div>
      <div key={i} className="enter mt-6 flex flex-wrap items-start gap-10">
        <div className="sp-node sp-front mt-6 flex-none" data-health={it.health} aria-hidden="true">
          <div className="sp-body"><NodeArt kind={it.kind} className="sp-art" /></div>
          <div className="sp-ring" />
          <div className="absolute left-1/2 top-[104px] w-36 -translate-x-1/2 text-center">
            <div className="label !text-slate-300">{it.node}</div>
            <div className={`mono text-[12px] leading-4 ${it.health === 'overloaded' ? 'text-bad' : 'text-warn'}`}>{it.reading}</div>
          </div>
        </div>
        <figure className="surface min-w-[260px] flex-1 p-5">
          <figcaption className="small text-slate-400">Example of a coach report</figcaption>
          <p className="mt-3 text-[16px] text-bone-100">{it.cause}</p>
          <p className="small mt-2">{it.detail}</p>
          <p className="small mt-4 text-slate-400">What to try</p>
          <ul className="small mt-1 list-disc pl-4">{it.fixes.map((f) => <li key={f}>{f}</li>)}</ul>
          <Link to={`/explore/${it.slug}`} className="btn btn-secondary mt-5 !h-8">Reproduce it yourself</Link>
        </figure>
      </div>
    </div>
  );
}
