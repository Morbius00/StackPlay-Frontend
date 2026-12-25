/** Mirrors the reply of POST /coach/build. */
import type { NodeKind } from '../../shared/graph';

export type BuildStep = { say: string } & (
  | { op: 'add'; id: string; kind: NodeKind; label?: string; instances?: number; group?: string }
  | { op: 'connect'; from: string; to: string }
  | { op: 'disconnect'; from: string; to: string }
  | { op: 'update'; id: string; label?: string; instances?: number; group?: string }
  | { op: 'remove'; id: string }
);

export interface Plan {
  reply: string;
  done: string;
  users?: number;
  steps: BuildStep[];
}
