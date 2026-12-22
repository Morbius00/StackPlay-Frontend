import type { Graph } from '../../shared/graph';

/** What changed from `old` to `current`. Removed nodes are kept in `merged` so they can be drawn. */
export function diffGraphs(old: Graph, current: Graph) {
  const before = new Map(old.nodes.map((n) => [n.id, n]));
  const after = new Set(current.nodes.map((n) => n.id));
  const marks: Record<string, 'added' | 'removed' | 'changed'> = {};
  for (const n of current.nodes) {
    const was = before.get(n.id);
    if (!was) marks[n.id] = 'added';
    else if (was.label !== n.label || was.zone !== n.zone || JSON.stringify(was.config) !== JSON.stringify(n.config)) marks[n.id] = 'changed';
  }
  const removed = old.nodes.filter((n) => !after.has(n.id));
  for (const n of removed) marks[n.id] = 'removed';
  const edgeIds = new Set(current.edges.map((e) => e.id));
  const gone = new Set(removed.map((n) => n.id));
  const merged: Graph = {
    schemaVersion: 1,
    nodes: [...current.nodes, ...removed],
    edges: [...current.edges, ...old.edges.filter((e) => !edgeIds.has(e.id) && (gone.has(e.source) || gone.has(e.target)))],
  };
  return { marks, merged };
}
