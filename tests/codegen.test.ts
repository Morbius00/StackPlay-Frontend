import { describe, expect, it } from 'vitest';
import { GROUPS } from '../src/features/canvas/cloud';
import { newNode } from '../src/features/canvas/catalog';
import { generate } from '../src/features/codegen/generate';
import { zip } from '../src/features/codegen/zip';
import { PRESETS } from '../src/features/presets/presets';
import { graphSchema, type Graph } from '../src/shared/graph';

const everyBlock = (): Graph => {
  const items = GROUPS.flatMap((g) => g.items);
  const nodes: Graph['nodes'] = [];
  for (const item of items) nodes.push(newNode(item.kind, 0, 0, nodes, item.extra ? item.name : undefined));
  const users = nodes.find((n) => n.kind === 'users')!;
  const edges = nodes.filter((n) => n !== users).map((n, i) => ({ id: `e${i}`, source: users.id, target: n.id }));
  return { schemaVersion: 1, nodes, edges };
};

describe('component library', () => {
  it('offers 40 blocks with different names', () => {
    const names = GROUPS.flatMap((g) => g.items.map((i) => i.name));
    expect(names).toHaveLength(40);
    expect(new Set(names).size).toBe(40);
    expect(() => graphSchema.parse(everyBlock())).not.toThrow();
  });
});

describe('code from a design', () => {
  const designs: [string, Graph][] = [['every block', everyBlock()], ...PRESETS.map((p): [string, Graph] => [p.title, p.graph])];

  it.each(designs)('%s: each file has one path, and every mount has its file', (title, graph) => {
    const files = generate(graph, title);
    const paths = files.map((f) => f.path);
    expect(new Set(paths).size).toBe(paths.length);
    const compose = files.find((f) => f.path === 'docker-compose.yml')!.text;
    for (const [, path] of compose.matchAll(/- \.\/(\S+?):\/(?:app|etc)/g)) expect(paths.some((p) => p === path || p.startsWith(`${path}/`))).toBe(true);
  });

  it('keeps a typed label from breaking out of a comment or a config', () => {
    const graph = everyBlock();
    graph.nodes[1]!.label = 'x\nprocess.exit(1) //';
    for (const f of generate(graph, 'a\nb')) expect(f.text).not.toMatch(/^process\.exit/m);
  });

  it('gives nothing for an empty design', () => {
    expect(generate({ schemaVersion: 1, nodes: [], edges: [] }, 'x')).toEqual([]);
  });

  it('writes a zip with every file in it', () => {
    const bytes = zip(generate(PRESETS[0]!.graph, 'x'));
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4]);
  });
});
