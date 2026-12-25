import { Loader } from './Loader';
/** Who may open this design, and what they may do. Shown to the owner. */
import { useEffect, useState } from 'react';
import { api, messageOf } from '../lib/api';
import { toast, useErrorToast } from '../lib/toast';
import { Dialog } from './ui';

type Visibility = 'private' | 'view' | 'edit';
type MemberRole = 'viewer' | 'editor';
interface Sharing {
  visibility: Visibility;
  members: { userId: string; email: string; displayName: string; role: MemberRole }[];
}

const OPTIONS: { value: Visibility; name: string; text: string }[] = [
  { value: 'private', name: 'Private', text: 'Only you and the people you add below.' },
  { value: 'view', name: 'Anyone with the link can view', text: 'Anyone signed in can look and run, but not change.' },
  { value: 'edit', name: 'Anyone with the link can edit', text: 'Anyone signed in to Stackplay can make changes.' },
];

/** `path` is a route of this app, such as /a/:id or /workspace/:id. */
export const copyPath = (path: string) =>
  navigator.clipboard.writeText(location.origin + path).then(() => toast('Link copied.'), () => toast(location.origin + path));
export const copyLink = (id: string) => copyPath(`/a/${id}`);

export function ShareDialog({ id, kind = 'design', name, note, onClose }: { id: string; kind?: 'design' | 'workspace'; name?: string; note?: string; onClose: () => void }) {
  const [sharing, setSharing] = useState<Sharing | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('editor');
  const [error, setError] = useState('');
  useErrorToast(error);
  const base = kind === 'design' ? `/architectures/${id}` : `/workspaces/${id}`;
  const path = kind === 'design' ? `/a/${id}` : `/workspace/${id}`;

  const run = (work: Promise<Sharing>) =>
    work.then(
      (s) => { setSharing(s); setError(''); return true; },
      (e) => { setError(messageOf(e)); return false; },
    );
  useEffect(() => {
    void run(api(`${base}/members`));
  }, [base]);

  return (
    <Dialog wide title={name ? `Share “${name}”` : 'Share and collaborate'} onClose={onClose}>
      {note && <p className="small mb-3 text-slate-400">{note}</p>}
      {!sharing && !error && <Loader label="Loading who has access…" />}
      {sharing && (
        <>
          <form className="flex flex-wrap gap-2" onSubmit={(e) => {
            e.preventDefault();
            void run(api(`${base}/members`, { method: 'POST', body: { email, role } })).then((ok) => ok && setEmail(''));
          }}>
            <input className="input min-w-0 flex-1" type="email" required aria-label="Email of the person to add" placeholder="colleague@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <select className="input !w-32" aria-label="Permission" value={role} onChange={(e) => setRole(e.target.value as MemberRole)}>
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button className="btn btn-primary">Add</button>
          </form>
          <p className="small mt-1 text-slate-400">They need a Stackplay account with that email. {kind === 'design' ? 'The design then shows up under Shared with me.' : 'They get every project in this workspace.'}</p>

          <ul className="mt-3 max-h-48 overflow-y-auto">
            {sharing.members.map((m) => (
              <li key={m.userId} className="flex items-center gap-2 border-b border-line-soft py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-bone-100">{m.displayName}</span>
                  <span className="small block truncate text-slate-400">{m.email}</span>
                </span>
                <select className="input !w-32" aria-label={`Permission for ${m.displayName}`} value={m.role}
                  onChange={(e) => void run(api(`${base}/members/${m.userId}`, { method: 'PATCH', body: { role: e.target.value } }))}>
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
                <button className="btn btn-ghost !h-8 !text-bad" onClick={() => api(`${base}/members/${m.userId}`, { method: 'DELETE' }).then(() => run(api(`${base}/members`)), (e) => setError(messageOf(e)))}>Remove</button>
              </li>
            ))}
          </ul>

          <fieldset className="mt-4 space-y-2">
            <legend className="label mb-2">General access</legend>
            {OPTIONS.map((o) => (
              <label key={o.value} className={`flex cursor-pointer gap-3 rounded-md border p-2 ${sharing.visibility === o.value ? 'chosen' : 'border-line'}`}>
                <input type="radio" name="visibility" className="mt-1" checked={sharing.visibility === o.value} onChange={() => void run(api(`${base}/access`, { method: 'PUT', body: { visibility: o.value } }))} />
                <span>
                  <span className="block text-bone-100">{o.name}</span>
                  <span className="small block text-slate-400">{o.text}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {error && <p className="small mt-3 text-bad" role="alert">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={() => copyPath(path)}>Copy link</button>
        <button className="btn btn-primary" onClick={onClose}>Done</button>
      </div>
    </Dialog>
  );
}
