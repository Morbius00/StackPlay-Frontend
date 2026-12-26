/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/** Crisis mode on the front page: it plays itself, shows the three things you do and names the companies. */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { WARMUPS } from '../../features/crisis/cases';
import { COMPANY_CASES } from '../../features/crisis/companyCases';
import { LOGOS } from '../../features/crisis/logos';
import { IsoScene } from './IsoScene';

// The office and the game are only fetched once the visitor is close to them.
const CrisisDemo = lazy(() => import('./CrisisDemo'));

const STEPS: [string, string][] = [
  ['Something breaks', 'The office turns red, people shout and the clock is running.'],
  ['You fix the system', 'Open the architecture, find the red parts and change the design.'],
  ['You learn why', 'Lose, and you are told what broke and exactly how to solve it.'],
];

export function CrisisSection() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return setNear(true);
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      setNear(true);
      watch.disconnect();
    }, { rootMargin: '600px' });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const waiting = <div className="lp-window grid min-h-[390px] place-items-center text-slate-500">Opening the office…</div>;

  return (
    <>
      <div ref={box} className="mt-10">
        {near ? <Suspense fallback={waiting}><CrisisDemo /></Suspense> : waiting}
      </div>

      <ul className="lp-bento cd-shots">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="lp-cell !p-0">
            {/* The scenes after the four of "How it works". */}
            <div className="iso-stage border-b border-line-soft"><IsoScene step={4 + i} view="80 30 400 270" label={`${title}: ${text}`} /></div>
            <div className="p-5">
              <h3 className="text-[17px] text-bone-50"><span className="mono mr-2 text-[11px] text-slate-500">0{i + 1}</span>{title}</h3>
              <p className="small mt-2 text-slate-400">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="label mt-12 text-center">{COMPANY_CASES.length} company incidents and {WARMUPS.length} warm-ups</p>
      <ul className="cd-logos">
        {COMPANY_CASES.map((c) => (
          <li key={c.id}>
            <Link to={`/crisis/${c.id}`} title={`${c.company}: ${c.title}`}>
              <img src={LOGOS[c.company]!.src} alt={`${c.company}: ${c.title}`} style={{ height: Math.round(LOGOS[c.company]!.height * 0.65) }} loading="lazy" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="small mt-6 text-center text-slate-500">The tutorial is open to everyone. The incidents need a free account. They are made-up practice scenarios, not real events.</p>
    </>
  );
}
