/** Where Stacky puts things: left to right, the way requests travel. */
import type { Graph } from '../../shared/graph';
import type { BuildStep } from './types';

type Pt = { x: number; y: number };
const COLUMN = 232;
const ROW = 184;

/** A position for every component the steps add, keyed by the id Stacky used. */
export function layout(graph: Graph, steps: BuildStep[]): Map<string, Pt> {
  const added = steps.flatMap((s) => (s.op === 'add' ? [s] : []));
  const links = [
    ...graph.edges.map((e) => [e.source, e.target] as const),
    ...steps.flatMap((s) => (s.op === 'connect' ? [[s.from, s.to] as const] : [])),
  ];
  const at = new Map<string, Pt>();

  if (!graph.nodes.length) {
    // A new design: each component sits one column after the furthest thing calling it.
    const column = new Map(added.map((s) => [s.id, 0]));
    // Bounded, so a loop in the design cannot run for ever.
    for (let pass = 0; pass < added.length; pass++) {
      let moved = false;
      for (const [from, to] of links) {
        const next = (column.get(from) ?? 0) + 1;
        if (next > (column.get(to) ?? 0) && next < added.length) {
          column.set(to, next);
          moved = true;
        }
      }
      if (!moved) break;
    }
    const columns = [...new Set(column.values())].sort((a, b) => a - b);
    columns.forEach((c, i) => {
      const height = (id: string) => {
        const parents = links.filter(([, to]) => to === id).flatMap(([from]) => at.get(from)?.y ?? []);
        return parents.length ? parents.reduce((a, b) => a + b, 0) / parents.length : 0;
      };
      // Members of a group stay next to each other, so one frame can hold them.
      const inColumn = added.filter((s) => column.get(s.id) === c);
      const groupHeight = new Map(inColumn.map((s) => [s.group ?? s.id, height(s.id)]));
      inColumn.sort((a, b) => groupHeight.get(a.group ?? a.id)! - groupHeight.get(b.group ?? b.id)! || (a.group ?? a.id).localeCompare(b.group ?? b.id) || height(a.id) - height(b.id));
      inColumn.forEach((s, row) => at.set(s.id, { x: i * COLUMN, y: (row - (inColumn.length - 1) / 2) * ROW }));
    });
  } else {
    // A change: existing components stay put, new ones go beside their neighbours.
    const taken = new Map(graph.nodes.map((n) => [n.id, n.position]));
    const right = Math.max(...graph.nodes.map((n) => n.position.x));
    for (const s of added) {
      const before = links.filter(([, to]) => to === s.id).flatMap(([from]) => taken.get(from) ?? []);
      const after = links.filter(([from]) => from === s.id).flatMap(([, to]) => taken.get(to) ?? []);
      const x = before.length ? Math.max(...before.map((p) => p.x)) + COLUMN : after.length ? Math.min(...after.map((p) => p.x)) - COLUMN : right + COLUMN;
      let y = (before[0] ?? after[0] ?? graph.nodes[0]!.position).y;
      while ([...taken.values()].some((p) => Math.abs(p.x - x) < 180 && Math.abs(p.y - y) < 160)) y += ROW;
      taken.set(s.id, { x, y });
      at.set(s.id, { x, y });
    }
  }
  // The canvas snaps to 8px.
  for (const [id, p] of at) at.set(id, { x: Math.round(p.x / 8) * 8, y: Math.round(p.y / 8) * 8 });
  return at;
}

/** Groups worth drawing: two or more members, in a box that holds nothing else and crosses no other. */
export function tidyGroups(graph: Graph, steps: BuildStep[], places: Map<string, Pt>): Set<string> {
  const nodes = [
    ...graph.nodes.map((n) => ({ id: n.id, group: n.group, ...n.position })),
    ...steps.flatMap((s) => (s.op === 'add' && places.has(s.id) ? [{ id: s.id, group: s.group, ...places.get(s.id)! }] : [])),
  ];
  const keep = new Set<string>();
  const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const name of new Set(nodes.flatMap((n) => (n.group ? [n.group] : [])))) {
    const members = nodes.filter((n) => n.group === name);
    const box = {
      left: Math.min(...members.map((n) => n.x)), right: Math.max(...members.map((n) => n.x)),
      top: Math.min(...members.map((n) => n.y)), bottom: Math.max(...members.map((n) => n.y)),
    };
    const inside = nodes.some((n) => n.group !== name && n.x >= box.left && n.x <= box.right && n.y >= box.top && n.y <= box.bottom);
    const crosses = boxes.some((o) => box.left <= o.right && o.left <= box.right && box.top <= o.bottom && o.top <= box.bottom);
    if (members.length < 2 || inside || crosses) continue;
    keep.add(name);
    boxes.push(box);
  }
  return keep;
}
