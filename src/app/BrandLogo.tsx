/**
 * The full logo of the company a preset is shaped like, lettering and all. The files are in public/brands,
 * with dark lettering turned white for the dark page. A preset with no file here keeps its small mark and title.
 * Logos belong to their owners. The presets are simplified teaching models, not the companies' systems.
 */
import { BrandMark } from './BrandMark';

const SCALE = 1.35;

/** Heights differ so that the lettering looks the same size from one logo to the next.
 *  `name` is set where the file is only a symbol, so the name is written beside it. */
const LOGOS: Record<string, { file: string; height: number; name?: string }> = {
  swiggy: { file: 'swiggy.svg', height: 28 },
  zomato: { file: 'zomato.svg', height: 22 },
  uber: { file: 'uber.svg', height: 24 },
  ola: { file: 'ola.svg', height: 24 },
  payments: { file: 'razorpay.svg', height: 25 },
  streaming: { file: 'youtube.svg', height: 23 },
  chat: { file: 'whatsapp.svg', height: 27 },
  amazon: { file: 'amazon.svg', height: 28 },
  x: { file: 'x.svg', height: 23 },
  instagram: { file: 'instagram.svg', height: 31 },
  airbnb: { file: 'airbnb.svg', height: 30 },
  bookmyshow: { file: 'bookmyshow.png', height: 27 },
  netflix: { file: 'netflix.svg', height: 23 },
  spotify: { file: 'spotify.svg', height: 28 },
  dropbox: { file: 'dropbox.svg', height: 27 },
  discord: { file: 'discord.svg', height: 23 },
  googlepay: { file: 'googlepay.svg', height: 30 },
  zoom: { file: 'zoom.svg', height: 20 },
  chatgpt: { file: 'chatgpt.svg', height: 26, name: 'ChatGPT' },
  claude: { file: 'claude.svg', height: 26 },
  figma: { file: 'figma.svg', height: 28, name: 'Figma' },
  flipkart: { file: 'flipkart.svg', height: 30 },
  googlemaps: { file: 'googlemaps.svg', height: 28 },
  github: { file: 'github.svg', height: 24 },
  tiktok: { file: 'tiktok.svg', height: 28 },
};

/** Each brand's colour, which lights its card. */
export const BRAND_COLOURS: Record<string, string> = {
  swiggy: '#fc5200', zomato: '#e23744', uber: '#c9d2e8', ola: '#c4e538', payments: '#3395ff', streaming: '#ff0033',
  chat: '#25d366', amazon: '#ff9900', x: '#c9d2e8', instagram: '#e1306c', airbnb: '#ff5a5f', bookmyshow: '#f84464',
  netflix: '#e50914', spotify: '#1ed760', dropbox: '#0061ff', discord: '#5865f2', googlepay: '#4285f4', zoom: '#2d8cff',
  chatgpt: '#10a37f', claude: '#d97757', figma: '#a259ff', flipkart: '#2874f0', googlemaps: '#34a853', github: '#c9d2e8', tiktok: '#ff004f',
};

/** `scale` sizes the logo for where it sits: the moving strip is the large one, cards are smaller. */
export function BrandLogo({ slug, title, scale = SCALE }: { slug: string; title: string; scale?: number }) {
  const logo = LOGOS[slug];
  if (!logo) return <><BrandMark slug={slug} size={28} />{title}</>;
  const height = Math.round(logo.height * scale);
  const image = <img src={`/brands/${logo.file}`} alt="" style={{ height }} draggable={false} />;
  return (
    <>
      {logo.name ? <span className="brand-lockup" aria-hidden="true">{image}<b style={{ fontSize: Math.round(height * 0.72) }}>{logo.name}</b></span> : image}
      {/* What the design does, beside the name the logo already says. */}
      <span className="brand-what" aria-hidden="true">{title.replace(/^.* style /, '')}</span>
      <span className="sr-only">{title}</span>
    </>
  );
}
