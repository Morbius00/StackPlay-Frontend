/** Everything except exploring the built-in architectures needs an account. */
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../lib/auth';
import { Loader } from './Loader';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const location = useLocation();
  // Wait for the stored session before deciding, so a reload does not bounce you.
  if (!ready) return <Loader fill label="Signing you in…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  // Asked once, then on to wherever they were going.
  if (user.onboarded === false && location.pathname !== '/welcome') return <Navigate to="/welcome" replace state={{ from: location.pathname + location.search }} />;
  return children;
}
