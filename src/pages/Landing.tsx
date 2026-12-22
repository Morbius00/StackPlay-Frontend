import { Link } from 'react-router';
import { TopBar } from '../app/ui';
import { PRESETS } from '../features/presets/catalog';
import { Architectures } from './landing/Architectures';
import { Diagnose } from './landing/Diagnose';
import { COMPONENT_COUNT, Explorer } from './landing/Explorer';
import { HeroBackground } from './landing/HeroBackground';
import { HeroDiagram } from './landing/HeroDiagram';
import { Reveal } from './landing/Reveal';
import { Workflow } from './landing/Workflow';

const SCENARIOS = PRESETS.reduce((n, p) => n + p.scenarios.length, 0);

const CONCEPTS: [string, string, string][] = [
  ['Load balancing', 'Spread requests across instances and see health checks drop a dead one.', '/explore/swiggy'],
  ['Autoscaling', 'Set thresholds and start-up time, then watch capacity trail the traffic.', '/explore/zomato'],
  ['Caching', 'Measure how much load a cache absorbs, and what a flush costs.', '/explore/streaming'],
  ['Queues and back pressure', 'Move slow work behind a queue and watch its depth under a spike.', '/explore/chat'],
  ['Circuit breakers', 'Stop one failing dependency from taking its callers down with it.', '/explore/payments'],
  ['Zone failure', 'Lose a whole zone and find the single points of failure.', '/explore/uber'],
];

const WORKSPACE: [string, string][] = [
  ['Version history', 'Save a version, compare two, and restore either.'],
  ['Run comparison', 'Put two load tests side by side to check a change actually helped.'],
  ['Share by link', 'With a free account, send a read only view that anyone can fork.'],
  ['Import and export', 'Take a design with you as a file, or bring one back.'],
  ['Guest mode', 'Build and load test without an account. Designs stay in your browser.'],
  ['Accessible by default', 'Keyboard shortcuts, reduced motion and colour-blind colours.'],
];

const FAQ: [string, string][] = [
  ['Does it run real servers?', 'No. A simulation engine in your browser models requests per second, capacity, queues and latency. Nothing is deployed and nothing can run up a bill.'],
  ['How accurate are the numbers?', 'They are good for comparing one design with another and for learning why systems fail. They are not a capacity plan for a production system.'],
  ['Are these the real architectures of those companies?', 'No. Each one is a simplified educational model of that kind of product. Names belong to their owners.'],
  ['Will the coach design the system for me?', 'No. It explains what happened and suggests what to try. It never changes your design.'],
  ['Do I need an account?', 'Not to build and load test. An account adds server saved designs, share links and the AI coach.'],
];

export default function Landing() {
  return (
    <div className="overflow-x-clip">
      <TopBar floating />

      <div className="hero relative">
        <HeroBackground />
        <section className="relative mx-auto max-w-[1280px] px-5 pb-16">
          {/* The headline and the diagram sit together in the middle of the first screen, with the floating top bar hovering over it. */}
          <div className="flex min-h-svh flex-col justify-center gap-10 pb-8 pt-28">
            <div className="enter relative mx-auto max-w-[820px] text-center">
              {/* A soft dark halo behind the words, so the glow never fights the text. */}
              <div aria-hidden="true" className="pointer-events-none absolute -inset-x-32 -inset-y-12 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(7,9,12,0.82),rgba(7,9,12,0.5)_45%,transparent_72%)]" />
              <h1 className="text-balance [text-shadow:0_2px_28px_rgba(7,9,12,0.9)] text-[44px] font-medium leading-[48px] tracking-[-0.03em] sm:text-[64px] sm:leading-[70px]">
                Watch your architecture hold, or <span className="font-[family-name:var(--font-accent)] font-normal italic">break</span>
              </h1>
              <p className="mx-auto mt-6 max-w-[52ch] text-[17px] leading-7">A system design simulator in your browser. Model an architecture, load test it and find the component that gives way first.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/playground" className="btn btn-primary !h-11 !px-5 !text-[15px]">Open playground</Link>
                <Link to="/explore" className="btn btn-secondary !h-11 !px-5 !text-[15px]">Explore companies</Link>
              </div>
            </div>
            <div className="enter" style={{ animationDelay: '120ms' }}>
              <HeroDiagram />
            </div>
          </div>
          <dl className="mt-12 flex flex-wrap justify-center gap-x-12 gap-y-3">
            {[[COMPONENT_COUNT, 'component types'], [PRESETS.length, 'reference architectures'], [SCENARIOS, 'failure and traffic scenarios']].map(([value, label]) => (
              <div key={label} className="flex items-baseline gap-2">
                <dd className="mono text-[20px] text-bone-50">{value}</dd>
                <dt className="small text-slate-400">{label}</dt>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <Reveal className="border-t border-line-soft py-24">
        <h2 className="h1">How it works</h2>
        <p className="mt-3 max-w-[56ch]">The loop engineers use on real systems, without the infrastructure.</p>
        <Workflow />
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <h2 className="h1">Know every building block</h2>
        <p className="mt-3 max-w-[56ch]">Select a component to see what it does, why teams use it and what breaks without it.</p>
        <Explorer />
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <h2 className="h1">Start from a company you know</h2>
        <p className="mt-3 max-w-[56ch]">Open a reference architecture, run its scenarios, then fork it and make it better.</p>
        <Architectures />
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className="h1">It explains. You build.</h2>
            <p className="mt-4 max-w-[46ch]">The coach reads the numbers from your run and tells you what broke, why, and what you could try. It never changes your design, so what you learn stays yours.</p>
          </div>
          <Diagnose />
        </div>
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <h2 className="h1">Practise the concepts that matter</h2>
        <ul className="mt-8 grid gap-x-12 md:grid-cols-2">
          {CONCEPTS.map(([title, text, to]) => (
            <li key={title} className="border-t border-line-soft">
              <Link to={to} className="concept">
                <span className="h3 block">{title}</span>
                <span className="mt-1 block">{text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <h2 className="h1">A workspace for your designs</h2>
        <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE.map(([term, text]) => (
            <div key={term}>
              <dt className="text-[16px] text-bone-100">{term}</dt>
              <dd className="mt-1">{text}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <Reveal className="border-t border-line-soft py-24">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <h2 className="h1">Questions</h2>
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

      <Reveal className="border-t border-line-soft py-28 text-center">
        <h2 className="h1">Find the weak point before your users do</h2>
        <p className="mx-auto mt-3 max-w-[48ch]">Start with a blank canvas or a reference architecture. It is free.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/playground" className="btn btn-primary !h-11 !px-5 !text-[15px]">Open playground</Link>
          <Link to="/docs" className="btn btn-secondary !h-11 !px-5 !text-[15px]">Read the docs</Link>
        </div>
      </Reveal>

      <footer className="border-t border-line-soft">
        <div className="small mx-auto flex max-w-[1280px] flex-wrap justify-between gap-6 px-5 py-10 text-slate-400">
          <p className="max-w-[44ch]">Company presets are simplified educational models, not real architectures. Names belong to their owners.</p>
          <nav className="flex gap-6" aria-label="Footer">
            <Link to="/explore" className="hover:text-bone-100">Explore</Link>
            <Link to="/playground" className="hover:text-bone-100">Playground</Link>
            <Link to="/docs" className="hover:text-bone-100">Docs</Link>
            <Link to="/signup" className="hover:text-bone-100">Create account</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
