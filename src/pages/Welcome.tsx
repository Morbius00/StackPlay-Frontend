import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Wordmark } from '../app/ui';
import { messageOf } from '../lib/api';
import { updateProfile, useAuth } from '../lib/auth';
import { choose, picked, QUESTIONS, type Answers } from '../lib/questions';
import { HeroBackground } from './landing/HeroBackground';
import { useErrorToast } from '../lib/toast';

export default function Welcome() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const from: string = useLocation().state?.from ?? '/workspace';
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useErrorToast(error);
  const question = QUESTIONS[step]!;
  const last = step === QUESTIONS.length - 1;
  const answered = picked(answers, question.key).length > 0;

  if (user.onboarded !== false) return <Navigate to={from} replace />;

  /** Saving marks the person as asked, and the line above then moves them on. */
  async function finish(result: Answers | null) {
    setBusy(true);
    setError('');
    try {
      await updateProfile('onboarding', 'PUT', { answers: result });
      navigate(from, { replace: true });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      <HeroBackground />
      <header className="relative px-6 py-5"><Wordmark /></header>
      <main className="relative mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-5 pb-16">
        <form
          className="auth-card enter"
          onSubmit={(e) => {
            e.preventDefault();
            if (!answered) return;
            if (last) void finish(answers);
            else setStep(step + 1);
          }}
        >
          <div className="flex items-center justify-between">
            <span className="small text-slate-400">Question {step + 1} of {QUESTIONS.length}</span>
            <span className="flex gap-1.5" aria-hidden="true">
              {QUESTIONS.map((q, i) => <i key={q.key} className={`h-1 w-6 rounded-full ${i <= step ? 'bg-focus' : 'bg-line'}`} />)}
            </span>
          </div>
          <fieldset key={question.key} className="enter mt-5 border-0 p-0">
            <legend className="text-[22px] font-medium leading-8 tracking-[-0.02em] text-bone-50">{question.title}</legend>
            <p className="small mt-1 text-slate-400">{question.why}</p>
            <div className="mt-4 space-y-2">
              {question.options.map(([value, label, hint]) => (
                <label key={value} className="welcome-option">
                  <input type={question.several ? 'checkbox' : 'radio'} name={question.key} value={value} checked={picked(answers, question.key).includes(value)} onChange={() => setAnswers(choose(answers, question, value))} />
                  <span><span className="block text-[14px] text-bone-100">{label}</span>{hint && <span className="small block text-slate-400">{hint}</span>}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p className="small mt-4 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-bad" role="alert">{error}</p>}
          <div className="mt-6 flex items-center gap-2">
            {step > 0 && <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
            <button className="btn btn-primary ml-auto" disabled={busy || !answered}>{busy ? 'One moment…' : last ? 'Finish' : 'Continue'}</button>
          </div>
        </form>
        <button className="small mt-4 self-center text-slate-400 underline underline-offset-4 hover:text-bone-100" disabled={busy} onClick={() => finish(null)}>Skip these questions</button>
      </main>
    </div>
  );
}
