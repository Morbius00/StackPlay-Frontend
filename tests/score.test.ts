import { describe, expect, it } from 'vitest';
import { newNode } from '../src/features/canvas/catalog';
import { PRESETS } from '../src/features/presets/presets';
import { scoreDesign } from '../src/features/score/score';
import type { Graph, NodeKind } from '../src/shared/graph';

const chain = (...kinds: NodeKind[]): Graph => {
  const nodes: Graph['nodes'] = [];
  for (const kind of kinds) nodes.push(newNode(kind, 0, 0, nodes));
  return { schemaVersion: 1, nodes, edges: nodes.slice(1).map((n, i) => ({ id: `e${i}`, source: nodes[i]!.id, target: n.id })) };
};

describe('design score', () => {
  it('waits until users are linked to something', () => {
    expect(scoreDesign(chain('users'))).toBeNull();
  });

  it('rates a bare server low and a protected design high', () => {
    const bare = chain('users', 'webServer');
    bare.nodes[1]!.config.instances = 1;
    bare.nodes[1]!.config.autoscaling.enabled = false;
    expect(scoreDesign(bare)!.grade).toBe('weak');

    const good = chain('users', 'loadBalancer', 'appService', 'cache');
    const db = newNode('sqlDb', 0, 0, good.nodes);
    db.config.instances = 2;
    good.nodes.push(db);
    good.nodes[3]!.config.instances = 2;
    good.edges = [...good.edges.slice(0, 3), { id: 'db', source: good.nodes[2]!.id, target: db.id }];
    expect(scoreDesign(good)!.score).toBe(100);
  });

  it('holds a design that broke in a run below strong', () => {
    const graph = PRESETS[0]!.graph;
    const failed = scoreDesign(graph, { verdict: 'failed' } as never)!;
    expect(failed.score).toBeLessThanOrEqual(45);
    expect(failed.grade).toBe('weak');
  });

  it('stays between 0 and 100 on every company design', () => {
    for (const p of PRESETS) {
      const { score } = scoreDesign(p.graph)!;
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });
});
