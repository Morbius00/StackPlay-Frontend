import { NodeArt } from '../../assets/nodes/NodeArt';
import type { NodeKind } from '../../shared/graph';
import { NODE_NAMES } from './catalog';
import { EXPLAIN } from './explain';
import { useCanvas } from './store';

export function InfoButton({ kind, label, className = '' }: { kind: NodeKind; label: string; className?: string }) {
  return (
    <button
      type="button" className={`info-btn nodrag nopan ${className}`} aria-label={`What is ${label}?`} title="What is this?"
      onClick={(e) => {
        e.stopPropagation();
        useCanvas.setState({ info: kind, panelFor: null });
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      i
    </button>
  );
}

export function InfoCard() {
  const kind = useCanvas((s) => s.info);
  if (!kind) return null;
  const e = EXPLAIN[kind];
  return (
    <div className="popover enter absolute left-4 top-20 z-30 max-h-[calc(100%-96px)] w-[320px] max-w-[calc(100%-32px)] overflow-y-auto p-4" role="dialog" aria-label={`About ${NODE_NAMES[kind]}`}>
      <div className="flex items-center gap-3">
        <NodeArt kind={kind} size={40} />
        <h3 className="flex-1 text-[15px] leading-6">{NODE_NAMES[kind]}</h3>
        <button className="btn btn-ghost btn-icon !h-6 !w-6" aria-label="Close" autoFocus onClick={() => useCanvas.setState({ info: null })}>×</button>
      </div>
      <p className="mt-3 text-[14px] leading-[22px] text-bone-100">{e.what}</p>
      <dl className="small mt-3 space-y-3 border-t border-line-soft pt-3">
        {[['Think of it as', e.likeA], ['Why it is here', e.why], ['If it stops', e.ifItFails]].map(([term, text]) => (
          <div key={term}>
            <dt className="text-slate-400">{term}</dt>
            <dd className="text-slate-300">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
