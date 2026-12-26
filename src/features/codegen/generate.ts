/**
 * Turns a design into a starter project: docker-compose, proxy configs and small
 * Node services that call each other the way the links point. Rules only, no AI,
 * so the same design always gives the same files.
 */
import type { Graph, GraphNode, NodeKind } from '../../shared/graph';

export interface CodeFile {
  path: string;
  text: string;
}

const PROXIES: NodeKind[] = ['cdn', 'gateway', 'loadBalancer', 'rateLimiter'];
const EXTERNAL: NodeKind[] = ['paymentGateway', 'mapsService'];
/** These run as our own Node code, so other services can call them over HTTP. */
const CODE: NodeKind[] = ['webServer', 'appService', 'worker', 'serverless', 'notifier', 'circuitBreaker'];

interface Store {
  image: string;
  url: (host: string) => string;
  extra?: string[];
}

const STORES: Partial<Record<NodeKind, Store>> = {
  sqlDb: { image: 'postgres:17-alpine', url: (h) => `postgres://postgres:local-only@${h}:5432/postgres`, extra: ['environment:', '  POSTGRES_PASSWORD: local-only'] },
  nosqlDb: { image: 'mongo:8', url: (h) => `mongodb://${h}:27017/app` },
  cache: { image: 'redis:7-alpine', url: (h) => `redis://${h}:6379` },
  search: {
    image: 'opensearchproject/opensearch:2', url: (h) => `http://${h}:9200`,
    extra: ['environment:', '  discovery.type: single-node', '  DISABLE_SECURITY_PLUGIN: "true"', '  DISABLE_INSTALL_DEMO_CONFIG: "true"'],
  },
  objectStore: {
    image: 'minio/minio', url: (h) => `http://${h}:9000`,
    extra: ['command: server /data', 'environment:', '  MINIO_ROOT_USER: local', '  MINIO_ROOT_PASSWORD: local-only-password'],
  },
  queue: { image: 'rabbitmq:3-alpine', url: (h) => `amqp://${h}:5672` },
  stream: { image: 'apache/kafka:3.9.0', url: (h) => `${h}:9092` },
};

/** A comment pointing at the library that would do the real work. */
const CLIENT: Partial<Record<NodeKind, string>> = {
  sqlDb: 'the "pg" package: read and write rows here',
  nosqlDb: 'the "mongodb" package: read and write documents here',
  cache: 'the "redis" package: look here first, and save what you fetch',
  search: 'fetch(): index and search documents here',
  objectStore: 'the "@aws-sdk/client-s3" package: store files here',
  queue: 'the "amqplib" package: publish or consume jobs here',
  stream: 'the "kafkajs" package: publish or consume events here',
};

export function slugs(nodes: GraphNode[]): Map<string, string> {
  const taken = new Set<string>();
  return new Map(
    nodes.map((n) => {
      const base = n.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || n.kind.toLowerCase();
      let name = base;
      for (let i = 2; taken.has(name); i++) name = `${base}-${i}`;
      taken.add(name);
      return [n.id, name];
    }),
  );
}

const envName = (slug: string) => `${slug.replace(/-/g, '_').toUpperCase()}_URL`;
/** Labels are typed by people: keep them on one line wherever they are written into a file. */
const oneLine = (s: string) => s.replace(/[\r\n\u2028\u2029]+/g, ' ');

interface Link {
  node: GraphNode;
  slug: string;
  weight: number;
}

const HTTP = (kind: NodeKind) => PROXIES.includes(kind) || CODE.includes(kind) || EXTERNAL.includes(kind);
const portOf = (kind: NodeKind) => (PROXIES.includes(kind) ? 80 : 3000);

function nginx(node: GraphNode, calls: Link[]): string {
  const targets = calls.filter((c) => HTTP(c.node.kind));
  const limit = node.config.kindConfig?.limitPerSecond ?? (node.kind === 'rateLimiter' ? 6000 : undefined);
  const lines = [`# ${oneLine(node.label)}: built from your design.`];
  if (limit) lines.push(`limit_req_zone $server_name zone=all:1m rate=${Math.max(1, Math.round(limit))}r/s;`);
  if (node.kind === 'cdn') lines.push('proxy_cache_path /tmp/cache keys_zone=edge:10m max_size=100m;');
  if (targets.length) {
    lines.push('', 'upstream next {');
    for (const t of targets) lines.push(`  server ${t.slug}:${portOf(t.node.kind)} weight=${Math.max(1, Math.round(t.weight))};`);
    lines.push('}');
  }
  lines.push('', 'server {', '  listen 80;', '  location / {');
  if (limit) lines.push(`    limit_req zone=all burst=${Math.max(1, Math.round(limit / 10))} nodelay;`, '    limit_req_status 429;');
  if (node.kind === 'cdn') lines.push('    proxy_cache edge;', '    proxy_cache_valid 200 30s;', '    add_header X-Cache $upstream_cache_status;');
  lines.push(targets.length ? '    proxy_pass http://next;' : `    return 200 "${node.kind === 'cdn' ? 'static files' : 'ok'}\\n";`, '  }', '}', '');
  return lines.join('\n');
}

