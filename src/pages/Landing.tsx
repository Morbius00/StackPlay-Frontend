import { StackyPet } from '../features/stacky/StackyPet';
import { Link } from 'react-router';
import { BRAND_COLOURS, BrandLogo } from '../app/BrandLogo';
import { TopBar } from '../app/ui';
import { PRESETS } from '../features/presets/catalog';
import { Architectures } from './landing/Architectures';
import { Bento } from './landing/Bento';
import { ContactForm } from './landing/ContactForm';
import { Diagnose } from './landing/Diagnose';
import { FooterMark } from './landing/FooterMark';
import { HeroBackground } from './landing/HeroBackground';
import { HeroFlow } from './landing/HeroFlow';
import { HowItWorks } from './landing/HowItWorks';
import { Reveal } from './landing/Reveal';
import { StackyDemo } from './landing/StackyDemo';

const CONCEPTS: [string, string, string][] = [
  ['Load balancing', 'Spread requests across instances and see health checks drop a dead one.', '/explore/swiggy'],
  ['Autoscaling', 'Set thresholds and start-up time, then watch capacity trail the traffic.', '/explore/zomato'],
  ['Caching', 'Measure how much load a cache absorbs, and what a flush costs.', '/explore/streaming'],
  ['Queues and back pressure', 'Move slow work behind a queue and watch its depth under a spike.', '/explore/chat'],
  ['Circuit breakers', 'Stop one failing dependency from taking its callers down with it.', '/explore/payments'],
  ['Zone failure', 'Lose a whole zone and find the single points of failure.', '/explore/uber'],
];

const FAQ: [string, string][] = [
  ['Does it run real servers?', 'No. A simulation engine in your browser models requests per second, capacity, queues and latency. Nothing is deployed and nothing can run up a bill.'],
  ['How accurate are the numbers?', 'They are good for comparing one design with another and for learning why systems fail. They are not a capacity plan for a production system.'],
  ['Are these the real architectures of those companies?', 'No. Each one is a simplified educational model of that kind of product. Names belong to their owners.'],
  ['Will Stacky design the system for me?', 'Yes, if you ask. Type what you want into your workspace, or click Stacky on the canvas, and watch it being built. You can change anything afterwards, and one undo takes it all back. The coach that explains a run never changes your design.'],
  ['Do I need an account?', 'Not to explore and run the ready-made architectures. Building your own, forking and collaborating need a free account.'],
];

/** A section heading: a small label, a big quiet title and one line under it. */
function Heading({ kicker, title, text, action, compact }: { kicker: string; title: string; text?: string; action?: React.ReactNode; /** Takes less height, for a section that has to be seen in one glance. */ compact?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <p className="lp-kicker">{kicker}</p>
        <h2 className={`text-balance font-medium tracking-[-0.03em] text-bone-50 ${compact ? 'mt-2 text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px]' : 'mt-4 max-w-[22ch] text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px]'}`}>{title}</h2>
        {text && <p className={`text-[16px] ${compact ? 'mt-2 max-w-[68ch] leading-6' : 'mt-4 max-w-[52ch] leading-7'}`}>{text}</p>}
      </div>
      {action}
    </div>
  );
}

