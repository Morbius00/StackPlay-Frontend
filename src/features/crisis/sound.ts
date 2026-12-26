/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * Small sound effects, made on the spot with the Web Audio API, so there are no
 * files to download. Browsers only allow sound after a click, which the game
 * always has: nothing plays before "Start your shift".
 */
import { create } from 'zustand';

const KEY = 'stackplay:sound';
const stored = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};

export const useSound = create<{ on: boolean }>(() => ({ on: stored() }));

export function toggleSound() {
  const on = !useSound.getState().on;
  useSound.setState({ on });
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Not remembering the choice is fine.
  }
  if (on) play('click');
}

/** One note: pitch (and where it slides to), when it starts, how long, how loud. */
type Note = [from: number, at: number, length: number, type?: OscillatorType, volume?: number, to?: number];

export const SOUNDS = {
  click: [[660, 0, 0.05, 'triangle', 0.5]],
  select: [[520, 0, 0.06, 'sine', 0.6, 780]],
  add: [[300, 0, 0.09, 'sine', 0.8, 620]],
  remove: [[420, 0, 0.1, 'sine', 0.6, 180]],
  connect: [[700, 0, 0.05, 'square', 0.25], [1050, 0.05, 0.08, 'square', 0.25]],
  deploy: [[180, 0, 0.45, 'sawtooth', 0.25, 720], [720, 0.42, 0.12, 'triangle', 0.5]],
  alarm: [[880, 0, 0.18, 'square', 0.35], [620, 0.2, 0.18, 'square', 0.35], [880, 0.4, 0.18, 'square', 0.35], [620, 0.6, 0.22, 'square', 0.35]],
  warning: [[240, 0, 0.14, 'square', 0.4], [240, 0.2, 0.14, 'square', 0.4]],
  message: [[990, 0, 0.09, 'sine', 0.7], [1320, 0.09, 0.14, 'sine', 0.6]],
  hint: [[784, 0, 0.1, 'sine', 0.5], [988, 0.07, 0.1, 'sine', 0.5], [1568, 0.14, 0.22, 'sine', 0.45]],
  success: [[523, 0, 0.14, 'triangle', 0.8], [659, 0.12, 0.14, 'triangle', 0.8], [784, 0.24, 0.14, 'triangle', 0.8], [1047, 0.36, 0.45, 'triangle', 0.8], [784, 0.36, 0.45, 'sine', 0.4]],
  fail: [[392, 0, 0.22, 'sawtooth', 0.3], [311, 0.22, 0.22, 'sawtooth', 0.3], [208, 0.44, 0.6, 'sawtooth', 0.3, 150]],
} satisfies Record<string, Note[]>;

export type Sound = keyof typeof SOUNDS;

/** Quiet on purpose: these sit under whatever the player is listening to. */
const LOUDNESS = 0.14;
let context: AudioContext | null = null;

export function play(name: Sound) {
  if (!useSound.getState().on || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    for (const [from, at, length, type = 'sine', volume = 0.6, to] of SOUNDS[name] as Note[]) {
      const start = context.currentTime + at;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = type;
      tone.frequency.setValueAtTime(from, start);
      if (to) tone.frequency.exponentialRampToValueAtTime(to, start + length);
      // A soft start and end, so nothing clicks.
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume * LOUDNESS, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(gain).connect(context.destination);
      tone.start(start);
      tone.stop(start + length + 0.02);
    }
  } catch {
    // No sound device is no reason to stop the game.
  }
}
