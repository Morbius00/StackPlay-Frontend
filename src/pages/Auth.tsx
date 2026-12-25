import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Dialog, TopBar } from '../app/ui';
import { messageOf } from '../lib/api';
import { signIn } from '../lib/auth';
import { guestDesigns, importGuestDesigns } from '../lib/repo';
import { toast, useErrorToast } from '../lib/toast';
import { HeroBackground } from './landing/HeroBackground';

const PERKS: [string, string][] = [
  ['Designs that follow you', 'Open your work on any device, with every run and every version.'],
  ['Build together', 'Design with teammates live, and choose who can edit or only view.'],
  ['Stacky, your AI coach', 'It can design your architecture, then explain what broke and why.'],
];

/** 0 to 3: long enough, mixed case or a number, and a symbol or a long phrase. */
const strength = (p: string) => (p.length < 8 ? 0 : 1 + Number(/\d/.test(p) && /[a-z]/i.test(p)) + Number(/[^A-Za-z0-9]/.test(p) || p.length >= 14));

export default function Auth({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const from: string = location.state?.from ?? '/workspace';
  /** Sent here from a page that needs an account. */
  const gated = !!location.state?.from;
  const [form, setForm] = useState({ email: '', password: '', displayName: '' });
  const [error, setError] = useState('');
  useErrorToast(error);
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState(0);
  const [show, setShow] = useState(false);
  const signup = mode === 'signup';

  useEffect(() => setError(''), [mode]);

  const leave = () => {
    navigate(from, { replace: true });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (signup && form.password.length < 8) return setError('Use at least 8 characters for the password.');
    setBusy(true);
    setError('');
    try {
      await signIn(mode, signup ? form : { email: form.email, password: form.password });
      const count = (await guestDesigns()).length;
      if (count) setOffer(count);
      else leave();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, key: keyof typeof form, type: string, autoComplete: string) => (
    <label className="block">
      <span className="small text-slate-300">{label}</span>
      <input className="input auth-input mt-1.5" type={type} required autoComplete={autoComplete} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  const level = strength(form.password);

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      <HeroBackground />
      <TopBar floating />
      <main className="relative mx-auto grid w-full max-w-[1040px] flex-1 items-center gap-14 px-5 pb-16 pt-32 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="enter hidden lg:block">
          <span className="docs-pill">{signup ? 'Create an account' : 'Welcome back'}</span>
          <h1 className="mt-5 text-balance text-[48px] font-medium leading-[52px] tracking-[-0.03em] [text-shadow:0_2px_28px_rgba(7,9,12,0.9)]">
            {signup ? <>Keep every design, <span className="font-[family-name:var(--font-accent)] font-normal italic">everywhere</span></> : <>Pick up where you <span className="font-[family-name:var(--font-accent)] font-normal italic">left off</span></>}
          </h1>
          <ul className="mt-10 space-y-5">
            {PERKS.map(([title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="auth-tick" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                <span><span className="block text-bone-100">{title}</span><span className="small block text-slate-400">{text}</span></span>
              </li>
            ))}
          </ul>
        </section>

        <form onSubmit={submit} className="auth-card enter relative w-full">
          <h2 className="text-[24px] font-medium leading-8 tracking-[-0.02em] text-bone-50">{signup ? 'Create your account' : 'Sign in'}</h2>
          <p className="small mt-1 text-slate-400">{gated ? 'You need an account to build, fork or collaborate. Exploring the ready-made designs does not.' : signup ? 'Keep your designs on any device and ask the AI coach.' : 'Welcome back. Your designs are waiting.'}</p>
          <div className="mt-7 space-y-4">
            {signup && field('Name', 'displayName', 'text', 'name')}
            {field('Email', 'email', 'email', 'email')}
            <div>
              <label className="block">
                <span className="small text-slate-300">{signup ? 'Password, 8 characters or more' : 'Password'}</span>
                <span className="relative mt-1.5 block">
                  <input className="input auth-input !pr-14" type={show ? 'text' : 'password'} required autoComplete={signup ? 'new-password' : 'current-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" className="auth-show" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
                </span>
              </label>
              {signup && form.password && (
                <div className="mt-2 flex items-center gap-2" aria-live="polite">
                  <span className="auth-meter" data-level={level}><i /><i /><i /></span>
                  <span className="small text-slate-400">{['Too short', 'Fine', 'Good', 'Strong'][level]}</span>
                </div>
              )}
              {!signup && <p className="small mt-2 text-right"><Link to="/forgot-password" className="text-slate-400 underline underline-offset-4 hover:text-bone-100">Forgot password?</Link></p>}
            </div>
          </div>
          {error && <p className="small mt-4 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-bad" role="alert">{error}</p>}
          <button className="btn btn-primary auth-submit mt-6 w-full" disabled={busy}>{busy ? 'One moment…' : <>{signup ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></>}</button>
          <p className="small mt-5 text-center text-slate-400">
            {signup ? 'Already have an account? ' : 'New here? '}
            <Link to={signup ? '/login' : '/signup'} state={{ from: location.state?.from }} className="text-bone-100 underline underline-offset-4">{signup ? 'Sign in' : 'Create an account'}</Link>
          </p>
          {gated && <p className="small mt-2 text-center"><Link to="/explore" className="text-slate-400 underline underline-offset-4 hover:text-bone-100">Keep exploring without an account</Link></p>}
        </form>
      </main>
      {offer > 0 && (
        <Dialog title="Bring your guest work along?" onClose={leave}>
          <p>{offer === 1 ? 'One design is' : `${offer} designs are`} saved on this device only. Import into your account, in a folder called “Imported from guest”.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={leave}>Not now</button>
            <button className="btn btn-primary" disabled={busy} onClick={async () => {
              setBusy(true);
              try {
                toast(`Imported ${await importGuestDesigns()} designs.`);
              } catch (e) {
                toast(`${messageOf(e)} Your work is still on this device.`, 'error');
              }
              leave();
            }}>Import</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
