/**
 * The live session of a server design: sends this person's changes, applies
 * everyone else's, and tracks who is here. It also is how the design is saved.
 */
import { create } from 'zustand';
import { useCanvas } from '../features/canvas/store';
import { sim, useSim } from '../features/simulation/store';
import type { Graph } from '../shared/graph';
import { applyOps, diffOps, type Op } from '../shared/ops';
import type { ScenarioConfig } from '../shared/scenario';
import { BASE, token } from './api';
import { pending as kept } from './repo';
import { useSave } from './save';
import { toast } from './toast';

export type Role = 'owner' | 'editor' | 'viewer';

export interface Peer {
  id: string;
  userId: string | null;
  name: string;
  role: Role;
  selected: string[];
  cursor: { x: number; y: number } | null;
}

export interface SharedRun {
  by: string;
  title: string;
  config: ScenarioConfig;
}

interface LiveState {
  peers: Peer[];
  role: Role | null;
  /** A run someone else started, offered to this person. */
  run: SharedRun | null;
  /** Bumped when the design's scenarios change. */
  scenariosChanged: number;
  /** Set when the server will not let this person back in. */
  lost: string | null;
}

export const useLive = create<LiveState>(() => ({ peers: [], role: null, run: null, scenariosChanged: 0, lost: null }));

