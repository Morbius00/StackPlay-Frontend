/** Other people in the design: who is here, where they point, what they hold. */
import { useViewport } from '@xyflow/react';
import { useAuth } from '../../lib/auth';
import { colourOf, useLive, type Peer } from '../../lib/live';
import { NODE } from './geometry';
import { useCanvas } from './store';

const initial = (name: string) => name.slice(0, 1).toUpperCase();

export function Avatars() {
  const peers = useLive((s) => s.peers);
  const me = useAuth((s) => s.user);
  // One face per person, even with several tabs open.
  const people = [...new Map(peers.filter((p) => !p.userId || p.userId !== me?.id).map((p) => [p.userId ?? p.id, p])).values()];
  if (!people.length) return null;
  const label = (p: Peer) => `${p.name}, ${p.role === 'viewer' ? 'viewing' : 'can edit'}`;
  return (
    <ul className="flex flex-none -space-x-1.5" aria-label="Also here">
      {people.slice(0, 6).map((p) => (
        <li key={p.id} title={label(p)} aria-label={label(p)} className="grid h-7 w-7 place-items-center rounded-full border-2 border-ink-850 text-[12px] font-medium text-ink-950" style={{ background: colourOf(p) }}>
          {initial(p.name)}
        </li>
      ))}
      {people.length > 6 && <li className="grid h-7 w-7 place-items-center rounded-full border-2 border-ink-850 bg-ink-700 text-[11px]">+{people.length - 6}</li>}
    </ul>
  );
}

/** Drawn in canvas coordinates, so it goes inside a ViewportPortal. */
export function Presence() {
  const peers = useLive((s) => s.peers);
  const nodes = useCanvas((s) => s.graph.nodes);
  const { zoom } = useViewport();
  return (
    <>
      {peers.flatMap((p) =>
        p.selected.flatMap((id) => {
          const node = nodes.find((n) => n.id === id);
          return node
            ? [<div key={`${p.id}:${id}`} className="pointer-events-none absolute rounded-2xl border-2" style={{ left: node.position.x - 5, top: node.position.y - 5, width: NODE + 10, height: NODE + 10, borderColor: colourOf(p) }} />]
            : [];
        }),
      )}
      {peers.map((p) =>
        p.cursor ? (
          // Scaled against the zoom so a pointer is always the same size on screen.
          <div key={p.id} className="pointer-events-none absolute left-0 top-0 z-[1000] origin-top-left transition-transform duration-75 ease-linear" style={{ transform: `translate(${p.cursor.x}px, ${p.cursor.y}px) scale(${1 / zoom})` }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 1l5.5 14 2-6.5L15 6.500z" fill={colourOf(p)} stroke="var(--ink-950)" strokeWidth="1" /></svg>
            <span className="absolute left-3 top-3 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] leading-4 text-ink-950" style={{ background: colourOf(p) }}>{p.name}</span>
          </div>
        ) : null,
      )}
    </>
  );
}
