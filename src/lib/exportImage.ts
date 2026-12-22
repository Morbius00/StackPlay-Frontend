/**
 * Draws a design as a picture, with no extra libraries: the diagram is built as an SVG,
 * painted onto a canvas, and saved as PNG, JPG or a one page PDF.
 */
import { NODE, edgeCurve } from '../features/canvas/geometry';
import type { Graph } from '../shared/graph';

export type ImageFormat = 'png' | 'jpg' | 'pdf';

const SCALE = 2;
const PAD = 72;
const HEAD = 76;
const FONT = "-apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The colours the node art asks for, copied from the page so the picture matches it. */
function themeVars() {
  const css = getComputedStyle(document.documentElement);
  const names = ['--tone-compute', '--tone-data', '--tone-messaging', '--tone-entry', '--tone-reliability', '--tone-external', '--ink-800', '--slate-500', '--signal-ok', '--signal-warn', '--signal-bad'];
  return names.map((n) => `${n}:${css.getPropertyValue(n).trim()}`).join(';');
}

async function buildSvg(title: string, graph: Graph) {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { NodeArt } = await import('../assets/nodes/NodeArt');

  const xs = graph.nodes.map((n) => n.position.x);
  const ys = graph.nodes.map((n) => n.position.y);
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD - HEAD;
  const width = Math.max(720, Math.max(...xs) + NODE + PAD - minX);
  const height = Math.max(...ys) + NODE + PAD + 40 - minY;
  const at = new Map(graph.nodes.map((n) => [n.id, n.position]));

  const edges = graph.edges.flatMap((e) => {
    const a = at.get(e.source);
    const b = at.get(e.target);
    if (!a || !b) return [];
    const [p0, p1, p2, p3] = edgeCurve(a, b);
    return [
      `<path d="M${p0.x} ${p0.y} C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}" fill="none" stroke="rgba(190,206,255,0.34)" stroke-width="1.5"/>`,
      `<path d="M${p3.x - 8} ${p3.y - 5} L${p3.x} ${p3.y} L${p3.x - 8} ${p3.y + 5}" fill="none" stroke="rgba(190,206,255,0.6)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    ];
  });

  const zones = [...new Set(graph.nodes.map((n) => n.zone).filter(Boolean))].map((z) => {
    const m = graph.nodes.filter((n) => n.zone === z);
    const x0 = Math.min(...m.map((n) => n.position.x)) - 22;
    const y0 = Math.min(...m.map((n) => n.position.y)) - 34;
    const x1 = Math.max(...m.map((n) => n.position.x)) + NODE + 22;
    const y1 = Math.max(...m.map((n) => n.position.y)) + NODE + 56;
    return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="22" fill="rgba(190,206,255,0.03)" stroke="rgba(190,206,255,0.22)" stroke-dasharray="6 6"/><text x="${x0 + 14}" y="${y0 + 20}" fill="#7a8599" font-size="11" letter-spacing="1.4" font-family="${FONT}">${esc(String(z).toUpperCase())}</text>`;
  });

  const nodes = graph.nodes.map((n) => {
    const { x, y } = n.position;
    const art = renderToStaticMarkup(createElement(NodeArt, { kind: n.kind, size: 68 }));
    const sub = n.kind === 'users' ? 'traffic source' : `${n.config.instances} ${n.config.instances === 1 ? 'instance' : 'instances'}`;
    return `<g>
      <rect x="${x}" y="${y}" width="${NODE}" height="${NODE}" rx="24" fill="url(#glass)" stroke="rgba(190,206,255,0.24)"/>
      <rect x="${x + 0.5}" y="${y + 0.5}" width="${NODE - 1}" height="${NODE - 1}" rx="23.5" fill="none" stroke="url(#shine)"/>
      <g transform="translate(${x + 14} ${y + 14})">${art}</g>
      <text x="${x + NODE / 2}" y="${y + NODE + 24}" text-anchor="middle" fill="#dbe3f5" font-size="13" font-weight="500" letter-spacing="0.9" font-family="${FONT}">${esc(clip(n.label, 22).toUpperCase())}</text>
      <text x="${x + NODE / 2}" y="${y + NODE + 42}" text-anchor="middle" fill="#7a8599" font-size="11.5" font-family="ui-monospace, Menlo, monospace">${sub}</text>
    </g>`;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" style="${themeVars()}">
    <defs>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#202838"/><stop offset="1" stop-color="#121722"/></linearGradient>
      <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0.28)"/><stop offset="0.35" stop-color="rgba(255,255,255,0)"/></linearGradient>
      <radialGradient id="glow" cx="50%" cy="0%" r="75%"><stop offset="0" stop-color="rgba(79,125,255,0.30)"/><stop offset="1" stop-color="rgba(79,125,255,0)"/></radialGradient>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1" fill="rgba(255,255,255,0.07)"/></pattern>
    </defs>
    <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#0b0e13"/>
    <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#dots)"/>
    <rect x="${minX}" y="${minY}" width="${width}" height="${Math.min(height, 420)}" fill="url(#glow)"/>
    <text x="${minX + 40}" y="${minY + 60}" fill="#f6f3ec" font-size="26" font-weight="500" letter-spacing="-0.4" font-family="${FONT}">${esc(clip(title, 60))}</text>
    ${zones.join('')}${edges.join('')}${nodes.join('')}
    <text x="${minX + width - 40}" y="${minY + height - 24}" text-anchor="end" fill="#5b6678" font-size="12" letter-spacing="0.6" font-family="${FONT}">Made with Stackplay</text>
  </svg>`;
  return { svg, width, height };
}

async function paint(title: string, graph: Graph, scale: number) {
  const { svg, width, height } = await buildSvg(title, graph);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#0b0e13';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made.'))), type, quality));

/** A one page PDF whose page is exactly the picture. */
async function pdfOf(canvas: HTMLCanvasElement) {
  const jpeg = new Uint8Array(await (await blobOf(canvas, 'image/jpeg', 0.94)).arrayBuffer());
  const pw = +(canvas.width * 0.375).toFixed(2);
  const ph = +(canvas.height * 0.375).toFixed(2);
  const text = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const put = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? text.encode(data) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (n: number, body: string | (string | Uint8Array)[]) => {
    offsets[n] = size;
    put(`${n} 0 obj\n`);
    for (const part of Array.isArray(body) ? body : [body]) put(part);
    put('\nendobj\n');
  };
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  put('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  object(4, [`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream']);
  object(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = size;
  put(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(offsets[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

const fileName = (title: string, ext: string) => `${title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'design'}.${ext}`;

/** A small picture for the export dialog. */
export async function previewImage(title: string, graph: Graph) {
  return (await paint(title, graph, 0.6)).toDataURL('image/jpeg', 0.8);
}

export async function exportImage(title: string, graph: Graph, format: ImageFormat) {
  const canvas = await paint(title, graph, SCALE);
  const blob = format === 'png' ? await blobOf(canvas, 'image/png') : format === 'jpg' ? await blobOf(canvas, 'image/jpeg', 0.94) : await pdfOf(canvas);
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: fileName(title, format) }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