const header = (node: GraphNode) => `// ${oneLine(node.label)}: built from your design.\nimport { createServer } from 'node:http';\n`;

function mock(node: GraphNode): string {
  const flaky = node.config.kindConfig?.flakiness ?? 0;
  return `${header(node)}
// Stands in for a service someone else runs.
const DELAY_MS = ${Math.round(node.config.baseLatencyMs)};
const FAILURE_RATE = ${flaky};

createServer((req, res) => {
  setTimeout(() => {
    const failed = Math.random() < FAILURE_RATE;
    res.writeHead(failed ? 503 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ service: ${JSON.stringify(node.label)}, ok: !failed }));
  }, DELAY_MS);
}).listen(Number(process.env.PORT ?? 3000));
`;
}

function service(node: GraphNode, calls: Link[]): string {
  const http = calls.filter((c) => HTTP(c.node.kind));
  const stores = calls.filter((c) => !HTTP(c.node.kind));
  const breaker = node.kind === 'circuitBreaker';
  const timeout = node.config.timeoutMs || 5000;
  const out = [header(node)];
  out.push('// Services this one calls, taken from the links on your canvas.');
  out.push('const NEXT = [');
  for (const c of http) out.push(`  { name: ${JSON.stringify(c.slug)}, url: process.env.${envName(c.slug)} ?? 'http://localhost:${portOf(c.node.kind)}' },`);
  out.push('];', '');
  if (stores.length) {
    for (const c of stores) out.push(`// TODO ${oneLine(c.node.label)}: use ${CLIENT[c.node.kind] ?? 'a client library'}.`, `const ${envName(c.slug)} = process.env.${envName(c.slug)};`);
    out.push('');
  }
  if (breaker) {
    const trip = node.config.kindConfig?.tripAt ?? 0.5;
    const open = node.config.kindConfig?.openSeconds ?? 10;
    out.push(`// Circuit breaker: stop calling when too many calls fail, then try again later.
const TRIP_AT = ${trip};
const OPEN_MS = ${Math.round(open * 1000)};
let results = [];
let openUntil = 0;
function record(ok) {
  results = [...results, ok].slice(-20);
  if (results.length >= 10 && results.filter((r) => !r).length / results.length >= TRIP_AT) {
    openUntil = Date.now() + OPEN_MS;
    results = [];
  }
}
`);
  }
  out.push(`async function call({ name, url }) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(${timeout}) });
    ${breaker ? 'record(res.ok);\n    ' : ''}return { name, status: res.status };
  } catch {
    ${breaker ? 'record(false);\n    ' : ''}return { name, status: 'unreachable' };
  }
}

createServer(async (req, res) => {${breaker ? `
  if (Date.now() < openUntil) {
    res.writeHead(503, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ error: 'circuit open' }));
  }` : ''}
  // TODO: put your own logic here.
  const calls = await Promise.all(NEXT.map(call));
  const ok = calls.every((c) => c.status === 200);
  res.writeHead(ok ? 200 : 502, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ service: ${JSON.stringify(node.label)}, calls }));
}).listen(Number(process.env.PORT ?? 3000));
`);
  return out.join('\n');
}

