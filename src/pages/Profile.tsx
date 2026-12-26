import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Avatar, uploadPhoto } from '../app/avatar';
import { Loader } from '../app/Loader';
import { TopBar } from '../app/ui';
import { RankCard } from '../features/crisis/RankCard';
import { api, messageOf } from '../lib/api';
import { signOut, updateProfile, useAuth } from '../lib/auth';
import { choose, picked, QUESTIONS, type Answers } from '../lib/questions';
import { toast, useErrorToast } from '../lib/toast';

type Usage = Record<'architectures' | 'folders', { used: number; max: number }>;

/** The same choices in any order count as no change. */
const same = (a: Answers, b: Answers) => QUESTIONS.every((q) => picked(a, q.key).sort().join() === picked(b, q.key).sort().join());

export default function Profile() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.displayName);
  /** undefined while loading, null when the questions were skipped. */
  const [saved, setSaved] = useState<Answers | null | undefined>(undefined);
  const [draft, setDraft] = useState<Answers>({});
  const [usage, setUsage] = useState<Usage | null>(null);
  const [problem, setProblem] = useState('');
  useErrorToast(problem);
  const [busy, setBusy] = useState(false);

  function load() {
    setProblem('');
    api<{ answers: Answers | null }>('/auth/me/onboarding')
      .then(({ answers }) => {
        setSaved(answers);
        setDraft(answers ?? {});
      })
      .catch((e) => setProblem(messageOf(e)));
  }
  useEffect(() => {
    load();
    // The counts are a bonus: the page is complete without them.
    api<{ usage: Usage }>('/auth/me/usage').then((r) => setUsage(r.usage)).catch((e) => toast(messageOf(e), 'error'));
  }, []);

  async function save(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      toast(done);
    } catch (e) {
      toast(messageOf(e), 'error');
    }
    setBusy(false);
  }

  const complete = QUESTIONS.every((q) => picked(draft, q.key).length);
  const changed = saved !== undefined && !same(draft, saved ?? {});
  const joined = user.createdAt && new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <main className="mx-auto grid w-full max-w-[1000px] flex-1 grid-cols-[minmax(0,1fr)] content-start items-start gap-5 px-5 py-10 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-5">
          <aside className="profile-card" aria-label="Account">
            <div className="profile-banner" aria-hidden="true" />
            <div className="px-5 pb-5 text-center">
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ''; if (chosen) void uploadPhoto(chosen); }} />
              <button className="profile-photo" onClick={() => file.current?.click()} aria-label={user.avatarUrl ? 'Change photo' : 'Upload photo'}>
                <Avatar user={user} />
                <span className="profile-camera" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                </span>
              </button>
              <h1 className="mt-3 truncate text-[20px] font-medium text-bone-50">{user.displayName}</h1>
              <p className="small truncate text-slate-400">{user.email}</p>
              {joined && <p className="small mt-1 text-slate-500">Member since {joined}</p>}
              {user.avatarUrl && <button className="small mt-2 text-slate-400 underline underline-offset-4 hover:text-bone-100" disabled={busy} onClick={() => save(() => updateProfile('avatar', 'DELETE'), 'Photo removed.')}>Remove photo</button>}
              {usage && (
                <dl className="mt-5 grid grid-cols-2 gap-2">
                  {([['Designs', usage.architectures.used], ['Folders', usage.folders.used]] as const).map(([label, n]) => (
                    <div key={label} className="rounded-lg border border-line-soft bg-ink-850 py-2">
                      <dd className="text-[20px] text-bone-50">{n}</dd>
                      <dt className="small text-slate-400">{label}</dt>
                    </div>
                  ))}
                </dl>
              )}
              <button className="btn btn-ghost mt-4 w-full" onClick={() => signOut().then(() => navigate('/'))}>Sign out</button>
            </div>
          </aside>
          <RankCard list />
        </div>

        <div className="space-y-5">
          <form className="profile-card p-5" onSubmit={(e) => { e.preventDefault(); void save(() => updateProfile('', 'PATCH', { displayName: name.trim() }), 'Name saved.'); }}>
            <h2 className="h3">Display name</h2>
            <p className="small mt-1 text-slate-400">Teammates see this when you design together.</p>
            <div className="mt-3 flex gap-2">
              <input className="input min-w-0 flex-1" aria-label="Name" required maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="btn btn-primary flex-none" disabled={busy || !name.trim() || name.trim() === user.displayName}>Save</button>
            </div>
          </form>

          <section className="profile-card p-5" aria-labelledby="about-you">
            <h2 id="about-you" className="h3">About you</h2>
            {problem ? (
              <p className="small mt-2 text-bad" role="alert">{problem} <button className="underline underline-offset-4" onClick={load}>Try again</button></p>
            ) : saved === undefined ? (
              <div className="py-8"><Loader label="Loading your answers…" /></div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); void save(async () => { await updateProfile('onboarding', 'PUT', { answers: draft }); setSaved(draft); }, 'Answers saved.'); }}>
                <p className="small mt-1 text-slate-400">{saved ? 'Tap to change anything that is no longer true.' : 'You skipped these. Answer them whenever you like.'}</p>
                {QUESTIONS.map((q) => (
                  <fieldset key={q.key} className="profile-question">
                    <legend className="sr-only">{q.title}</legend>
                    <div className="flex items-baseline justify-between gap-3" aria-hidden="true">
                      <span className="text-[14px] text-bone-100">{q.short}</span>
                      <span className="small text-slate-500">{q.several ? 'Choose any' : 'Choose one'}</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {q.options.map(([value, label, hint]) => (
                        <label key={value} className="profile-chip" title={hint || undefined}>
                          <input type={q.several ? 'checkbox' : 'radio'} name={q.key} value={value} checked={picked(draft, q.key).includes(value)} onChange={() => setDraft(choose(draft, q, value))} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
                {changed && (
                  <div className="profile-unsaved" role="status">
                    <span className="small mr-auto text-slate-300">{complete ? 'You have unsaved changes.' : 'Pick at least one answer in each.'}</span>
                    <button type="button" className="btn btn-ghost !h-8" disabled={busy} onClick={() => setDraft(saved ?? {})}>Discard</button>
                    <button className="btn btn-primary !h-8" disabled={busy || !complete}>Save answers</button>
                  </div>
                )}
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
