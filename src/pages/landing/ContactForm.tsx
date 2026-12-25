import { useState } from 'react';
import { api, ApiError, messageOf } from '../../lib/api';
import { useErrorToast } from '../../lib/toast';

/** A note to the owner of the site. The server mails it on, so no address is ever in the page. */
export function ContactForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing');
  const [problem, setProblem] = useState('');
  useErrorToast(problem);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const extra = String(new FormData(event.currentTarget).get('extra') ?? '');
    setState('sending');
    setProblem('');
    try {
      // Handing mail over takes a few seconds, which is not the server waking up.
      await api('/contact', { method: 'POST', body: { email, message, extra }, timeoutMs: 30_000, slowAfterMs: 10_000 });
      setState('sent');
    } catch (error) {
      // The first thing to fix, without the field name the server puts in front of it.
      setProblem((error instanceof ApiError && error.code === 'validation_failed' && error.details?.[0]?.message) || messageOf(error));
      setState('writing');
    }
  }

  if (state === 'sent')
    return (
      <div className="lp-contact lp-contact-sent" role="status">
        <p className="text-[17px] text-bone-50">Message sent</p>
        <p>Any reply will come to <span className="break-all text-bone-100">{email}</span>.</p>
        <button type="button" className="lp-cta" onClick={() => { setMessage(''); setState('writing'); }}>Write another</button>
      </div>
    );

  return (
    <form className="lp-contact" onSubmit={send} aria-labelledby="contact-lead">
      <p id="contact-lead" className="small text-slate-400">Have a question or an idea? Connect with me.</p>
      <input className="input" type="email" required maxLength={254} autoComplete="email" aria-label="Your email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <textarea className="input" required minLength={5} maxLength={2000} rows={4} aria-label="Your message" placeholder="What would you like to say?" value={message} onChange={(e) => setMessage(e.target.value)} />
      {/* People never see this one. Bots fill in every field they find. */}
      <input className="lp-contact-extra" name="extra" tabIndex={-1} autoComplete="off" aria-hidden="true" data-1p-ignore="" data-lpignore="true" />
      {problem && <p role="alert" className="small text-bad">{problem}</p>}
      <button className="lp-cta lp-cta-primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Connect'}</button>
    </form>
  );
}
