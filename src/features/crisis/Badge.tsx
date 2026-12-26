/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
import { RANKS } from './progress';

/** A shield in the rank's colour, with one star for each level climbed. */
export function Badge({ level, size = 56 }: { level: number; size?: number }) {
  const { name, colour } = RANKS[level]!;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${name} badge`}>
      <path d="M32 3 56 12v18c0 15-10 26-24 31C18 56 8 45 8 30V12z" fill={colour} fillOpacity="0.16" stroke={colour} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M22 22h20v6H22zM22 31h20v6H22z" fill={colour} fillOpacity={level ? 1 : 0.45} />
      <circle cx="26" cy="25" r="1.6" fill="#0b0e13" /><circle cx="26" cy="34" r="1.6" fill="#0b0e13" />
      {Array.from({ length: level }, (_, i) => (
        <path key={i} transform={`translate(${32 + (i - (level - 1) / 2) * 9} 47)`} d="M0-4.5 1.3-1.4 4.6-1.3 2 .9 2.9 4.1 0 2.3-2.9 4.1-2 .9-4.6-1.3-1.3-1.4z" fill={colour} />
      ))}
    </svg>
  );
}
