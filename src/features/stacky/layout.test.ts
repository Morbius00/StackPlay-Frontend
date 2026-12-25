import { describe, expect, it } from 'vitest';
import { emptyGraph } from '../../shared/graph';
import { layout, tidyGroups } from './layout';
import type { BuildStep } from './types';

const add = (id: string, group?: string): BuildStep => ({ op: 'add', id, kind: 'appService', group, say: '' });
const link = (from: string, to: string): BuildStep => ({ op: 'connect', from, to, say: '' });

describe('Stacky’s layout', () => {
  it('runs left to right and never puts two components in one place', () => {
    const at = layout(emptyGraph(), [add('u'), add('lb'), add('a', 'S'), add('db'), add('b', 'S'), link('u', 'lb'), link('lb', 'a'), link('lb', 'b'), link('lb', 'db'), link('a', 'db'), link('b', 'db')]);
    expect(at.get('u')!.x).toBeLessThan(at.get('lb')!.x);
    expect(at.get('a')!.x).toBeLessThan(at.get('db')!.x);
    expect(Math.abs(at.get('a')!.y - at.get('b')!.y)).toBe(184);
    expect(new Set([...at.values()].map((p) => `${p.x},${p.y}`)).size).toBe(at.size);
  });

  it('draws only groups that stay out of each other’s way', () => {
    const steps = [add('u', 'Client'), add('s', 'Async'), add('q', 'Async'), add('cache', 'Data'), add('db', 'Data'), add('w', 'Async'), link('u', 's'), link('s', 'q'), link('s', 'cache'), link('s', 'db'), link('q', 'w')];
    const groups = tidyGroups(emptyGraph(), steps, layout(emptyGraph(), steps));
    expect(groups.has('Client')).toBe(false);
    expect(groups.size).toBe(1);
  });

  it('survives a loop', () => {
    expect(layout(emptyGraph(), [add('a'), add('b'), link('a', 'b'), link('b', 'a')]).size).toBe(2);
  });
});