/** A row of the reference systems that drifts past for ever. The second copy makes the loop seamless. */
function Marquee() {
  return (
    <div className="lp-marquee">
      <p className="lp-marquee-title">Practise on systems shaped like</p>
      <div className="lp-track">
        {/* A longer row takes longer, so it drifts at the same speed however many there are. */}
        <div style={{ animationDuration: `${PRESETS.length * 4}s` }}>
          {[false, true].map((copy) => (
            <ul key={String(copy)} aria-hidden={copy || undefined} aria-label={copy ? undefined : 'Reference systems'}>
              {PRESETS.map((p) => (
                <li key={p.slug}>
                  <Link style={{ '--brand': BRAND_COLOURS[p.slug] } as React.CSSProperties} to={`/explore/${p.slug}`} tabIndex={copy ? -1 : undefined}><BrandLogo slug={p.slug} title={p.title} /></Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="overflow-x-clip">
      <TopBar floating />

      {/* One screen tall, but no taller than its contents need: a phone asking for the desktop site reports a very tall screen. */}
      <div className="hero relative flex min-h-[min(100svh,1000px)] flex-col">
        <HeroBackground />
        <section className="relative mx-auto w-full max-w-[1200px] px-5">
          <div className="flex flex-col items-center pt-[clamp(88px,13svh,132px)] text-center">
            <div className="enter relative max-w-[900px]">
              {/* A soft dark halo behind the words, so the glow never fights the text. */}
              <div aria-hidden="true" className="pointer-events-none absolute -inset-x-32 -inset-y-12 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(7,9,12,0.82),rgba(7,9,12,0.5)_45%,transparent_72%)]" />
              <a href="#stacky" className="lp-announce"><b className="sd-new !mr-0">New</b>Stacky can now build your architecture <span aria-hidden="true">→</span></a>
              <h1 className="mt-[clamp(14px,2.6svh,24px)] text-balance [text-shadow:0_2px_28px_rgba(7,9,12,0.9)] text-[46px] font-medium leading-[50px] tracking-[-0.04em] text-bone-50 sm:text-[length:clamp(48px,8.6svh,76px)] sm:leading-[1.06]">
                Watch your architecture hold, or <span data-light="break" className="inline-block font-[family-name:var(--font-accent)] font-normal italic">break</span>
              </h1>
              <p className="mx-auto mt-[clamp(12px,2.4svh,24px)] max-w-[48ch] text-[17px] leading-7">Draw a system, send it traffic and find the component that gives way first. Nothing to deploy, nothing to pay for.</p>
              <div className="mt-[clamp(18px,3.4svh,36px)] flex flex-wrap justify-center gap-3">
                <Link to="/playground" data-light="play" className="lp-cta lp-cta-primary">Open playground</Link>
                <Link to="/explore" data-light="explore" className="lp-cta">Explore companies</Link>
              </div>
            </div>
          </div>
        </section>
        <HeroFlow />
      </div>

      <Marquee />

      <div className="lp-frame">
        <section className="lp-section !pb-0">
          <Heading kicker="How it works" title="The loop engineers use, without the infrastructure" />
          <HowItWorks />
        </section>

        <Reveal className="lp-section">
          <Heading kicker="In the box" title="Everything you need to find the weak point" />
          <Bento />
        </Reveal>

        <Reveal id="stacky" className="lp-section sd-section">
          <Heading compact kicker="Build with Stacky" title="Describe your app. Watch it get built." text="Tell Stacky your idea in a sentence. It plans the architecture, then adds every component and link on your canvas while you watch."
            action={<Link to="/playground?new" className="lp-cta lp-cta-primary">Try it with your idea</Link>} />
          <StackyDemo />
        </Reveal>

        <Reveal className="lp-section">
          <Heading kicker="Reference systems" title="Start from a company you know" text="Open one, run its scenarios, then fork it and make it better."
            action={<Link to="/explore" className="lp-cta">See all {PRESETS.length} →</Link>} />
          <Architectures />
        </Reveal>

        <Reveal className="lp-section">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div>
              <Heading kicker="Stacky, the AI coach" title="It explains. You decide." text="Stacky reads the numbers from your run and tells you what broke, why, and what you could try. Explaining a run never changes your design, so what you learn stays yours." />
              <div className="max-lg:hidden"><StackyPet at="coach" /></div>
            </div>
            <Diagnose />
          </div>
        </Reveal>

        <Reveal className="lp-section">
          <Heading kicker="Practise" title="The concepts that matter" />
          <ul className="lp-bento">
            {CONCEPTS.map(([title, text, to]) => (
              <li key={title} className="lp-cell !p-0">
                <Link to={to} className="lp-concept group">
                  <span className="flex justify-between text-[17px] text-bone-50">{title}<span aria-hidden="true" className="text-slate-500 transition-transform group-hover:translate-x-1 group-hover:text-bone-50">→</span></span>
                  <span className="mt-2 block text-slate-400">{text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal className="lp-section">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Heading kicker="FAQ" title="Questions" />
            <div>
              {FAQ.map(([q, a]) => (
                <details key={q} className="faq">
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </Reveal>
      </div>

      <Reveal className="lp-finale">
        {/* Requests arriving from both sides. */}
        <svg viewBox="0 0 1200 320" preserveAspectRatio="none" fill="none" aria-hidden="true">
          {[30, 95, 160, 225, 290].flatMap((y, i) => [`M0 ${y}C300 ${y} 340 160 600 160`, `M1200 ${y}C900 ${y} 860 160 600 160`].map((d, side) => (
            <g key={`${y}-${side}`} style={{ '--i': i + side * 0.5 } as React.CSSProperties}>
              <path className="lp-ray" d={d} />
              <path className="soon-pulse" d={d} pathLength="100" />
            </g>
          )))}
        </svg>
        <h2 className="relative text-balance text-[38px] font-medium leading-[44px] tracking-[-0.03em] text-bone-50 sm:text-[56px] sm:leading-[62px]">Find the weak point<br />before your users do</h2>
        <p className="relative mx-auto mt-4 max-w-[48ch] text-[16px]">Start with a blank canvas or a reference architecture. It is free.</p>
        <ContactForm />
      </Reveal>

      <footer className="relative overflow-hidden border-t border-line-soft">
        <div className="mx-auto max-w-[1200px] px-5 pb-5 pt-9">
          <div className="grid gap-8 md:grid-cols-[auto_minmax(0,560px)] md:items-center md:justify-between">
            {/* Left: the logo and the two ways in. */}
            <div className="flex flex-col items-center gap-5 md:items-start">
              <FooterMark />
              <div className="relative flex flex-wrap justify-center gap-3">
                <Link to="/playground" className="btn btn-primary !rounded-full !px-5">Open playground</Link>
                <Link to="/explore" className="btn btn-secondary !rounded-full !px-5">Explore companies</Link>
              </div>
            </div>
            {/* Right: what this is and where to go. */}
            <div className="relative text-center md:text-left">
              <p className="text-balance text-[18px] font-medium leading-[26px] tracking-[-0.02em] text-bone-50">Draw a system, send it traffic and find what gives way first.</p>
              <nav className="mt-5 grid grid-cols-2 gap-6 text-left" aria-label="Footer">
                {([
                  ['Product', [['Explore', '/explore'], ['Playground', '/playground'], ['Docs', '/docs']]],
                  ['Account', [['Sign in', '/login'], ['Create account', '/signup']]],
                ] as const).map(([heading, links]) => (
                  <div key={heading} className="max-md:text-center">
                    <p className="lp-kicker">{heading}</p>
                    <ul className="small mt-2 space-y-0.5 text-slate-400">
                      {links.map(([label, to]) => <li key={to}><Link to={to} className="hover:text-bone-100">{label}</Link></li>)}
                    </ul>
                  </div>
                ))}
              </nav>
              <p className="small mt-4 text-slate-500">Company presets are simplified educational models, not real architectures. Names and logos belong to their owners, and Stackplay is not affiliated with them.</p>
            </div>
          </div>
          {/* The copyright notice the licence asks every copy to keep a credit beside. See NOTICE. */}
          <div className="relative mt-7 flex flex-col items-center gap-1 border-t border-line-soft pt-4 text-center text-slate-500 md:flex-row md:justify-between md:text-left">
            <p className="small">© 2026 Raj Saha. Open source under <a className="underline hover:text-bone-100" href="https://github.com/Morbius00/StackPlay-Frontend/blob/main/LICENSE" target="_blank" rel="noreferrer">AGPL-3.0</a>, with no warranty.</p>
            <p className="small">Version {__APP_VERSION__}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
