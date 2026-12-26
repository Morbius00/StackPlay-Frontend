/** Visitors and sign-ups. Part of the development build only, and answered only by a server on this computer. */
import { useEffect, useState } from 'react';
import { TopBar } from '../app/ui';
import { api, messageOf } from '../lib/api';

interface Report {
  visitors: number;
  signedInVisitors: number;
  accounts: number;
  days: { day: string; visitors: number; signedIn: number; newAccounts: number }[];
}

export default function Stats() {
  const [report, setReport] = useState<Report | null>(null);
  const [problem, setProblem] = useState('');
  const load = () => {
    setProblem('');
    api<Report>('/stats').then(setReport).catch((e) => setProblem(messageOf(e)));
  };
  useEffect(load, []);
  const today = report?.days.find((d) => d.day === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));

  return (
    <div>
      <TopBar />
      <main className="mx-auto max-w-[720px] px-5 py-10">
        <div className="flex items-center justify-between gap-4">
          <h1 className="h3">Visitors and sign-ins</h1>
          <button className="btn btn-secondary" onClick={load}>Refresh</button>
        </div>
        <p className="small mt-1 text-slate-400">Only on this computer. Days are in Indian time.</p>
        {problem && <p className="small mt-4 text-bad" role="alert">{problem} Is the backend running?</p>}
        {report && (
          <>
            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Visitors', report.visitors], ['Visitors today', today?.visitors ?? 0], ['Accounts', report.accounts], ['Visited signed in', report.signedInVisitors]] as const).map(([label, n]) => (
                <div key={label} className="profile-card p-4">
                  <dt className="label">{label}</dt>
                  <dd className="metric mt-1">{n.toLocaleString('en-US')}</dd>
                </div>
              ))}
            </dl>
            <div className="profile-card mt-5 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-slate-400">
                  <tr>{['Day', 'Visitors', 'Signed in', 'New accounts'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="mono text-bone-100">
                  {report.days.map((d) => (
                    <tr key={d.day} className="border-t border-line-soft">
                      <td className="px-4 py-2">{d.day}</td><td className="px-4 py-2">{d.visitors}</td><td className="px-4 py-2">{d.signedIn}</td><td className="px-4 py-2">{d.newAccounts}</td>
                    </tr>
                  ))}
                  {!report.days.length && <tr className="border-t border-line-soft"><td className="px-4 py-3 text-slate-400" colSpan={4}>Nothing counted yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
