import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { Link, useLocation } from 'react-router';
import { api, messageOf } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { isLocal } from '../../lib/repo';
import { useCanvas } from '../canvas/store';
import { clock, findHints, type Hint } from '../simulation/hints';
import { Mascot } from '../../app/Mascot';
import { CoachAvatar } from './CoachAvatar';
import { CodeDialog } from '../codegen/CodeDialog';
import { DesignMeter } from '../score/DesignMeter';
import { useSim, type Finished } from '../simulation/store';
import { useErrorToast } from '../../lib/toast';

interface Insight {
  title: string;
  explanation: string;
  nodeId?: string | null;
  suggestions: string[];
}
interface Analysis {
  headline: string;
  insights: Insight[];
}
interface Reply {
  source: 'ai' | 'cache' | 'rules';
  /** Follow-up answers are plain text. */
  reply?: string;
  analysis?: Analysis;
  quota?: { remaining: number; limit: number };
}

const DOT = { high: 'bg-bad', medium: 'bg-warn', low: 'bg-slate-400' } as const;

function Card({ tone, title, text, suggestions, nodeId }: { tone: string; title: string; text: string; suggestions: string[]; nodeId?: string | null }) {
  const point = (id: string | null) => useCanvas.setState({ highlight: id });
  return (
    <li
      className="border-b border-line-soft py-3 last:border-0" tabIndex={nodeId ? 0 : -1}
      onMouseEnter={() => nodeId && point(nodeId)} onMouseLeave={() => point(null)} onFocus={() => nodeId && point(nodeId)} onBlur={() => point(null)}
    >
      <h3 className="flex items-start gap-2 text-[13px] leading-5">
        <span className={`mt-[7px] h-1.5 w-1.5 flex-none rounded-full ${tone}`} />{title}
      </h3>
      <p className="small mt-1 pl-3.5">{text}</p>
      {suggestions.length > 0 && (
        <ul className="small mt-1 pl-3.5 text-slate-400">
          {suggestions.map((s) => <li key={s} className="flex gap-2"><span aria-hidden>–</span><span>{s}</span></li>)}
        </ul>
      )}
    </li>
  );
}

export const HintList = ({ hints }: { hints: Hint[] }) => (
  <ul>
    {hints.map((h) => <Card key={h.id + (h.nodeId ?? '')} tone={DOT[h.severity]} title={h.message} text="" suggestions={h.suggestion ? [h.suggestion] : []} nodeId={h.nodeId} />)}
  </ul>
);

interface Answer {
  analysis?: Analysis;
  note?: string;
  thinking?: boolean;
}

/** Kept outside the panel, so switching tabs never loses an answer or asks for it twice. */
const useAnswers = create<{ byRun: Record<string, Answer>; left?: number; limit?: number }>(() => ({ byRun: {} }));
const keepAnswer = (key: string, answer: Answer) => useAnswers.setState((s) => ({ byRun: { ...s.byRun, [key]: answer } }));
const keepQuota = (q?: { remaining: number; limit: number }) => q && useAnswers.setState({ left: q.remaining, limit: q.limit });

/** Frames anything the model wrote, so it is never mistaken for the built-in checks. */
function FromAi({ thinking, children }: { thinking?: boolean; children: React.ReactNode }) {
  return (
    <section className="ai-card" aria-label="Stacky’s suggestion" aria-busy={thinking}>
      <header className="mb-2.5 flex items-center gap-2">
        <CoachAvatar />
        <span className="text-[13px] font-medium text-bone-100">Stacky</span>
        <span className="flex-1" />
        <span className="label mono">{thinking ? 'Thinking' : 'AI'}</span>
      </header>
      {children}
    </section>
  );
}

