/** The four things you do with a design, each shown by the engine itself. */
import { useState } from 'react';
import { miniGraph, MiniSim } from '../../features/effects/MiniSim';
import { useReducedMotion } from '../../lib/ui';
import type { ScenarioConfig } from '../../shared/scenario';

const run = (peakUsers: number, durationSeconds: number, failures: ScenarioConfig['failures'] = []): ScenarioConfig => ({
  traffic: { kind: 'ramp', peakUsers, durationSeconds, requestsPerUserPerSec: 0.2, readRatio: 0.8 }, failures, seed: 7,
});
const SMALL = miniGraph(
  [['users', 'users', 'Users', 16, 46], ['api', 'appService', 'API', 212, 46, 2], ['db', 'sqlDb', 'Database', 408, 46, 1]],
  [['users', 'api'], ['api', 'db']],
);
const STEPS = [
  { title: 'Design', text: 'Drag load balancers, services, caches, queues and databases onto the canvas and connect them.', scenario: run(6000, 30), build: true },
  { title: 'Load test', text: 'Send up to 100,000 users as a ramp, a spike, a wave or a curve you draw. Autoscaling reacts as it runs.', scenario: run(8000, 24), build: false },
  { title: 'Inject failures', text: 'Terminate a service, add latency, flush a cache or cut a link, and watch what depends on it.', scenario: run(6000, 18, [{ type: 'kill', atSecond: 7, nodeId: 'db', durationSeconds: 6 }]), build: false },
  { title: 'Diagnose', text: 'The component that gives way turns red. The coach reads the run and explains the cause.', scenario: run(40_000, 16), build: false },
];
const SECONDS = 9;

export function Workflow() {
  const [step, setStep] = useState(0);
  // It plays by itself until you pick a step.
  const [auto, setAuto] = useState(true);
  const reduced = useReducedMotion();
  const playing = auto && !reduced;

  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]">
      <div role="tablist" aria-label="Workflow" aria-orientation="vertical" className="workflow">
        {STEPS.map((s, i) => (
          <button key={s.title} role="tab" id={`step-${i}`} aria-selected={step === i} aria-controls="step-panel" className="step" onClick={() => { setStep(i); setAuto(false); }}>
            <span className="h3 block">{s.title}</span>
            <span className="mt-1 block text-slate-300">{s.text}</span>
            {step === i && playing && <span className="step-progress" style={{ animationDuration: `${SECONDS}s` }} onAnimationEnd={() => setStep((i + 1) % STEPS.length)} />}
          </button>
        ))}
      </div>
      <div id="step-panel" role="tabpanel" aria-labelledby={`step-${step}`} className="canvas-ground demo-stage grid min-h-[280px] min-w-0 content-center rounded-2xl border border-line-soft px-4 py-10">
        <div key={step} className="enter min-w-0">
          <MiniSim build={STEPS[step]!.build} graph={SMALL} scenario={STEPS[step]!.scenario} width={520} height={190} label={`${STEPS[step]!.title}: ${STEPS[step]!.text}`} />
        </div>
      </div>
    </div>
  );
}
