/** The walkthrough: the links in the order a request meets them. */
import type { Graph, GraphEdge } from '../../shared/graph';

export function tourSteps(graph: Graph): GraphEdge[] {
  const ids = new Set(graph.nodes.map((n) => n.id));
  const queue = graph.nodes.filter((n) => n.kind === 'users').map((n) => n.id);
  const seen = new Set(queue);
  const steps: GraphEdge[] = [];
  // Breadth first, so the story moves from the users outwards one layer at a time.
  for (let i = 0; i < queue.length; i++) {
    for (const e of graph.edges) {
      if (e.source !== queue[i] || !ids.has(e.target)) continue;
      steps.push(e);
      if (!seen.has(e.target)) {
        seen.add(e.target);
        queue.push(e.target);
      }
    }
  }
  return steps;
}
