import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { TopBar } from '../app/ui';
import { api, ApiError, messageOf, token } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { HeroBackground } from './landing/HeroBackground';

function Card({ title, text, onSubmit, children }: { title: string; text: string; onSubmit?: (e: React.FormEvent) => void; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      <HeroBackground />
      <TopBar floating />
      <main className="relative mx-auto grid w-full max-w-[440px] flex-1 items-center px-5 pb-16 pt-32">
        <form onSubmit={onSubmit} className="auth-card enter relative w-full">
          <h1 className="text-[24px] font-medium leading-8 tracking-[-0.02em] text-bone-50">{title}</h1>
          <p className="small mt-1 text-slate-400">{text}</p>
          {children}
        </form>
      </main>
    </div>
  );
}

const Problem = ({ text }: { text: string }) =>
  text ? <p className="small mt-4 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-bad" role="alert">{text}</p> : null;

const BackToSignIn = () => (
  <p className="small mt-5 text-center"><Link to="/login" className="text-slate-400 underline underline-offset-4 hover:text-bone-100">Back to sign in</Link></p>
);

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing');
  const [error, setError] = useState('');
  useErrorToast(error);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setState('sent');
    } catch (err) {
      setError(messageOf(err));
      setState('writing');
    }
  }

  if (state === 'sent')
    return (
      <Card title="Check your email" text={`If there is an account for ${email}, a link to choose a new password is on its way. It works for 30 minutes.`}>
        <p className="small mt-4 text-slate-400">Nothing there after a minute? Look in the spam folder.</p>
        <button type="button" className="btn btn-secondary mt-6 w-full" onClick={() => setState('writing')}>Use a different email</button>
        <BackToSignIn />
      </Card>
    );

  return (
    <Card title="Forgot your password?" text="Enter your email and we will send you a link to choose a new one." onSubmit={submit}>
      <label className="mt-7 block">
        <span className="small text-slate-300">Email</span>
        <input className="input auth-input mt-1.5" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <Problem text={error} />
      <button className="btn btn-primary auth-submit mt-6 w-full" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send reset link'}</button>
      <BackToSignIn />
    </Card>
  );
}

export function ResetPassword() {
  const link = useLocation().hash.slice(1);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [state, setState] = useState<'writing' | 'saving' | 'done' | 'expired'>(link ? 'writing' : 'expired');
  const [error, setError] = useState('');
  useErrorToast(error);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters for the password.');
    if (password !== again) return setError('The two passwords do not match.');
    setState('saving');
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token: link, password } });
      // Every session ended on the server, including one in this browser.
      token.set(null);
      setState('done');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'reset_link_invalid') return setState('expired');
      setError(messageOf(err));
      setState('writing');
    }
  }

  if (state === 'done')
    return (
      <Card title="Password changed" text="Sign in with your new password. Other devices have been signed out.">
        {/* A full load, so nothing remembers the old session. */}
        <a className="btn btn-primary auth-submit mt-6 w-full" href="/login">Sign in</a>
      </Card>
    );

  if (state === 'expired')
    return (
      <Card title="This link no longer works" text="It has expired or was already used.">
        <Link className="btn btn-primary auth-submit mt-6 w-full" to="/forgot-password">Send me a new link</Link>
        <BackToSignIn />
      </Card>
    );

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="block">
      <span className="small text-slate-300">{label}</span>
      <input className="input auth-input mt-1.5" type={show ? 'text' : 'password'} required autoComplete="new-password" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <Card title="Choose a new password" text="8 characters or more." onSubmit={submit}>
      <div className="mt-7 space-y-4">
        {field('New password', password, setPassword)}
        {field('Type it again', again, setAgain)}
        <label className="small flex items-center gap-2 text-slate-400"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
      </div>
      <Problem text={error} />
      <button className="btn btn-primary auth-submit mt-6 w-full" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : 'Change password'}</button>
    </Card>
  );
}
