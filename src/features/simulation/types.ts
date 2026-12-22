import type { NodeKind } from '../../shared/graph';

export const DT = 0.1;
export const TICKS_PER_SECOND = 10;

export type Health = 'idle' | 'healthy' | 'strained' | 'overloaded' | 'down';
export type BreakerState = 'closed' | 'open' | 'half';

export interface NodeMetrics {
  nodeId: string;
  instancesRunning: number;
  instancesStarting: number;
  arrivalRate: number;
  servedRate: number;
  droppedRate: number;
  queueDepth: number;
  /** 0 to 1 and above; queueDepth / most it can hold */
  queueFill: number;
  utilisation: number;
  latencyMs: number;
  errorRate: number;
  health: Health;
  hitRate?: number;
  breaker?: BreakerState;
  resizing?: boolean;
  restartingIn?: number;
  slow?: number;
  warming?: boolean;
  largest?: boolean;
  verticalSteps: number;
}

export interface EdgeMetrics {
  rate: number;
  blocked: boolean;
  /** Requests per second answered by a cache and sent straight back along this link. */
  cacheHitRate: number;
  droppedRate: number;
}

export type EventType = 'scaleUp' | 'scaleDown' | 'fail' | 'recover' | 'breaker' | 'note';
export interface EngineEvent {
  atSecond: number;
  type: EventType;
  nodeId?: string;
  from?: number;
  to?: number;
  text: string;
}

export interface Totals {
  users: number;
  offeredRps: number;
  droppedPercent: number;
  p95LatencyMs: number;
  pods: number;
}

export interface Snapshot {
  t: number;
  durationSeconds: number;
  nodes: Record<string, NodeMetrics>;
  edges: Record<string, EdgeMetrics>;
  totals: Totals;
}

export type Action =
  | { type: 'kill' | 'cacheWipe' | 'vertical'; nodeId: string }
  | { type: 'restore'; nodeId: string; quick?: boolean }
  | { type: 'slow'; nodeId: string; factor: number }
  | { type: 'cutLink'; edgeId: string }
  | { type: 'zoneFail'; zone: string }
  | { type: 'restoreAll'; quick?: boolean };

export interface NodeStats {
  nodeId: string;
  kind: NodeKind;
  label: string;
  peakUtilisation: number;
  peakErrorRate: number;
  peakInstances: number;
  startInstances: number;
  firstOverloadedAt?: number;
  overloadedSeconds: number;
  longestDownSeconds: number;
  peakAmplification: number;
  queueGrowSeconds: number;
  peakLatencyMs: number;
  /** Longest gap between crossing the scale-up threshold and new capacity arriving. */
  scaleLagSeconds: number;
  reached: boolean;
  verticalSteps: number;
}