const COLOURS = ['#8da6ff', '#63d6b5', '#f2b766', '#e98bc5', '#b79bff', '#6cc7ef', '#f08a7a', '#b5d667'];
/** The same person has the same colour on every screen. */
export const colourOf = (peer: { userId: string | null; id: string }) =>
  COLOURS[[...(peer.userId ?? peer.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % COLOURS.length]!;

const SEND_EVERY = 60;
const real = () => {
  const s = useCanvas.getState();
  return s.held ?? s.graph;
};
let cursorSender: ((at: Peer['cursor']) => void) | null = null;
export const sendCursor = (at: Peer['cursor']) => cursorSender?.(at);

export function startLive(designId: string, loaded: Graph, revision: number) {
  let socket: WebSocket | null = null;
  let joined = false;
  let stopped = false;
  let seq = 0;
  let base = revision;
  /** The canvas as far as it has been turned into ops. */
  let synced = loaded;
  /** This design's own latest graph, so a late write never picks up another design. */
  let latest = real();
  /** Sent or waiting to be sent, and not yet acknowledged. */
  let queue: { seq: number; ops: Op[] }[] = [];
  /** Sent something the server has not yet reported as written. */
  let awaitingSave = false;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let keepTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retries = 0;
  let cursorAt = 0;
  const waiting = new Map<number, () => void>();

  useLive.setState({ peers: [], role: null, run: null, lost: null });
  useSave.setState({ status: 'Saved' });

  const send = (message: object) => {
    if (joined && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  /** Turns canvas changes since last time into ops and sends them. */
  function collect() {
    clearTimeout(sendTimer);
    sendTimer = undefined;
    const ops = diffOps(synced, latest);
    synced = latest;
    if (!ops.length) {
      // A drag can end where it was: nothing to send, so nothing to wait for.
      if (joined && !awaitingSave) useSave.setState({ status: 'Saved' });
      return;
    }
    awaitingSave = true;
    const batch = { seq: ++seq, ops };
    queue.push(batch);
    send({ t: 'ops', ...batch });
  }

  const unsent = () => !!queue.length || !!diffOps(synced, latest).length;

  /** A copy on this device, in case the tab closes before the server has the change. */
  function keep() {
    clearTimeout(keepTimer);
    keepTimer = undefined;
    if (unsent()) void kept.set(designId, { graph: latest, baseRevision: base });
  }

  /** Brings the server's changes onto the canvas, keeping ours that it has not seen. */
  function receive(remote: Op[]) {
    useCanvas.getState().applyRemote(remote, queue.flatMap((b) => b.ops));
    synced = latest = real();
  }

  /** The server sent the whole graph: after joining, or to correct us. */
  function replace(graph: Graph) {
    const target = applyOps(graph, queue.flatMap((b) => b.ops));
    useCanvas.getState().applyRemote(diffOps(real(), target), []);
    synced = latest = real();
  }

  function setRole(role: Role) {
    useLive.setState({ role });
    const canvas = useCanvas.getState();
    if (role === 'viewer') {
      queue = [];
      canvas.endPreview();
      useCanvas.setState({ readOnly: true, panelFor: null });
    } else if (!canvas.held) useCanvas.setState({ readOnly: false });
  }

  function receiveMessage(message: any) {
    switch (message.t) {
      case 'joined': {
        joined = true;
        retries = 0;
        base = message.revision;
        collect();
        setRole(message.role);
        replace(message.graph);
        // Everything done while away goes as one batch.
        const ops = diffOps(message.graph, latest);
        queue = message.role === 'viewer' || !ops.length ? [] : [{ seq: ++seq, ops }];
        queue.forEach((batch) => send({ t: 'ops', ...batch }));
        awaitingSave = !!queue.length;
        send({ t: 'select', ids: useCanvas.getState().selected });
        useSave.setState({ status: queue.length ? 'Saving' : 'Saved' });
        break;
      }
      case 'ops':
        collect();
        receive(message.ops);
        break;
      case 'sync':
        collect();
        replace(message.graph);
        break;
      case 'ack':
        queue = queue.filter((b) => b.seq > message.seq);
        break;
      case 'saved':
      case 'flushed':
        base = message.revision;
        if (!unsent()) {
          awaitingSave = false;
          void kept.clear(designId);
          useSave.setState({ status: 'Saved' });
        }
        waiting.get(message.id)?.();
        break;
      case 'save_failed':
        useSave.setState({ status: 'Offline' });
        keep();
        toast('Your latest changes are not saved yet. We are trying again, so keep this tab open.');
        break;
      case 'role':
        setRole(message.role);
        break;
      case 'peers':
        useLive.setState({ peers: message.peers });
        break;
      case 'cursor':
        useLive.setState((s) => ({ peers: s.peers.map((p) => (p.id === message.id ? { ...p, cursor: message.at } : p)) }));
        break;
      case 'select':
        useLive.setState((s) => ({ peers: s.peers.map((p) => (p.id === message.id ? { ...p, selected: message.ids } : p)) }));
        break;
      case 'run':
        useLive.setState({ run: { by: message.by, title: message.title, config: message.config } });
        break;
      case 'scenarios':
        useLive.setState((s) => ({ scenariosChanged: s.scenariosChanged + 1 }));
        break;
      case 'error':
        // Trying again would only be refused again.
        stopped = message.code !== 'room_full';
        if (stopped) useCanvas.setState({ readOnly: true, panelFor: null });
        useLive.setState({ lost: message.message });
        break;
    }
  }

  function connect() {
    const url = new URL(`${BASE}/live`, location.href);
    url.protocol = url.protocol.replace('http', 'ws');
    const ws = new WebSocket(url);
    socket = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', designId, token: token.get() }));
    ws.onmessage = (event) => {
      if (socket !== ws) return;
      try {
        receiveMessage(JSON.parse(event.data));
      } catch (error) {
        // Out of step with the server: reconnect, which fetches the design again.
        console.error('live message could not be applied', error);
        ws.close();
      }
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      joined = false;
      useLive.setState({ peers: [] });
      if (stopped) return;
      useSave.setState({ status: 'Offline' });
      keep();
      retryTimer = setTimeout(connect, Math.min(10_000, 1000 * 2 ** retries++));
    };
  }

  const unsubscribeCanvas = useCanvas.subscribe((s, previous) => {
    if (stopped) return;
    if (s.selected !== previous.selected) send({ t: 'select', ids: s.selected });
    if (s.version === previous.version) return;
    latest = s.held ?? s.graph;
    useSave.setState({ status: joined ? 'Saving' : 'Offline' });
    sendTimer ??= setTimeout(collect, SEND_EVERY);
    keepTimer ??= setTimeout(keep, 800);
  });
  const unsubscribeSim = useSim.subscribe((s, previous) => {
    if (s.started === previous.started || !s.started?.share) return;
    useLive.setState({ run: null });
    send({ t: 'run', title: s.started.title, config: s.started.config });
  });
  cursorSender = (at) => {
    const now = performance.now();
    if (at && now - cursorAt < SEND_EVERY) return;
    cursorAt = now;
    send({ t: 'cursor', at });
  };
  const leaving = () => {
    collect();
    keep();
  };
  window.addEventListener('pagehide', leaving);
  connect();

  return {
    /** Resolves once the server has written everything done so far. */
    flush: () =>
      new Promise<void>((resolve) => {
        collect();
        if (!joined) return resolve();
        const id = ++seq;
        const done = () => {
          clearTimeout(timer);
          waiting.delete(id);
          resolve();
        };
        const timer = setTimeout(done, 5000);
        waiting.set(id, done);
        send({ t: 'save', id });
      }),
    stop() {
      collect();
      if (!joined) keep();
      stopped = true;
      clearTimeout(keepTimer);
      clearTimeout(retryTimer);
      unsubscribeCanvas();
      unsubscribeSim();
      cursorSender = null;
      window.removeEventListener('pagehide', leaving);
      const ws = socket;
      socket = null;
      ws?.close();
      useLive.setState({ peers: [], role: null, run: null, lost: null });
    },
  };
}

/** Runs what someone else ran, without announcing it back to them. */
export function runShared(run: SharedRun) {
  useLive.setState({ run: null });
  sim.reset();
  useSim.getState().chooseScenario({ id: 'shared-run', title: run.title, story: `Started by ${run.by}.`, question: '', config: run.config });
  sim.start(useCanvas.getState().graph, { config: run.config, quiet: true });
}
