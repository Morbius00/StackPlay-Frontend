import './strict';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/unbounded/latin-700.css';
import '@xyflow/react/dist/base.css';
import '../styles/global.css';
import '../features/crisis/crisis.css';

import { Component, lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router';
import { messageOf, token, wakeServer } from '../lib/api';
import { restoreSession, useAuth } from '../lib/auth';
import { toast } from '../lib/toast';
import { Loader } from './Loader';
import { useReducedMotion, useUi } from '../lib/ui';
import { countVisit } from '../lib/visit';
import SiteAnalytics from './Analytics';
import Landing from '../pages/Landing';
import { RequireAuth } from './RequireAuth';
import { Dialog, ServerBanner, Toasts, TopBar } from './ui';

const Studio = lazy(() => import('../pages/Studio'));
const Explore = lazy(() => import('../pages/Explore'));
const Workspace = lazy(() => import('../pages/Workspace'));
const Auth = lazy(() => import('../pages/Auth'));
const Crisis = lazy(() => import('../pages/Crisis'));
const CrisisPlay = lazy(() => import('../pages/CrisisPlay'));
const Docs = lazy(() => import('../pages/Docs'));
/** Left out of the live site altogether. */
const Stats = import.meta.env.DEV ? lazy(() => import('../pages/Stats')) : null;
const Welcome = lazy(() => import('../pages/Welcome'));
const Profile = lazy(() => import('../pages/Profile'));
const ForgotPassword = lazy(() => import('../pages/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('../pages/PasswordReset').then((m) => ({ default: m.ResetPassword })));

class Boundary extends Component<{ children: React.ReactNode; at: string }, { failed: Error | null }> {
  state = { failed: null as Error | null };
  static getDerivedStateFromError(failed: Error) {
    return { failed };
  }
  componentDidCatch(error: Error) {
    console.error('screen failed', error);
    toast('Something broke on this screen. Reload to carry on.', 'error');
  }
  componentDidUpdate(before: { at: string }) {
    // Going somewhere else is a fresh start.
    if (this.state.failed && before.at !== this.props.at) this.setState({ failed: null });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    // A page's code did not download: the connection dropped, or a new version was released.
    const download = /dynamically imported module|importing a module script|module script failed/i.test(this.state.failed.message);
    return (
      <div className="grid h-full place-items-center px-4 text-center">
        <div>
          <h1 className="h3">{download ? 'This page did not load' : 'Something broke on this screen'}</h1>
          <p className="mt-2">{download ? 'Check your connection, then reload. There may also be a newer version of Stackplay.' : 'Your saved work is safe. Reload to carry on.'}</p>
          <button className="btn btn-primary mt-4" onClick={() => location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}

/** Resets the boundary when the address changes. */
function Guard({ children }: { children: React.ReactNode }) {
  return <Boundary at={useLocation().pathname}>{children}</Boundary>;
}

/** Anything no screen handled still reaches the person, not only the console. */
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason?.name !== 'AbortError') toast(messageOf(event.reason), 'error');
});

/** The playground is entered through a project. Only "new" opens a blank one directly. */
function Playground() {
  const [params] = useSearchParams();
  return params.has('new') ? <Studio mode="playground" /> : <Navigate to="/workspace" replace />;
}

/**
 * The front door and the sign-in pages are for visitors. Whoever arrives already
 * signed in goes straight to their workspace. Signing in while on the page does
 * not count, so the sign-in screen can finish what it is doing.
 */
function Visitors({ children }: { children: React.ReactNode }) {
  const [arrivedWithSession] = useState(() => !!token.get());
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  if (!arrivedWithSession) return children;
  if (!ready) return <Loader fill label="Signing you in…" />;
  return user ? <Navigate to="/workspace" replace /> : children;
}

function NotFound() {
  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <div className="m-auto px-4 text-center">
        <h1 className="h2">There is nothing at this address</h1>
        <Link to="/explore" className="btn btn-primary mt-5">Explore presets</Link>
      </div>
    </div>
  );
}

/** The tutorial is open to everyone; every other incident needs an account. */
function CrisisGate() {
  const { id } = useParams();
  return id === 'training' ? <CrisisPlay /> : <RequireAuth><CrisisPlay /></RequireAuth>;
}

function App() {
  const reduced = useReducedMotion();
  const safe = useUi((s) => s.safeColours);
  const expired = useAuth((s) => s.expired);
  useEffect(() => {
    void restoreSession();
  }, []);
  const { ready, user } = useAuth();
  useEffect(() => {
    // With a saved sign-in, wait for it to be checked so the visit is counted as theirs.
    if (ready || !token.get()) countVisit(!!user);
  }, [ready, user?.id]);
  useEffect(() => {
    document.documentElement.dataset.reduced = String(reduced);
    document.documentElement.dataset.safeColours = String(safe);
  }, [reduced, safe]);

  return (
    <BrowserRouter>
      <Guard>
        <Suspense fallback={<Loader fill />}>
          <Routes>
            <Route path="/" element={<Visitors key="home"><Landing /></Visitors>} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/explore/:slug" element={<Studio mode="preset" />} />
            <Route path="/playground" element={<RequireAuth><Playground /></RequireAuth>} />
            <Route path="/a/:id" element={<RequireAuth><Studio mode="own" /></RequireAuth>} />
            <Route path="/s/:slug" element={<RequireAuth><Studio mode="shared" /></RequireAuth>} />
            <Route path="/workspace" element={<RequireAuth><Workspace /></RequireAuth>} />
            <Route path="/workspace/:id" element={<RequireAuth><Workspace /></RequireAuth>} />
            <Route path="/login" element={<Visitors key="auth"><Auth mode="login" /></Visitors>} />
            <Route path="/signup" element={<Visitors key="auth"><Auth mode="signup" /></Visitors>} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/welcome" element={<RequireAuth><Welcome /></RequireAuth>} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="/docs" element={<Docs />} />
            {Stats && <Route path="/stats" element={<Stats />} />}
            <Route path="/crisis" element={<Crisis />} />
            <Route path="/crisis/:id" element={<CrisisGate />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Guard>
      {expired && (
        <Dialog title="Your session ended" onClose={() => useAuth.setState({ expired: false })}>
          <p>Sign in again to keep saving to your account. What is on the canvas is still on this device.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => useAuth.setState({ expired: false })}>Not now</button>
            <Link className="btn btn-primary" to="/login" state={{ from: location.pathname }} onClick={() => useAuth.setState({ expired: false })}>Sign in</Link>
          </div>
        </Dialog>
      )}
      <ServerBanner />
      <Toasts />
      {import.meta.env.PROD && <SiteAnalytics />}
    </BrowserRouter>
  );
}

wakeServer();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
