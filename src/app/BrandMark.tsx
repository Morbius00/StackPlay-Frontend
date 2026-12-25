/**
 * The logo of the company a preset is shaped like. Most come from the Simple Icons library (the real
 * brand marks, bundled, so nothing is fetched). Amazon and Ola are not in that library, so their logo
 * is loaded from a free favicon service. If it cannot load, a plain letter stands in.
 * Logos belong to their owners. The presets are simplified teaching models, not the companies' systems.
 */
import { useState } from 'react';
import { siAirbnb, siBookmyshow, siDiscord, siDropbox, siGooglepay, siNetflix, siSpotify, siZoom, siInstagram, siRazorpay, siSwiggy, siUber, siWhatsapp, siX, siYoutube, siZomato } from 'simple-icons';

type Icon = { path: string; hex: string };

const ICONS: Record<string, Icon> = {
  swiggy: siSwiggy, zomato: siZomato, uber: siUber, chat: siWhatsapp, instagram: siInstagram, airbnb: siAirbnb, bookmyshow: siBookmyshow, x: siX, payments: siRazorpay, streaming: siYoutube,
  netflix: siNetflix, spotify: siSpotify, dropbox: siDropbox, discord: siDiscord, googlepay: siGooglepay, zoom: siZoom,
};
/** Brands the library does not have: their logo comes from their website's own icon. */
const SITES: Record<string, string> = { amazon: 'amazon.in', ola: 'olacabs.com' };
/** A black logo disappears on a dark tile, so it is drawn in white. */
const tint = (hex: string) => (parseInt(hex, 16) < 0x202020 ? '#ffffff' : `#${hex}`);

export function BrandMark({ slug, size = 40, className = '' }: { slug: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const radius = size * 0.3;
  const base = { width: size, height: size, borderRadius: radius };
  const icon = ICONS[slug];
  const site = SITES[slug];

  if (icon) {
    return (
      <span aria-hidden="true" className={`brand-mark brand-tile ${className}`} style={base}>
        <svg viewBox="0 0 24 24" width={size * 0.54} height={size * 0.54} fill={tint(icon.hex)}><path d={icon.path} /></svg>
      </span>
    );
  }
  if (site && !broken) {
    return (
      <span aria-hidden="true" className={`brand-mark brand-tile ${className}`} style={{ ...base, overflow: 'hidden', background: '#fff' }}>
        <img src={`https://www.google.com/s2/favicons?domain=${site}&sz=128`} alt="" width={size * 0.66} height={size * 0.66} onError={() => setBroken(true)} referrerPolicy="no-referrer" />
      </span>
    );
  }
  // A plain letter stands in.
  return (
    <span aria-hidden="true" className={`brand-mark ${className}`} style={{ ...base, fontSize: size * 0.52, color: '#fff', background: 'linear-gradient(150deg, #6f8cff, #3552d8)', boxShadow: '0 8px 24px -10px #3552d8, inset 0 1px 0 rgba(255,255,255,0.35)' }}>
      {slug.slice(0, 1).toUpperCase()}
    </span>
  );
}
