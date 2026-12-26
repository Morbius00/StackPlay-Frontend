/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Everyone in the building: where they are on a quiet day, and where they go when it breaks. */
import type { Looks } from './props';

export type Who = 'boss' | 'support' | 'engineer';
export const NAMES: Record<Who, string> = { boss: 'Meera, your boss', support: 'Dev, Support', engineer: 'Zoya, Engineer' };

export interface Spot {
  x: number;
  y: number;
  seated?: boolean;
}

export interface Person {
  id: string;
  looks: Looks;
  calm: Spot;
  crisis?: Spot;
  /** Shows a warning mark over the head while things are broken. */
  alarmed?: boolean;
  who?: Who;
}

/** Desks in the operations room. Whoever uses one sits just in front of it. */
export const NOC_DESKS: [number, number][] = [[9, 1.4], [11.5, 1.4], [14, 1.4], [16.5, 1.4], [9, 4.4], [11.5, 4.4], [16.4, 4.4]];
export const POD_DESKS: [number, number][] = [[9, 10.9], [12, 10.9]];
const sit = (desk: [number, number]): Spot => ({ x: desk[0] + 0.9, y: desk[1] + 1.38, seated: true });

const look = (shirt: string, hair: string, skin: string, style: Looks['style'] = 'short', wears?: Looks['wears']): Looks => ({ shirt, hair, skin, style, wears });

export const CAST: Person[] = [
  { id: 'n1', looks: look('#5a7fd0', '#1f1a17', '#c68a62', 'short', 'headset'), calm: sit(NOC_DESKS[0]!) },
  { id: 'n2', looks: look('#3f9b8a', '#4a2f22', '#e6b48c', 'long'), calm: sit(NOC_DESKS[1]!), alarmed: true },
  { id: 'n3', looks: look('#7a6bd1', '#111', '#8d5a3b', 'short', 'glasses'), calm: sit(NOC_DESKS[2]!) },
  { id: 'n4', looks: look('#c8794e', '#6b4226', '#f0c6a0', 'bun'), calm: sit(NOC_DESKS[3]!), alarmed: true },
  { id: 'n5', looks: look('#b8577a', '#1f1a17', '#d9a57e', 'long'), calm: sit(NOC_DESKS[4]!), crisis: { x: 20.6, y: 3.3 }, alarmed: true },
  { id: 'n6', looks: look('#6d8f4e', '#2b2320', '#a9714c', 'short', 'headset'), calm: sit(NOC_DESKS[5]!) },
  { id: 'n7', looks: look('#46566f', '#8a5a2b', '#e6b48c'), calm: sit(NOC_DESKS[6]!), crisis: { x: 23.4, y: 6.4 } },

  { id: 'zoya', who: 'engineer', looks: look('#e9b44c', '#17120f', '#b97c57', 'long'), calm: { x: 15.1, y: 6.2 }, crisis: { x: 21.6, y: 6.6 }, alarmed: true },
  { id: 'meera', who: 'boss', looks: look('#2f3547', '#1f1a17', '#c68a62', 'bun', 'glasses'), calm: { x: 25, y: 12.3, seated: true }, crisis: { x: 18, y: 8.6 }, alarmed: true },
  { id: 'dev', who: 'support', looks: look('#4f9d69', '#3a2618', '#d9a57e', 'short', 'headset'), calm: sit(POD_DESKS[0]!), crisis: { x: 10.4, y: 9.2 }, alarmed: true },
  { id: 'p2', looks: look('#d9694f', '#111', '#8d5a3b'), calm: sit(POD_DESKS[1]!), alarmed: true },

  { id: 'ping-a', looks: look('#e2885a', '#2b2320', '#e6b48c'), calm: { x: 1.4, y: 12.6 }, crisis: { x: 2.8, y: 5, seated: true } },
  { id: 'ping-b', looks: look('#4a8fd9', '#5a3a22', '#c68a62', 'bun'), calm: { x: 5.3, y: 12.4 }, crisis: { x: 3.9, y: 5, seated: true } },
  { id: 'coffee', looks: look('#8a5fb0', '#1f1a17', '#f0c6a0', 'long'), calm: { x: 1.6, y: 11 }, crisis: { x: 5, y: 5, seated: true } },
  { id: 'sofa', looks: look('#c96f8c', '#111', '#a9714c', 'long'), calm: { x: 3.9, y: 15.2, seated: true }, crisis: { x: 6.3, y: 3.4 } },
  { id: 'host', looks: look('#d97fa0', '#3a2618', '#e6b48c', 'long'), calm: { x: 12.6, y: 14.25, seated: true } },
  { id: 'guest', looks: look('#6b7286', '#8a8a8a', '#d9a57e'), calm: { x: 16.1, y: 15.6, seated: true }, alarmed: true },
  { id: 'reader', looks: look('#5c7a52', '#2b2320', '#c68a62', 'short', 'glasses'), calm: { x: 19.7, y: 15.75, seated: true } },
  { id: 'lead', looks: look('#a4503f', '#c9c9c9', '#e6b48c', 'short', 'glasses'), calm: { x: 4.8, y: 1.9 }, crisis: { x: 4.9, y: 2.2 }, alarmed: true },
];

/** People who are only passing through. */
export const WALKERS: { id: string; looks: Looks; from: [number, number]; to: [number, number]; seconds: number; outside?: boolean }[] = [
  { id: 'w1', looks: look('#5b6fa8', '#111', '#c68a62'), from: [1.6, 9], to: [11, 9], seconds: 14 },
  { id: 'w2', looks: look('#b98b4a', '#3a2618', '#e6b48c', 'bun'), from: [24.5, 9.2], to: [14, 9.2], seconds: 17 },
  { id: 'w3', looks: look('#3f8f86', '#1f1a17', '#8d5a3b'), from: [7.6, 13], to: [7.6, 9.2], seconds: 9 },
  { id: 'o1', looks: look('#c8443c', '#2b2320', '#e6b48c'), from: [-1, 19.4], to: [15, 19.4], seconds: 30, outside: true },
  { id: 'o2', looks: look('#3d5a80', '#6b4226', '#a9714c', 'long'), from: [29, 19.5], to: [13, 19.5], seconds: 34, outside: true },
];
