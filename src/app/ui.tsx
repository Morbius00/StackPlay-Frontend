/** Small shared pieces: dialog, toasts, wordmark, top bar. */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useServer } from '../lib/api';
import { signOut, useAuth } from '../lib/auth';
import { dismiss, useToasts } from '../lib/toast';
import { Avatar } from './avatar';
import { NavPill } from './NavPill';

export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref} aria-label={title} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`surface m-auto max-h-[calc(100vh-32px)] ${wide ? 'w-[min(640px,calc(100vw-32px))]' : 'w-[min(420px,calc(100vw-32px))]'} !rounded-2xl p-0 text-slate-300 backdrop:bg-black/60 backdrop:backdrop-blur-[6px]`}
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
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover || !items.length) return;
    // Shown again each time, which puts it above any dialog opened since.
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [items]);
  return (
    <div ref={box} popover="manual" className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="popover toast small" data-kind={t.kind}>
          <span>{t.text}</span>
          <button className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>×</button>
        </div>
      ))}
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

/** The mark is a play triangle in two layers, the lower one slid forward: a stack, playing. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="wm-mark">
      <path className="wm-top" d="M3.2 2.6 17.8 11H3.2z" />
      <path className="wm-bottom" d="M6.2 13h14.6L6.2 21.4z" />
    </svg>
  );
}

export function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="wordmark flex items-center gap-2.5 text-bone-50" aria-label="Stackplay, home">
      <LogoMark />
      {!compact && <span className="wm-name" aria-hidden="true">Stackplay</span>}
    </Link>
  );
}

const PAGES = [['/explore', 'Explore'], ['/workspace', 'Playground'], ['/crisis', 'Crisis'], ['/docs', 'Docs']] as const;

/** On a phone the pages sit behind one button. */
function PhoneMenu({ floating }: { floating?: boolean }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current!.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', away);
    };
  }, [open]);
  return (
    <span ref={box} className="sm:hidden">
      <button className="grid h-9 w-9 place-items-center rounded-full border border-line bg-ink-800 text-bone-100" aria-label="Menu" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
        </svg>
      </button>
      {open && (
        <span id="phone-menu" className={`popover pointer-events-auto absolute inset-x-3 z-40 flex flex-col !bg-ink-850 p-2 !backdrop-blur-none ${floating ? 'top-[80px]' : 'top-[calc(100%+8px)]'}`}>
          {PAGES.map(([to, name]) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `rounded-lg px-4 py-3 text-[15px] ${isActive ? 'bg-ink-700 text-bone-50' : 'text-slate-300'}`}>{name}</NavLink>
          ))}
        </span>
      )}
    </span>
  );
}

/** `floating` is a rounded bar that hovers over the page and stays in view; it takes no room, so the page's first section can sit behind it. */
export function TopBar({ children, docked, floating, beforeNav }: { children?: React.ReactNode; docked?: boolean; floating?: boolean; beforeNav?: React.ReactNode }) {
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
  const link = ({ isActive }: { isActive: boolean }) => `nav-link ${isActive ? 'nav-link-on' : ''}`;
  return (
    <header className={docked ? '' : floating ? 'pointer-events-none sticky top-0 z-30 h-0 px-3' : 'sticky top-0 z-30 border-b border-line bg-ink-950'}>
    <div className={`flex min-h-14 flex-none items-center gap-6 px-5 max-sm:gap-3 ${docked ? 'border-b border-line-soft bg-ink-850 max-md:flex-wrap max-md:py-2' : floating ? `pointer-events-auto mx-auto w-full translate-y-4 max-w-[1040px] rounded-full border bg-ink-900/60 pl-6 pr-3 max-sm:!gap-2 max-sm:!pl-3 max-sm:!pr-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-colors ${scrolled ? 'border-line bg-ink-900/80' : 'border-white/10'}` : 'w-full'}`}>
      {/* In the studio every pixel is for the design, so the mark stands alone. */}
      <Wordmark compact={docked} />
      {children ?? <span className="flex-1" />}
      <nav className={`flex items-center gap-5 max-sm:gap-3 ${docked ? (beforeNav ? 'max-md:[&>:not(:first-child)]:hidden' : 'max-md:hidden') : ''}`} aria-label="Main">
        {beforeNav}
        <span className={docked ? 'contents' : 'max-sm:hidden'}>
          <NavPill>
            {PAGES.filter(([to]) => !docked || to !== '/docs').map(([to, name]) => <NavLink key={to} to={to} className={link}>{name}</NavLink>)}
          </NavPill>
        </span>
        {user ? (
          <span className="relative">
            <button className="grid h-8 w-8 place-items-center rounded-full border border-line bg-ink-800 text-[13px] text-bone-100" aria-label="Account" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <Avatar user={user} />
            </button>
            {menu && (
              <span className="popover absolute right-0 top-10 z-40 flex w-60 flex-col p-1" onClick={() => setMenu(false)}>
                <span className="flex min-w-0 flex-col px-3 py-2">
                  <span className="truncate text-[14px] text-bone-100">{user.displayName}</span>
                  <span className="small truncate text-slate-400">{user.email}</span>
                </span>
                <Link className="btn btn-ghost !justify-start" to="/profile">Your profile</Link>
                <button className="btn btn-ghost !justify-start" onClick={() => signOut().then(() => navigate('/'))}>Sign out</button>
              </span>
            )}
          </span>
        ) : (
          <NavLink to="/login" className="btn btn-primary !h-8 flex-none !gap-1.5 !rounded-full !px-3.5">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="8" cy="5" r="2.8" />
              <path d="M2.8 13.8c.6-2.8 2.7-4.2 5.2-4.2s4.6 1.4 5.2 4.2" />
            </svg>
            Sign in
          </NavLink>
        )}
        {!docked && <PhoneMenu floating={floating} />}
      </nav>
    </div>
    </header>
  );
}
