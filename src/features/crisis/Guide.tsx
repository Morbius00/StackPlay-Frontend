/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Teaching the game: the card that walks a first-timer through it, and the "how to play" sheet. */
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Mascot } from '../../app/Mascot';
import { Dialog } from '../../app/ui';

const SEEN = 'stackplay:crisis:guide';
export function seenGuide(): boolean {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch {
    return true;
  }
}
export function markGuideSeen() {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    // It will simply be offered again.
  }
}

export interface TourStep {
  /** Which of how many, counted from 1. */
  at: number;
  title: string;
  text: string;
  /** What to make glow, as a CSS selector. */
  target?: string;
}
export const TOUR_LENGTH = 8;

/** Keeps a glow on whatever the current step is about, even as the screen changes under it. */
function useGlow(target: string | undefined) {
  useEffect(() => {
    if (!target) return;
    let shown = false;
    const mark = () => {
      for (const el of document.querySelectorAll('.tour-glow')) if (!el.matches(target)) el.classList.remove('tour-glow');
      for (const el of document.querySelectorAll(target)) el.classList.add('tour-glow');
      // On a phone the design desk scrolls, and the card must not sit over the button it talks about.
      const button = document.querySelector<HTMLElement>(`.wb :is(${target}):is(button)`);
      if (button && !shown && window.innerWidth <= 640) {
        // Near the top, with room above for the row's label; the card sits low on the screen.
        button.style.scrollMarginTop = '96px';
        button.scrollIntoView({ block: 'start' });
        shown = true;
      }
    };
    mark();
    const timer = setInterval(mark, 300);
    return () => {
      clearInterval(timer);
      for (const el of document.querySelectorAll('.tour-glow')) el.classList.remove('tour-glow');
    };
  }, [target]);
}

export function Coach({ step, className = '' }: { step: TourStep; className?: string }) {
  useGlow(step.target);
  return (
    <aside className={`tour-card popover ${className}`} role="status" aria-label="Tutorial">
      <Mascot pose={step.at === TOUR_LENGTH ? 'done' : 'hello'} className="h-14 flex-none max-sm:h-10" />
      <div className="min-w-0">
        <p className="label !text-focus">Step {step.at} of {TOUR_LENGTH}</p>
        <p className="text-[14px] font-medium leading-5 text-bone-50">{step.title}</p>
        <p className="small">{step.text}</p>
        <div className="mt-1 flex gap-1" aria-hidden="true">
          {Array.from({ length: TOUR_LENGTH }, (_, i) => <span key={i} className={`h-1 w-4 rounded-full ${i < step.at ? 'bg-focus' : 'bg-ink-700'}`} />)}
        </div>
      </div>
    </aside>
  );
}

export const STEPS: { title: string; text: string; icon: string }[] = [
  { title: 'Wait for the alarm', text: 'You start in a calm office. Then something breaks: screens turn red and people get up.', icon: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0' },
  { title: 'Find the sick server', text: 'Press “Go to the problem” and click a server or its name tag. Red means it is struggling. Read its clue.', icon: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15 15l5 5' },
  { title: 'Change the design', text: 'Press “Fix the system”. Add parts, connect or remove links, or change settings. The clock waits while you do.', icon: 'M4 5h6v5H4zM14 14h6v5h-6zM10 7.500h7v6.500M7 10v7h7' },
  { title: 'Roll it out and watch', text: 'Keep failures under 2% for 10 seconds and you win. Slow is fine, broken is not: user trust drains while requests fail.', icon: 'M5 12l5 5 9-10' },
];

export function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How the crisis room works" wide onClose={onClose}>
      <ol className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-line bg-ink-850">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--signal-focus)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.icon} /></svg>
            </span>
            <span><span className="block text-[14px] font-medium text-bone-100">{i + 1}. {s.title}</span><span className="small block">{s.text}</span></span>
          </li>
        ))}
      </ol>
      <p className="small mt-4 text-slate-400">Stuck? Stacky gives hints for a few points each. Fewer rollouts and less money spent mean a better score.</p>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>Got it</button>
        <Link className="btn btn-primary" to="/crisis/training" onClick={onClose}>Play the 2-minute tutorial</Link>
      </div>
    </Dialog>
  );
}
