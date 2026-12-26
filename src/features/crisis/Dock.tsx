/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** The height of the panel under the office, which the player drags to suit themselves. */
import { useRef, useState } from 'react';

const KEY = 'stackplay:crisis:dock';
const SMALLEST = 80;
/** How much of the office always stays in view. */
const OFFICE = 90;

const usual = () => (window.innerWidth < 640 ? 150 : 132);
function saved() {
  try {
    const height = Number(localStorage.getItem(KEY));
    return height >= SMALLEST ? height : usual();
  } catch {
    return usual();
  }
}

export function useDockHeight(open: boolean, setOpen: (open: boolean) => void) {
  const [height, setHeight] = useState(saved);
  const panel = useRef<HTMLDivElement>(null);
  const office = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; from: number; most: number } | null>(null);
  const now = () => (open ? (panel.current?.clientHeight ?? height) : 0);
  const most = () => now() + (office.current?.clientHeight ?? 0) - OFFICE;

  /** Pulled nearly shut, the panel folds away. */
  function resize(wanted: number, limit: number) {
    if (wanted < SMALLEST / 2) return setOpen(false);
    const next = Math.round(Math.max(SMALLEST, Math.min(limit, wanted)));
    setOpen(true);
    setHeight(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // The height is then only remembered until the page closes.
    }
  }

  const grip = {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': 'horizontal' as const,
    'aria-label': 'Resize the panel. Drag, or use the up and down arrow keys.',
    'aria-valuenow': open ? height : 0,
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, from: now(), most: most() };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (d && Math.abs(d.y - e.clientY) > 2) resize(d.from + d.y - e.clientY, d.most);
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
    onDoubleClick: () => resize(now() > 240 ? usual() : most(), most()),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      resize(now() + (e.key === 'ArrowUp' ? 40 : -40), most());
    },
  };

  return { height, panel, office, grip };
}
