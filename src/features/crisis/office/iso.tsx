/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Isometric drawing: floor tiles to screen points, solid boxes, and flat shapes on walls. */
import type { ReactNode } from 'react';

export type Point = [number, number];
/** A floor square (x to the lower right, y to the lower left) and a height, as screen points. */
export const at = (x: number, y: number, z = 0): Point => [(x - y) * 32, (x + y) * 16 - z];
export const path = (...points: Point[]) => `M${points.map((p) => p.join(' ')).join('L')}Z`;
export const line = (...points: Point[]) => `M${points.map((p) => p.join(' ')).join('L')}`;

/** Darker below 1, lighter above it. */
export function shade(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (v: number) => Math.round(by < 1 ? v * by : v + (255 - v) * (by - 1));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => part(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Something that stands on the floor. Bigger `d` is nearer, so it is drawn later. */
export interface Item {
  key: string;
  d: number;
  el: ReactNode;
}

/** A flat patch of floor. */
export const Flat = ({ x, y, w, d, z = 0, fill, ...rest }: { x: number; y: number; w: number; d: number; z?: number; fill: string } & Omit<React.SVGProps<SVGPathElement>, 'd'>) => (
  <path d={path(at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z))} fill={fill} {...rest} />
);

/** A solid box: its top and the two faces we can see. */
export function Box({ x, y, w, d, h, z = 0, fill, top }: { x: number; y: number; w: number; d: number; h: number; z?: number; fill: string; top?: string }) {
  return (
    <>
      <path d={path(at(x, y + d, z + h), at(x + w, y + d, z + h), at(x + w, y + d, z), at(x, y + d, z))} fill={shade(fill, 0.82)} />
      <path d={path(at(x + w, y, z + h), at(x + w, y + d, z + h), at(x + w, y + d, z), at(x + w, y, z))} fill={shade(fill, 0.64)} />
      {/* A faint lit edge round the top keeps neighbouring shapes apart. */}
      <path d={path(at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h))} fill={top ?? shade(fill, 1.1)} stroke="rgba(255,255,255,0.2)" strokeWidth="0.6" />
    </>
  );
}

/** A rectangle on a face that runs along x (seen from the lower left). */
export const OnY = ({ x0, x1, y, z0, z1, ...rest }: { x0: number; x1: number; y: number; z0: number; z1: number } & React.SVGProps<SVGPathElement>) => (
  <path d={path(at(x0, y, z0), at(x1, y, z0), at(x1, y, z1), at(x0, y, z1))} {...rest} />
);
/** A rectangle on a face that runs along y (seen from the lower right). */
export const OnX = ({ x, y0, y1, z0, z1, ...rest }: { x: number; y0: number; y1: number; z0: number; z1: number } & React.SVGProps<SVGPathElement>) => (
  <path d={path(at(x, y0, z0), at(x, y1, z0), at(x, y1, z1), at(x, y0, z1))} {...rest} />
);

/** Lays flat drawing (pixels, origin top left) onto a wall that runs along x or along y. */
export const onWallX = (x: number, y: number, z: number) => `matrix(1 .5 0 1 ${at(x, y, z).join(' ')})`;
export const onWallY = (x: number, y: number, z: number) => `matrix(1 -.5 0 1 ${at(x, y, z).join(' ')})`;