export function generate(graph: Graph, title: string): CodeFile[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const parts = graph.nodes.filter((n) => n.kind !== 'users');
  if (!parts.length) return [];
  const names = slugs(parts);
  const callsOf = (id: string): Link[] =>
    graph.edges.flatMap((e) => {
      const node = e.source === id && e.target !== id ? byId.get(e.target) : undefined;
      const slug = node && names.get(node.id);
      return slug ? [{ node: node!, slug, weight: e.weight ?? 1 }] : [];
    });

  // Whatever the users call is opened on your machine.
  const users = new Set(graph.nodes.filter((n) => n.kind === 'users').map((n) => n.id));
  const fronts = graph.edges.filter((e) => users.has(e.source)).map((e) => e.target);
  const open = new Map([...new Set(fronts)].filter((id) => byId.has(id) && HTTP(byId.get(id)!.kind)).map((id, i) => [id, 8080 + i]));

  const files: CodeFile[] = [];
  const compose = ['# Built from your design by Stackplay. Start it with: docker compose up', 'services:'];
  for (const node of parts) {
    const slug = names.get(node.id)!;
    const calls = callsOf(node.id);
    const block: string[] = [];
    const store = STORES[node.kind];
    if (PROXIES.includes(node.kind)) {
      files.push({ path: `proxy/${slug}.conf`, text: nginx(node, calls) });
      block.push('image: nginx:alpine', 'volumes:', `  - ./proxy/${slug}.conf:/etc/nginx/conf.d/default.conf:ro`);
    } else if (store) {
      block.push(`image: ${store.image}`, ...(store.extra ?? []));
    } else {
      files.push({ path: `services/${slug}/server.mjs`, text: EXTERNAL.includes(node.kind) ? mock(node) : service(node, calls) });
      block.push('image: node:22-alpine', 'command: node /app/server.mjs', 'volumes:', `  - ./services/${slug}:/app:ro`);
      if (calls.length) {
        block.push('environment:');
        for (const c of calls) {
          const url = STORES[c.node.kind]?.url(c.slug) ?? `http://${c.slug}:${portOf(c.node.kind)}`;
          block.push(`  ${envName(c.slug)}: ${url}`);
        }
      }
      const copies = Math.min(3, node.config.instances);
      // A published port can only belong to one copy.
      if (copies > 1 && !open.has(node.id)) block.push('deploy:', `  replicas: ${copies}`);
    }
    if (calls.length) block.push('depends_on:', ...calls.map((c) => `  - ${c.slug}`));
    if (open.has(node.id)) block.push('ports:', `  - "127.0.0.1:${open.get(node.id)}:${portOf(node.kind)}"`);
    compose.push(`  ${slug}:`, ...block.map((l) => `    ${l}`));
  }

  // A loop on the canvas would make compose refuse to start, so drop the ordering then.
  const yaml = hasLoop(graph) ? withoutDependsOn(compose) : compose;
  files.unshift({ path: 'docker-compose.yml', text: `${yaml.join('\n')}\n` });

  const flow = graph.edges.flatMap((e) => {
    const from = byId.get(e.source);
    const to = byId.get(e.target);
    return from && to ? [`- ${oneLine(from.label)} → ${oneLine(to.label)}`] : [];
  });
  files.unshift({
    path: 'README.md',
    text: `# ${oneLine(title)}

Starter code built from your Stackplay design. It is a learning skeleton, not production code.

## Run it

1. Install Docker.
2. Run \`docker compose up\` in this folder.
${[...open].map(([id, port]) => `3. Open http://localhost:${port} (${oneLine(byId.get(id)!.label)}).`).join('\n') || '3. No part is opened to your machine: link Users to a proxy or a service.'}

## What works and what is left to you

- Services call each other the way your links point.
- Proxies, load balancers and rate limits are real nginx configs.
- Databases, caches and queues start as containers. The code that uses them is marked TODO.
- Outside services are small fakes with your response time and failure rate.
- The passwords are for your own machine only. Change them before putting this anywhere else.

## Request flow

${flow.join('\n') || '- No links yet.'}
`,
  });
  return files;
}

function hasLoop(graph: Graph): boolean {
  const next = new Map<string, string[]>();
  for (const e of graph.edges) if (e.source !== e.target) next.set(e.source, [...(next.get(e.source) ?? []), e.target]);
  const state = new Map<string, boolean>(); // true while on the current path
  const visit = (id: string): boolean => {
    if (state.has(id)) return state.get(id)!;
    state.set(id, true);
    const found = (next.get(id) ?? []).some(visit);
    state.set(id, false);
    return found;
  };
  return graph.nodes.some((n) => visit(n.id));
}

function withoutDependsOn(lines: string[]): string[] {
  let skipping = false;
  return lines.filter((l) => {
    if (l === '    depends_on:') return !(skipping = true);
    if (skipping && l.startsWith('      - ')) return false;
    skipping = false;
    return true;
  });
}
