import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource/instrument-serif/400-italic.css';
import '@xyflow/react/dist/base.css';
import '../styles/global.css';

import { Component, lazy, StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { restoreSession, useAuth } from '../lib/auth';
import { useReducedMotion, useUi } from '../lib/ui';
import Landing from '../pages/Landing';
import { Dialog, ServerBanner, Toasts, TopBar } from './ui';

const Studio = lazy(() => import('../pages/Studio'));
const Explore = lazy(() => import('../pages/Explore'));
const Workspace = lazy(() => import('../pages/Workspace'));
const Auth = lazy(() => import('../pages/Auth'));
const Docs = lazy(() => import('../pages/Docs'));

class Boundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid h-full place-items-center px-4 text-center">
        <div>
          <h1 className="h3">Something broke on this screen</h1>
          <p className="mt-2">Your saved work is safe. Reload to carry on.</p>
          <button className="btn btn-primary mt-4" onClick={() => location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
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

function App() {
  const reduced = useReducedMotion();
  const safe = useUi((s) => s.safeColours);
  const expired = useAuth((s) => s.expired);
  useEffect(() => {
    void restoreSession();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.reduced = String(reduced);
    document.documentElement.dataset.safeColours = String(safe);
  }, [reduced, safe]);

  return (
    <BrowserRouter>
      <Boundary>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/explore/:slug" element={<Studio mode="preset" />} />
            <Route path="/playground" element={<Studio mode="playground" />} />
            <Route path="/a/:id" element={<Studio mode="own" />} />
            <Route path="/s/:slug" element={<Studio mode="shared" />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/signup" element={<Auth mode="signup" />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Boundary>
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
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
