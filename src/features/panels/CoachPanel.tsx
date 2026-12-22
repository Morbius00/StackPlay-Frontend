import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api, messageOf } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { isLocal } from '../../lib/repo';
import { useCanvas } from '../canvas/store';
import { clock, findHints, type Hint } from '../simulation/hints';
import { useSim, type Finished } from '../simulation/store';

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
  const [ai, setAi] = useState<{ runId: number; analysis?: Analysis; note?: string; left?: number } | null>(null);
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState<{ id: string; turns: { q: string; a?: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hints = useMemo(() => result?.hints ?? findHints(graph), [result, graph]);
  const canAsk = !!user && !!designId && !isLocal(designId);

  useEffect(() => {
    setThread(null);
    setError('');
    if (!user || !result) return;
    let gone = false;
    setAi({ runId: result.runId });
    api<Reply>('/coach/analyze', { method: 'POST', body: { context: contextOf(result, scenario) } })
      .then((r) => {
        if (gone) return;
        setAi({ runId: result.runId, analysis: r.source === 'rules' ? undefined : r.analysis, note: r.source === 'rules' ? 'The AI coach is not available right now, so these are the built-in checks.' : undefined, left: r.quota?.remaining });
      })
      .catch((e) => !gone && setAi({ runId: result.runId, note: `${messageOf(e)} Showing the built-in checks.` }));
    return () => {
      gone = true;
    };
  }, [result?.runId, user?.id]);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy || !designId) return;
    setBusy(true);
    setError('');
    try {
      let id = thread?.id;
      id ??= (await api('/coach/threads', { method: 'POST', body: { architectureId: designId, title: q.slice(0, 80), ...(result && { context: contextOf(result, scenario) }) } })).thread.id as string;
      const r = await api<Reply>(`/coach/threads/${id}/messages`, { method: 'POST', body: { question: q } });
      setThread((t) => ({ id: id!, turns: [...(t?.turns ?? []), { q, a: r.reply }] }));
      setQuestion('');
      if (r.quota) setAi((a) => a && { ...a, left: r.quota!.remaining });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const analysis = result && ai?.runId === result.runId ? ai.analysis : undefined;
  const thinking = !!user && !!result && ai?.runId === result.runId && !ai.analysis && !ai.note;
  const s = result?.summary;
  const name = (id?: string) => result?.graph.nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <div>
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
      {analysis ? (
        <>
          <p className="text-[13px] leading-5 text-bone-100">{analysis.headline}</p>
          <ul>{analysis.insights.map((i) => <Card key={i.title} tone="bg-focus" title={i.title} text={i.explanation} suggestions={i.suggestions} nodeId={i.nodeId} />)}</ul>
        </>
      ) : (
        <>
          {thinking && <p className="small mb-2 text-slate-400">The coach is reading your run…</p>}
          {!result && graph.nodes.length > 0 && <p className="small mb-1 text-slate-400">Before you run</p>}
          {hints.length ? <HintList hints={hints} /> : <p className="small">{result ? 'Nothing stands out in this run. Try more users or a failure.' : graph.nodes.length ? 'Nothing stands out yet. Run traffic to test it.' : 'Add components and the coach will point out what to watch.'}</p>}
        </>
      )}
      {ai?.note && result && <p className="small mt-2 text-slate-400">{ai.note}</p>}

      {thread?.turns.map((t, i) => (
        <div key={i} className="mt-4">
          <p className="small rounded-md bg-ink-800 px-3 py-2 text-bone-100">{t.q}</p>
          {t.a && <p className="small mt-2 whitespace-pre-line">{t.a}</p>}
        </div>
      ))}

      {!user ? (
        <p className="small mt-4 border-t border-line-soft pt-3">
          <Link to="/login" state={{ from: location.pathname }} className="text-bone-100 underline underline-offset-4">Sign in</Link> for the AI coach, which explains why a run went the way it did.
        </p>
      ) : canAsk ? (
        <form onSubmit={ask} className="mt-4 border-t border-line-soft pt-3">
          <label className="label" htmlFor="ask">Ask the coach</label>
          <input id="ask" className="input mt-1" maxLength={500} placeholder="Why did the database fill up?" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <div className="mt-2 flex items-center justify-between">
            <span className="small text-slate-400">{ai?.left !== undefined && `${ai.left} left today`}</span>
            <button className="btn btn-secondary !h-8" disabled={busy || !question.trim()}>{busy ? 'Asking…' : 'Ask'}</button>
          </div>
          {error && <p className="small mt-1 text-bad" role="alert">{error}</p>}
        </form>
      ) : (
        <p className="small mt-4 text-slate-400">Fork this design to ask the coach follow-up questions.</p>
      )}
      <p className="small mt-3 text-slate-400">The coach explains and suggests. You do the building.</p>
    </div>
  );
}
