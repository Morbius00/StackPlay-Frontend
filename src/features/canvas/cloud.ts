/**
 * What the component library offers. A cloud service or an extra block is not a new
 * simulation kind: it is a name on the kind that behaves like it.
 */
import type { NodeKind } from '../../shared/graph';
import { LIBRARY, NODE_NAMES } from './catalog';

/**
 * The sets of names the library can show. To add one, add an entry here: keys are
 * a component kind or an extra block's name, and anything left out keeps its usual name.
 */
const STACKS = {
  AWS: {
    cdn: 'CloudFront', gateway: 'Amazon API Gateway', loadBalancer: 'Elastic Load Balancing', webServer: 'Amazon EC2',
    appService: 'Amazon ECS', worker: 'ECS Worker', serverless: 'AWS Lambda', sqlDb: 'Amazon RDS', nosqlDb: 'DynamoDB',
    cache: 'ElastiCache', search: 'OpenSearch Service', objectStore: 'Amazon S3', queue: 'Amazon SQS',
    stream: 'Kinesis Data Streams', notifier: 'Amazon SNS', DNS: 'Route 53', 'Kubernetes Cluster': 'Amazon EKS',
    'Data Warehouse': 'Amazon Redshift', 'Time-series Database': 'Amazon Timestream', 'Web Firewall': 'AWS WAF',
    'Auth Service': 'Amazon Cognito', 'Email Service': 'Amazon SES', 'LLM API': 'Amazon Bedrock',
    'Graph Database': 'Amazon Neptune', 'Pub/Sub Topic': 'Amazon SNS topic', 'Media Transcoder': 'AWS Elemental MediaConvert', 'Stream Processor': 'Managed Service for Apache Flink', Monitoring: 'Amazon CloudWatch',
    'Log Aggregator': 'CloudWatch Logs', 'Service Discovery': 'AWS Cloud Map',
  },
  'Google Cloud': {
    cdn: 'Cloud CDN', gateway: 'Apigee', loadBalancer: 'Cloud Load Balancing', webServer: 'Compute Engine',
    appService: 'Cloud Run', worker: 'Cloud Run Jobs', serverless: 'Cloud Run functions', sqlDb: 'Cloud SQL',
    nosqlDb: 'Firestore', cache: 'Memorystore', search: 'Vertex AI Search', objectStore: 'Cloud Storage',
    queue: 'Cloud Tasks', stream: 'Pub/Sub', notifier: 'Firebase Messaging', DNS: 'Cloud DNS',
    'Kubernetes Cluster': 'Google Kubernetes Engine', 'Data Warehouse': 'BigQuery', 'Time-series Database': 'Bigtable',
    'Web Firewall': 'Cloud Armor', 'Auth Service': 'Identity Platform', 'LLM API': 'Vertex AI',
    'Pub/Sub Topic': 'Pub/Sub topic', 'Media Transcoder': 'Transcoder API', 'Stream Processor': 'Dataflow', Monitoring: 'Cloud Monitoring',
    'Log Aggregator': 'Cloud Logging', 'Service Discovery': 'Service Directory',
  },
  Azure: {
    cdn: 'Azure Front Door', gateway: 'API Management', loadBalancer: 'Application Gateway', webServer: 'Virtual Machines',
    appService: 'App Service', worker: 'Container Apps Jobs', serverless: 'Azure Functions', sqlDb: 'Azure SQL Database',
    nosqlDb: 'Cosmos DB', cache: 'Azure Managed Redis', search: 'Azure AI Search', objectStore: 'Blob Storage',
    queue: 'Service Bus', stream: 'Event Hubs', notifier: 'Notification Hubs', DNS: 'Azure DNS',
    'Kubernetes Cluster': 'Azure Kubernetes Service', 'Data Warehouse': 'Microsoft Fabric',
    'Time-series Database': 'Azure Data Explorer', 'Web Firewall': 'Azure WAF', 'Auth Service': 'Microsoft Entra ID',
    'LLM API': 'Azure OpenAI',
    'Pub/Sub Topic': 'Service Bus topic', 'Stream Processor': 'Azure Stream Analytics', Monitoring: 'Azure Monitor',
    'Log Aggregator': 'Azure Monitor Logs',
  },
  Cloudflare: {
    cdn: 'Cloudflare CDN', loadBalancer: 'Cloudflare Load Balancing', serverless: 'Cloudflare Workers', sqlDb: 'Cloudflare D1',
    nosqlDb: 'Workers KV', objectStore: 'Cloudflare R2', queue: 'Cloudflare Queues', rateLimiter: 'Rate Limiting Rules',
    DNS: 'Cloudflare DNS', 'Web Firewall': 'Cloudflare WAF', 'Vector Database': 'Vectorize', 'LLM API': 'Workers AI',
  },
  'Vercel + Supabase': {
    cdn: 'Vercel CDN', serverless: 'Vercel Functions', sqlDb: 'Supabase Postgres', objectStore: 'Supabase Storage',
    'Web Firewall': 'Vercel Firewall', 'Auth Service': 'Supabase Auth', 'LLM API': 'Vercel AI Gateway',
  },
  'Self-hosted': {
    gateway: 'Kong', loadBalancer: 'HAProxy', webServer: 'NGINX', worker: 'Celery Worker', serverless: 'Knative',
    sqlDb: 'PostgreSQL', nosqlDb: 'MongoDB', cache: 'Redis', search: 'Elasticsearch', objectStore: 'MinIO',
    queue: 'RabbitMQ', stream: 'Apache Kafka', rateLimiter: 'Envoy Rate Limit', circuitBreaker: 'Resilience4j',
    DNS: 'CoreDNS', 'Kubernetes Cluster': 'Kubernetes', 'Vector Database': 'Qdrant', 'Data Warehouse': 'ClickHouse',
    'Time-series Database': 'InfluxDB', 'Auth Service': 'Keycloak', 'Web Firewall': 'ModSecurity',
    'Reverse Proxy': 'Traefik', 'Graph Database': 'Neo4j', 'Media Transcoder': 'FFmpeg Worker', 'Stream Processor': 'Apache Flink', Monitoring: 'Prometheus',
    'Log Aggregator': 'Grafana Loki', 'Service Discovery': 'Consul', 'Distributed Lock': 'etcd',
  },
} satisfies Record<string, Record<string, string>>;

