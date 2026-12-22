/** Small shared pieces: dialog, toasts, wordmark, top bar. */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { useServer } from '../lib/api';
import { signOut, useAuth } from '../lib/auth';
import { useToasts } from '../lib/toast';

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref} aria-label={title} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="surface m-auto w-[min(420px,calc(100vw-32px))] !rounded-2xl p-0 text-slate-300 backdrop:bg-black/60 backdrop:backdrop-blur-[6px]"
    >
      <div className="p-6">
        <h2 className="h3 mb-3">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** Asks for one line of text. */
export function AskName({ title, initial = '', action, onDone, onClose }: { title: string; initial?: string; action: string; onDone: (name: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(initial);
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onDone(value.trim());
        }}
      >
        <input autoFocus className="input" aria-label={title} maxLength={80} value={value} onChange={(e) => setValue(e.target.value)} onFocus={(e) => e.target.select()} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!value.trim()}>{action}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function Toasts() {
  const items = useToasts((s) => s.items);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2" role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className="popover small max-w-80 px-4 py-2 text-bone-100">{t.text}</div>)}
    </div>
  );
}

export function ServerBanner() {
  const state = useServer((s) => s.state);
  if (state === 'ok') return null;
  return (
    <div className="popover small fixed bottom-4 left-1/2 z-40 -translate-x-1/2 px-4 py-2" role="status">
      {state === 'waking' ? 'Waking up the server. The first request can take a minute.' : 'The server is unreachable. Your work is being kept on this device.'}
    </div>
  );
}

/** The one illustration for empty places. */
export function EmptyRack() {
  return (
    <svg width="72" height="72" viewBox="0 0 64 64" fill="none" stroke="var(--slate-500)" strokeWidth="1.2" strokeLinejoin="round" className="mx-auto mb-4" aria-hidden="true">
      <path d="M14 14h30v44H14zM14 14l6-6h30l-6 6M50 8v44l-6 6" />
      <path d="M18 22h22M18 34h22M18 46h22" strokeDasharray="2 4" />
    </svg>
  );
}

/** The mark is three play triangles, one behind another: a stack that plays. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className="wm-mark">
      <defs>
        <linearGradient id="wm-fill" x1="4" y1="2" x2="24" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8da6ff" /><stop offset="1" stopColor="#3550d6" />
        </linearGradient>
        <linearGradient id="wm-shine" x1="14" y1="0" x2="14" y2="14" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.38" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="8.5" fill="url(#wm-fill)" />
      <rect x="0.5" y="0.5" width="27" height="27" rx="8" stroke="url(#wm-shine)" />
      <g stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" fill="#fff">
        <path className="wm-t1" d="M6 8.6 14 14 6 19.4z" fillOpacity="0.22" strokeOpacity="0.3" />
        <path className="wm-t2" d="M9.2 8.6 17.2 14 9.2 19.4z" fillOpacity="0.45" strokeOpacity="0.55" />
        <path d="M12.4 8.6 20.4 14 12.4 19.4z" />
      </g>
    </svg>
  );
}

export function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="wordmark flex items-center gap-2.5 text-bone-50" aria-label="Stackplay, home">
      <LogoMark />
      {!compact && (
        <span className="text-[17px] leading-none tracking-[-0.02em]" aria-hidden="true">
          <span className="font-medium">Stack</span><span className="font-[family-name:var(--font-accent)] text-[20px] font-normal italic text-[#c5d2ff]">play</span>
        </span>
      )}
    </Link>
  );
}

/** `floating` is a rounded bar that hovers over the page and stays in view; it takes no room, so the page's first section can sit behind it. */
export function TopBar({ children, docked, floating }: { children?: React.ReactNode; docked?: boolean; floating?: boolean }) {
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (docked) return;
    const read = () => setScrolled(window.scrollY > 4);
    read();
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, [docked]);
  const link = ({ isActive }: { isActive: boolean }) => `small hover:text-bone-100 ${isActive ? 'text-bone-100' : 'text-slate-400'}`;
  return (
    <header className={docked ? '' : floating ? 'pointer-events-none sticky top-0 z-30 h-0 px-3' : `sticky top-0 z-30 border-b bg-ink-950 ${scrolled ? 'border-line-soft' : 'border-transparent'}`}>
    <div className={`flex min-h-14 flex-none items-center gap-6 px-5 max-sm:gap-3 ${docked ? 'border-b border-line-soft bg-ink-850 max-md:flex-wrap max-md:py-2' : floating ? `pointer-events-auto mx-auto w-full translate-y-4 max-w-[1040px] rounded-full border bg-ink-900/60 pl-6 pr-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-colors ${scrolled ? 'border-line bg-ink-900/80' : 'border-white/10'}` : 'mx-auto w-full max-w-[1280px]'}`}>
      <Wordmark />
      {children ?? <span className="flex-1" />}
      <nav className={`flex items-center gap-5 max-sm:gap-3 ${docked ? 'max-md:hidden' : ''}`} aria-label="Main">
        <NavLink to="/explore" className={link}>Explore</NavLink>
        <NavLink to="/playground" className={link}>Playground</NavLink>
        {(docked || user) && <NavLink to="/workspace" className={(s) => `${link(s)} max-sm:hidden`}>Workspace</NavLink>}
        {!docked && <NavLink to="/docs" className={(s) => `${link(s)} max-sm:hidden`}>Docs</NavLink>}
        {user ? (
          <span className="relative">
            <button className="grid h-8 w-8 place-items-center rounded-full border border-line bg-ink-800 text-[13px] text-bone-100" aria-label="Account" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {user.displayName.slice(0, 1).toUpperCase()}
            </button>
            {menu && (
              <span className="popover absolute right-0 top-10 z-40 flex w-56 flex-col p-1" onClick={() => setMenu(false)}>
                <span className="small truncate px-3 py-2 text-slate-400">{user.email}</span>
                <button className="btn btn-ghost !justify-start" onClick={() => signOut().then(() => navigate('/'))}>Sign out</button>
              </span>
            )}
          </span>
        ) : (
          <NavLink to="/login" className="btn btn-secondary !h-8">Sign in</NavLink>
        )}
      </nav>
    </div>
    </header>
  );
}