/** One finding, in the order a learner reads it: what happened, why, what to try. */
function Finding({ insight }: { insight: Insight }) {
  const point = (id: string | null) => useCanvas.setState({ highlight: id });
  const { nodeId } = insight;
  return (
    <li
      className="border-t border-line-soft py-3 last:pb-0" tabIndex={nodeId ? 0 : -1}
      onMouseEnter={() => nodeId && point(nodeId)} onMouseLeave={() => point(null)} onFocus={() => nodeId && point(nodeId)} onBlur={() => point(null)}
    >
      <h3 className="text-[13px] font-medium leading-5 text-bone-100">{insight.title}</h3>
      {insight.explanation && <p className="small mt-1">{insight.explanation}</p>}
      {insight.suggestions.length > 0 && (
        <div className="small mt-2 border-l border-focus pl-2.5">
          <p className="label">Try this</p>
          <ul className="text-bone-100">{insight.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
    </li>
  );
}

/** The facts the coach is allowed to see: metrics and names, never account details. */
function contextOf(result: Finished, scenario?: { title: string; story: string } | null) {
  const { graph, summary, hints } = result;
  return {
    summary,
    nodes: graph.nodes.map((n) => ({ id: n.id, kind: n.kind, label: n.label, instances: n.config.instances, peakUtilisation: summary.peakUtilisation[n.id] })),
    hints: hints.map((h) => ({ id: h.id, severity: h.severity, message: h.message, ...(h.nodeId && { nodeId: h.nodeId }) })),
    ...(scenario && { scenario: { title: scenario.title, ...(scenario.story && { story: scenario.story }) } }),
    events: useSim.getState().events.slice(0, 40).map((e) => ({ atSecond: e.atSecond, text: e.text })),
  };
}

export function CoachPanel({ designId }: { designId: string | null }) {
  const graph = useCanvas((s) => s.graph);
  const result = useSim((s) => s.result);
  const scenario = useSim((s) => s.scenario);
  const user = useAuth((s) => s.user);
  const location = useLocation();
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState<{ id: string; turns: { q: string; a?: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);
  useErrorToast(error);
  const hints = useMemo(() => result?.hints ?? findHints(graph), [result, graph]);
  const canAsk = !!user && !!designId && !isLocal(designId);

  // One answer for each person and run. Nothing is sent until they ask for it.
  const key = user && result ? `${user.id}:${result.runId}` : '';
  const answer = useAnswers((s) => s.byRun[key]);
  const left = useAnswers((s) => s.left);
  const limit = useAnswers((s) => s.limit);

  useEffect(() => {
    setThread(null);
    setError('');
  }, [result?.runId, user?.id]);

  // Reading the allowance costs nothing, and tells people what a click will use.
  useEffect(() => {
    if (user) api<{ remaining: number; limit: number }>('/coach/quota').then(keepQuota, () => {});
  }, [user?.id]);

  async function explain() {
    if (!result || !key || answer?.thinking) return;
    keepAnswer(key, { thinking: true });
    try {
      const r = await api<Reply>('/coach/analyze', { method: 'POST', body: { context: contextOf(result, scenario) } });
      keepQuota(r.quota);
      keepAnswer(key, r.source === 'rules' ? { note: 'Stacky is not available right now, so these are the built-in checks.' } : { analysis: r.analysis });
    } catch (e) {
      keepAnswer(key, { note: `${messageOf(e)} Showing the built-in checks.` });
    }
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy || !designId) return;
    setBusy(true);
    setError('');
    try {
      let id = thread?.id;
      id ??= (await api('/coach/threads', { method: 'POST', body: { architectureId: designId, useAi: false, title: q.slice(0, 80), ...(result && { context: contextOf(result, scenario) }) } })).thread.id as string;
      const r = await api<Reply>(`/coach/threads/${id}/messages`, { method: 'POST', body: { question: q } });
      const answered = r.source !== 'rules';
      setThread((t) => ({ id: id!, turns: [...(t?.turns ?? []), ...(answered ? [{ q, a: r.reply }] : [])] }));
      if (answered) setQuestion('');
      else setError('Stacky could not answer just now. Your question was not counted. Try again in a minute.');
      keepQuota(r.quota);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const analysis = answer?.analysis;
  const thinking = !!answer?.thinking;
  const spent = left === 0;
  const s = result?.summary;
  const name = (id?: string) => result?.graph.nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <div>
      <DesignMeter />
      {s && (
        <div className="mb-3 border-b border-line pb-3" role="status">
          <p className={`h3 ${s.verdict === 'failed' ? '!text-bad' : s.verdict === 'degraded' ? '!text-warn' : '!text-ok'}`}>
            {s.verdict === 'healthy' ? 'It held' : s.verdict === 'degraded' ? 'It held, with losses' : 'It broke'}
          </p>
          <p className="small mt-1">
            {s.droppedPercent.toFixed(1)}% of requests failed, p95 {Math.round(s.p95LatencyMs)} ms.
            {s.firstFailure && ` First failure: ${name(s.firstFailure.nodeId)} at ${clock(s.firstFailure.atSecond)}.`}
          </p>
        </div>
      )}
      {/* One source at a time: the model's answer, or the built-in checks when there is none. */}
      {analysis ? (
        <FromAi>
          <p className="text-[13px] font-medium leading-5 text-bone-50">{analysis.headline}</p>
          <ul className="mt-2.5">{analysis.insights.map((i) => <Finding key={i.title} insight={i} />)}</ul>
        </FromAi>
      ) : thinking ? (
        <div role="status">
          <FromAi thinking>
            <Mascot pose="think" className="mascot-thinking mx-auto mb-2 h-28" />
            <p className="small mb-2.5 text-center">Stacky is reading your run…</p>
            <div className="space-y-2" aria-hidden="true"><div className="ai-line" /><div className="ai-line w-4/5" /><div className="ai-line w-3/5" /></div>
          </FromAi>
        </div>
      ) : (
        <>
          {result && user && (
            <div className="mb-3">
              <div className="mb-2 flex items-end gap-2">
                <Mascot pose="wave" className="h-20 flex-none" />
                <p className="mascot-says">{answer?.note ? 'That did not work. Shall I try again?' : 'Want me to explain what happened in this run?'}</p>
              </div>
              <button className="btn btn-secondary w-full" onClick={explain} disabled={spent}>
                <CoachAvatar />{answer?.note ? 'Try again' : 'Ask Stacky to explain'}
              </button>
              <p className="small mt-1.5 text-slate-400" role="status">
                {answer?.note ?? (spent ? 'No messages for Stacky left today. The built-in checks still work.' : left !== undefined ? `Uses 1 of your ${left} AI messages left today.` : '')}
              </p>
            </div>
          )}
          {hints.length > 0 && <p className="label mb-1">{result ? 'Built-in checks' : 'Built-in checks, before you run'}</p>}
          {hints.length ? <HintList hints={hints} /> : <p className="small">{result ? 'Nothing stands out in this run. Try more users or a failure.' : graph.nodes.length ? 'Nothing stands out yet. Run traffic to test it.' : 'Add components and the coach will point out what to watch.'}</p>}
        </>
      )}

      {thread?.turns.map((t, i) => (
        <div key={i} className="mt-4 space-y-2">
          <p className="small ml-8 rounded-xl bg-ink-800 px-3 py-2 text-bone-100"><span className="label block">You</span>{t.q}</p>
          {t.a && <FromAi><p className="small whitespace-pre-line">{t.a}</p></FromAi>}
        </div>
      ))}
      {busy && <div className="mt-2" role="status"><FromAi thinking><div className="space-y-2" aria-hidden="true"><div className="ai-line" /><div className="ai-line w-3/5" /></div></FromAi></div>}

      {graph.nodes.some((n) => n.kind !== 'users') && (
        <div className="mt-4 border-t border-line-soft pt-3">
          <button className="btn btn-secondary w-full" onClick={() => setShowCode(true)}><CoachAvatar />Get code for this design</button>
          <p className="small mt-1.5 text-slate-400">Starter code from your boxes and links. It does not use your AI messages.</p>
        </div>
      )}
      {showCode && <CodeDialog onClose={() => setShowCode(false)} />}

      {!user ? (
        <p className="small mt-4 border-t border-line-soft pt-3">
          <Link to="/login" state={{ from: location.pathname }} className="text-bone-100 underline underline-offset-4">Sign in</Link> so Stacky, the AI coach, can explain why a run went the way it did.
        </p>
      ) : canAsk ? (
        <form onSubmit={ask} className="mt-4 border-t border-line-soft pt-3">
          <label className="label" htmlFor="ask">Ask Stacky</label>
          <input id="ask" className="input mt-1" maxLength={500} placeholder="Why did the database fill up?" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <div className="mt-2 flex items-center justify-between">
            <span className="small text-slate-400">{left !== undefined && `${left} of ${limit} left today`}</span>
            <button className="btn btn-secondary !h-8" disabled={busy || spent || !question.trim()}>{busy ? 'Asking…' : 'Ask'}</button>
          </div>
          {error && <p className="small mt-1 text-bad" role="alert">{error}</p>}
        </form>
      ) : (
        <p className="small mt-4 text-slate-400">Fork this design to ask Stacky follow-up questions.</p>
      )}
      <p className="small mt-3 text-slate-400">Stacky explains and suggests. You do the building.</p>
    </div>
  );
}
