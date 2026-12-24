import { useEffect, useRef } from 'react';
import { NodeArt } from '../../assets/nodes/NodeArt';
import type { NodeKind } from '../../shared/graph';
import { NODE_NAMES } from './catalog';
import { EXPLAIN } from './explain';
import { useCanvas } from './store';

/** Shows the card while the pointer or keyboard focus is on it, and only then. */
export function InfoButton({ kind, label, className = '' }: { kind: NodeKind; label: string; className?: string }) {
  const open = useRef(false);
  const show = () => {
    open.current = true;
    useCanvas.setState({ info: kind });
  };
  const hide = () => {
    if (!open.current) return;
    open.current = false;
    useCanvas.setState({ info: null });
  };
  // A button that goes away while hovered never hears the pointer leave.
  useEffect(() => hide, []);
  return (
    <button
      type="button" className={`info-btn nodrag nopan ${className}`} aria-label={`What is ${label}?`}
      onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}
      // A tap has no hover; focusing shows the card until the next tap elsewhere.
      onClick={(e) => {
        e.stopPropagation();
        e.currentTarget.focus();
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
    <div className="popover enter pointer-events-none absolute left-4 top-20 z-40 w-[320px] max-w-[calc(100%-32px)] p-4" role="tooltip" aria-label={`About ${NODE_NAMES[kind]}`}>
      <div className="flex items-center gap-3">
        <NodeArt kind={kind} size={40} />
        <h3 className="flex-1 text-[15px] leading-6">{NODE_NAMES[kind]}</h3>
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
