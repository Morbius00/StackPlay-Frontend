/** Every building block, explained. Pick one to read what it does and what happens without it. */
import { useState } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import { LIBRARY, NODE_NAMES } from '../../features/canvas/catalog';
import { EXPLAIN } from '../../features/canvas/explain';
import type { NodeKind } from '../../shared/graph';

export const COMPONENT_COUNT = LIBRARY.reduce((n, g) => n + g.kinds.length, 0);

export function Explorer() {
  const [kind, setKind] = useState<NodeKind>('loadBalancer');
  const info = EXPLAIN[kind];
  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-5">
        {LIBRARY.map((group) => (
          <div key={group.group} className="grid gap-2 sm:grid-cols-[104px_minmax(0,1fr)]">
            <h3 className="small pt-2 text-slate-400">{group.group}</h3>
            <div className="flex flex-wrap gap-2">
              {group.kinds.map((k) => (
                <button key={k} className={`chip ${kind === k ? 'chosen' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  <NodeArt kind={k} size={24} />{NODE_NAMES[k]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="surface self-start p-6 lg:sticky lg:top-20" aria-live="polite">
        <div key={kind} className="enter">
          <div className="flex items-center gap-5">
            <div className="sp-node flex-none" data-health="idle" aria-hidden="true">
              <div className="sp-body"><NodeArt kind={kind} className="sp-art" /></div>
              <div className="sp-ring" />
            </div>
            <h3 className="h2">{NODE_NAMES[kind]}</h3>
          </div>
          <p className="mt-5 text-[16px] leading-7 text-bone-100">{info.what}</p>
          <dl className="mt-4 space-y-3">
            {([['Think of it as', info.likeA], ['Why it is used', info.why], ['If it fails', info.ifItFails]] as const).map(([term, text]) => (
              <div key={term} className="border-t border-line-soft pt-3">
                <dt className="small text-slate-400">{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
