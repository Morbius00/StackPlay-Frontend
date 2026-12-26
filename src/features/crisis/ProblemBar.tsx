/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** How much of an incident is solved: a bar with one part per problem, and their names. */
import { CALM_SECONDS_TO_WIN } from './game';

type List = { name: string; fixed: boolean }[];

export function Segments({ list }: { list: List }) {
  const fixed = list.filter((p) => p.fixed).length;
  return (
    <div className="mt-1 flex gap-1" role="progressbar" aria-label="Problems fixed" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={fixed}>
      {list.map((p, i) => <span key={p.name} className={`h-1.5 flex-1 rounded-full transition-colors duration-700 ${i < fixed ? 'bg-ok' : 'bg-ink-700'}`} />)}
    </div>
  );
}

/** `full` lists every problem on any screen; otherwise a phone shows only the next one. */
export function Problems({ list, full }: { list: List; full?: boolean }) {
  const fixed = list.filter((p) => p.fixed).length;
  const next = list.find((p) => !p.fixed);
  return (
    <div className="mt-2">
      <p className="label flex justify-between gap-2"><span>{fixed === list.length ? 'All problems fixed' : `${list.length - fixed} of ${list.length} problem${list.length === 1 ? '' : 's'} left`}</span><span className="mono">{Math.round((fixed / Math.max(1, list.length)) * 100)}%</span></p>
      <Segments list={list} />
      <ul className={`mt-1.5 space-y-1 ${full ? '' : 'max-sm:hidden'}`}>
        {list.map((p) => (
          <li key={p.name} className="small flex gap-1.5 leading-4">
            <span className={`flex-none font-bold ${p.fixed ? 'text-ok' : 'text-bad'}`} aria-hidden="true">{p.fixed ? '✓' : '●'}</span>
            <span className={p.fixed ? 'text-slate-500 line-through' : 'text-bone-100'}>{p.name}<span className="sr-only">{p.fixed ? ', fixed' : ', still open'}</span></span>
          </li>
        ))}
      </ul>
      {!full && next && <p className="small mt-1 text-bone-100 sm:hidden">Next: {next.name}</p>}
    </div>
  );
}

/** Once failures stop, the fix still has to hold for a while. */
export function Steady({ seconds }: { seconds: number }) {
  return (
    <div className="mt-2">
      <p className="label flex justify-between gap-2"><span className="!text-ok">Holding steady</span><span className="mono">{seconds} of {CALM_SECONDS_TO_WIN} s</span></p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-ok transition-[width] duration-700" style={{ width: `${(seconds / CALM_SECONDS_TO_WIN) * 100}%` }} /></div>
    </div>
  );
}