export type Provider = 'Generic' | keyof typeof STACKS;
export const PROVIDERS = ['Generic', ...Object.keys(STACKS)] as Provider[];

export interface Item {
  kind: NodeKind;
  name: string;
  /** Set on extra blocks: the node is named after it, and behaves as `kind`. */
  extra?: boolean;
}

const extra = (name: string, kind: NodeKind): Item => ({ name, kind, extra: true });

const EXTRAS: Record<string, Item[]> = {
  Entry: [extra('DNS', 'loadBalancer'), extra('Reverse Proxy', 'loadBalancer')],
  Compute: [extra('Kubernetes Cluster', 'appService'), extra('WebSocket Server', 'webServer'), extra('Media Transcoder', 'worker'), extra('Stream Processor', 'worker')],
  Data: [extra('Vector Database', 'search'), extra('Graph Database', 'nosqlDb'), extra('Data Warehouse', 'sqlDb'), extra('Time-series Database', 'nosqlDb')],
  Messaging: [extra('Pub/Sub Topic', 'queue'), extra('Log Aggregator', 'stream')],
  Reliability: [extra('Web Firewall', 'rateLimiter'), extra('Monitoring', 'appService'), extra('Service Discovery', 'appService'), extra('Distributed Lock', 'cache')],
  External: [extra('Auth Service', 'appService'), extra('Email Service', 'notifier'), extra('SMS Service', 'mapsService'), extra('LLM API', 'mapsService')],
};

export const GROUPS = LIBRARY.map(({ group, kinds }) => ({
  group,
  items: [...kinds.map((kind): Item => ({ kind, name: NODE_NAMES[kind] })), ...(EXTRAS[group] ?? [])],
}));

const serviceOf = (item: Item, provider: Provider): string | undefined =>
  provider === 'Generic' ? undefined : (STACKS[provider] as Record<string, string>)[item.extra ? item.name : item.kind];

export const nameFor = (item: Item, provider: Provider) => serviceOf(item, provider) ?? item.name;

/** The name to show for a search, or null. "s3" finds Amazon S3 whichever set is chosen. */
export function match(item: Item, group: string, provider: Provider, query: string): string | null {
  const shown = nameFor(item, provider);
  if (!query || `${shown} ${item.name} ${group}`.toLowerCase().includes(query)) return shown;
  return PROVIDERS.map((p) => serviceOf(item, p)).find((name) => name?.toLowerCase().includes(query)) ?? null;
}
