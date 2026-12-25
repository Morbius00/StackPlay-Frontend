/**
 * The detailed view of each preset: the simple design plus the supporting parts a real system would also need.
 * Every one gets a login path, and then a few pieces of its own. Like the presets, these are teaching models.
 */
import type { ScenarioConfig } from '../../shared/scenario';
import { extend, type EdgeSpec, type NodeSpec, type SeedPreset } from './presets';
import type { SeedScenario } from './scenarios';

interface Detail {
  /** Column and row where the login path sits. */
  login: [number, number];
  nodes: NodeSpec[];
  links: EdgeSpec[];
}

/** The share of gateway traffic that goes to signing in. */
const LOGIN_SHARE = 0.1;

const food: Detail = {
  login: [2, 4],
  nodes: [
    ['cart', 'appService', 'Cart Service', 3, 0],
    ['cart-store', 'cache', 'Cart Store', 4, 0],
    ['order-events', 'stream', 'Order Events', 5, 2],
    ['analytics', 'worker', 'Analytics Jobs', 6, 2],
    ['lake', 'objectStore', 'Data Lake', 7, 2],
    ['updates', 'notifier', 'Order Updates', 6, 4],
  ],
  links: [
    ['lb', 'cart', 0.1],
    ['cart', 'cart-store'],
    ['orders', 'order-events', 0.15],
    ['order-events', 'analytics'],
    ['analytics', 'lake'],
    ['dispatch', 'updates', 0.5],
  ],
};

const rides: Detail = {
  login: [2, 4],
  nodes: [
    ['surge', 'cache', 'Surge Prices', 4, 5],
    ['trip-events', 'stream', 'Trip Events', 5, 3],
    ['analytics', 'worker', 'Analytics Jobs', 6, 3],
    ['lake', 'objectStore', 'Trip History', 7, 3],
    ['alerts', 'notifier', 'Driver Alerts', 6, 1],
  ],
  links: [
    ['pricing', 'surge', 0.6],
    ['rides', 'trip-events', 0.15],
    ['trip-events', 'analytics'],
    ['analytics', 'lake'],
    ['matching', 'alerts', 0.5],
  ],
};

const payments: Detail = {
  login: [2, 2],
  nodes: [
    ['idempotency', 'cache', 'Idempotency Keys', 5, 4],
    ['fraud', 'appService', 'Fraud Check', 5, 3],
    ['risk-db', 'nosqlDb', 'Risk Rules', 6, 3],
    ['payment-events', 'stream', 'Payment Events', 5, 5],
    ['settlement', 'worker', 'Settlement Jobs', 6, 5],
    ['reports', 'objectStore', 'Settlement Reports', 7, 5],
  ],
  links: [
    ['payment-service', 'fraud', 0.15],
    ['fraud', 'risk-db'],
    ['payment-service', 'idempotency', 0.15],
    ['payment-service', 'payment-events', 0.1],
    ['payment-events', 'settlement'],
    ['settlement', 'reports'],
  ],
};

const streaming: Detail = {
  login: [2, 4],
  nodes: [
    ['video-search', 'appService', 'Search Service', 3, 2],
    ['video-index', 'search', 'Video Index', 4, 2],
    ['uploads', 'appService', 'Upload Service', 3, 5],
    ['upload-queue', 'queue', 'Upload Queue', 4, 5],
    ['transcoder', 'worker', 'Transcoder', 5, 5],
    ['encoded', 'objectStore', 'Encoded Videos', 6, 5],
    ['comments', 'appService', 'Comment Service', 3, 0],
    ['comment-db', 'nosqlDb', 'Comment DB', 4, 0],
  ],
  links: [
    ['lb', 'video-search', 0.2],
    ['video-search', 'video-index'],
    ['lb', 'uploads', 0.05],
    ['uploads', 'upload-queue'],
    ['upload-queue', 'transcoder'],
    ['transcoder', 'encoded'],
    ['lb', 'comments', 0.1],
    ['comments', 'comment-db'],
  ],
};

const chat: Detail = {
  login: [2, 4],
  nodes: [
    ['keys', 'appService', 'Key Service', 3, 0],
    ['key-store', 'nosqlDb', 'Public Keys', 5, 0],
    ['scan-queue', 'queue', 'Scan Queue', 4, 3],
    ['scanner', 'worker', 'Media Scanner', 5, 3],
    ['events', 'stream', 'Message Events', 6, 3],
    ['analytics', 'worker', 'Usage Jobs', 7, 3],
  ],
  links: [
    ['lb', 'keys', 0.08],
    ['keys', 'key-store'],
    ['media-service', 'scan-queue', 0.5],
    ['scan-queue', 'scanner'],
    ['delivery', 'events', 0.2],
    ['events', 'analytics'],
  ],
};

const ecommerce: Detail = {
  login: [2, 5],
  nodes: [
    ['recommend', 'appService', 'Recommendation Service', 3, 0],
    ['picks', 'cache', 'Picks Cache', 4, 0],
    ['order-events', 'stream', 'Order Events', 6, 4],
    ['analytics', 'worker', 'Analytics Jobs', 7, 4],
    ['lake', 'objectStore', 'Data Lake', 8, 4],
  ],
  links: [
    ['lb', 'recommend', 0.12],
    ['recommend', 'picks'],
    ['fulfilment', 'order-events', 0.5],
    ['order-events', 'analytics'],
    ['analytics', 'lake'],
  ],
};

const feed: Detail = {
  login: [2, 4],
  nodes: [
    ['search-service', 'appService', 'Search Service', 3, 0],
    ['post-index', 'search', 'Post Index', 4, 0],
    ['follows', 'appService', 'Follow Service', 3, 5],
    ['follow-graph', 'nosqlDb', 'Follow Graph', 4, 5],
    ['activity', 'stream', 'Activity Events', 4, 4],
    ['trends', 'worker', 'Trend Builder', 5, 5],
    ['trend-cache', 'cache', 'Trends Cache', 6, 5],
  ],
  links: [
    ['lb', 'search-service', 0.12],
    ['search-service', 'post-index'],
    ['lb', 'follows', 0.08],
    ['follows', 'follow-graph'],
    ['posts', 'activity', 0.15],
    ['activity', 'trends'],
    ['trends', 'trend-cache'],
  ],
};

const photos: Detail = {
  login: [2, 4],
  nodes: [
    ['likes', 'appService', 'Like Service', 3, 0],
    ['counts', 'cache', 'Like Counts', 4, 0],
    ['likes-db', 'nosqlDb', 'Likes DB', 5, 0],
    ['explore', 'appService', 'Explore Service', 3, 5],
    ['tag-index', 'search', 'Tag Index', 4, 5],
    ['moderation', 'worker', 'Safety Checks', 6, 3],
  ],
  links: [
    ['lb', 'likes', 0.15],
    ['likes', 'counts'],
    ['counts', 'likes-db'],
    ['lb', 'explore', 0.1],
    ['explore', 'tag-index'],
    ['resize', 'moderation', 0.6],
  ],
};

const stays: Detail = {
  login: [2, 4],
  nodes: [
    ['pricing', 'appService', 'Pricing Service', 3, 0],
    ['price-cache', 'cache', 'Price Cache', 4, 0],
    ['reviews', 'appService', 'Review Service', 3, 5],
    ['review-db', 'nosqlDb', 'Review DB', 4, 5],
  ],
  links: [
    ['lb', 'pricing', 0.1],
    ['pricing', 'price-cache'],
    ['lb', 'reviews', 0.1],
    ['reviews', 'review-db'],
  ],
};

const tickets: Detail = {
  login: [2, 3],
  nodes: [
    ['discover', 'appService', 'Search Service', 4, 0],
    ['show-index', 'search', 'Show Index', 5, 0],
    ['offers', 'appService', 'Offer Service', 4, 5],
    ['offer-db', 'nosqlDb', 'Offers DB', 5, 5],
    ['sales', 'stream', 'Sales Events', 8, 3],
    ['analytics', 'worker', 'Sales Reports', 9, 3],
  ],
  links: [
    ['lb', 'discover', 0.15],
    ['discover', 'show-index'],
    ['lb', 'offers', 0.08],
    ['offers', 'offer-db'],
    ['issuer', 'sales', 0.3],
    ['sales', 'analytics'],
  ],
};

const movies: Detail = {
  login: [2, 4],
  nodes: [
    ['title-search', 'appService', 'Search Service', 3, 0],
    ['title-index', 'search', 'Title Index', 4, 0],
    ['billing', 'appService', 'Billing Service', 3, 5],
    ['subscribers', 'sqlDb', 'Subscriber DB', 4, 5],
    ['charge', 'paymentGateway', 'Card Gateway', 5, 5],
    ['watch-history', 'objectStore', 'Watch History', 6, 2],
  ],
  links: [
    ['lb', 'title-search', 0.12],
    ['title-search', 'title-index'],
    ['lb', 'billing', 0.04],
    ['billing', 'subscribers'],
    ['billing', 'charge', 0.2],
    ['trainer', 'watch-history'],
  ],
};

const music: Detail = {
  login: [2, 4],
  nodes: [
    ['mixes', 'appService', 'Mix Service', 3, 0],
    ['mix-cache', 'cache', 'Daily Mixes', 4, 0],
    ['billing', 'appService', 'Billing Service', 3, 5],
    ['subscribers', 'sqlDb', 'Subscriber DB', 4, 5],
    ['royalties', 'objectStore', 'Royalty Reports', 7, 3],
  ],
  links: [
    ['lb', 'mixes', 0.15],
    ['mixes', 'mix-cache'],
    ['lb', 'billing', 0.04],
    ['billing', 'subscribers'],
    ['charts', 'royalties', 0.4],
  ],
};

const files: Detail = {
  login: [2, 4],
  nodes: [
    ['sharing', 'appService', 'Sharing Service', 3, 0],
    ['access-cache', 'cache', 'Access Rules', 4, 0],
    ['preview-queue', 'queue', 'Preview Queue', 4, 4],
    ['previews', 'worker', 'Preview Maker', 5, 4],
    ['preview-store', 'objectStore', 'Previews', 6, 4],
  ],
  links: [
    ['lb', 'sharing', 0.1],
    ['sharing', 'access-cache'],
    ['uploads', 'preview-queue', 0.4],
    ['preview-queue', 'previews'],
    ['previews', 'preview-store'],
  ],
};

const community: Detail = {
  login: [2, 4],
  nodes: [
    ['presence-service', 'appService', 'Presence Service', 3, 0],
    ['presence', 'cache', 'Online Status', 4, 0],
    ['search-service', 'appService', 'Search Service', 3, 2],
    ['message-index', 'search', 'Message Index', 5, 0],
    ['mod-queue', 'queue', 'Moderation Queue', 4, 4],
    ['moderation', 'worker', 'Auto Moderation', 5, 4],
  ],
  links: [
    ['lb', 'presence-service', 0.15],
    ['presence-service', 'presence'],
    ['lb', 'search-service', 0.08],
    ['search-service', 'message-index'],
    ['chat-service', 'mod-queue', 0.2],
    ['mod-queue', 'moderation'],
  ],
};

const upi: Detail = {
  login: [2, 4],
  nodes: [
    ['handles', 'appService', 'UPI ID Service', 3, 0],
    ['handle-cache', 'cache', 'UPI ID Cache', 4, 0],
    ['fraud', 'appService', 'Fraud Check', 4, 4],
    ['risk-db', 'nosqlDb', 'Risk Rules', 5, 4],
  ],
  links: [
    ['lb', 'handles', 0.12],
    ['handles', 'handle-cache'],
    ['transfers', 'fraud', 0.15],
    ['fraud', 'risk-db'],
  ],
};

const meetings: Detail = {
  login: [2, 4],
  nodes: [
    ['chat-service', 'appService', 'Meeting Chat', 3, 0],
    ['chat-db', 'nosqlDb', 'Chat DB', 4, 0],
    ['transcripts', 'worker', 'Transcript Maker', 6, 3],
    ['transcript-index', 'search', 'Transcript Search', 7, 3],
    ['usage', 'stream', 'Call Quality Events', 4, 4],
    ['monitor', 'worker', 'Quality Monitor', 5, 4],
  ],
  links: [
    ['lb', 'chat-service', 0.1],
    ['chat-service', 'chat-db'],
    ['transcoder', 'transcripts', 0.6],
    ['transcripts', 'transcript-index'],
    ['media-relay', 'usage', 0.1],
    ['usage', 'monitor'],
  ],
};

const assistant: Detail = {
  login: [2, 4],
  nodes: [
    ['files-service', 'appService', 'File Service', 4, 0],
    ['uploads', 'objectStore', 'Uploaded Files', 5, 0],
    ['context', 'appService', 'Memory Retrieval', 4, 4],
    ['vectors', 'search', 'Memory Index', 5, 4],
    ['usage', 'stream', 'Usage Events', 6, 3],
    ['billing', 'worker', 'Usage Meter', 7, 3],
  ],
  links: [
    ['lb', 'files-service', 0.06],
    ['files-service', 'uploads'],
    ['lb', 'context', 0.1],
    ['context', 'vectors'],
    ['router', 'usage', 0.15],
    ['usage', 'billing'],
  ],
};

const agent: Detail = {
  login: [2, 4],
  nodes: [
    ['projects', 'appService', 'Project Service', 4, 0],
    ['project-db', 'nosqlDb', 'Project Knowledge', 6, 0],
    ['safety-queue', 'queue', 'Safety Queue', 5, 5],
    ['safety', 'worker', 'Safety Checks', 6, 5],
  ],
  links: [
    ['lb', 'projects', 0.1],
    ['projects', 'project-db'],
    ['inference', 'safety-queue', 0.2],
    ['safety-queue', 'safety'],
  ],
};

const multiplayer: Detail = {
  login: [2, 5],
  nodes: [
    ['presence', 'cache', 'Cursor Presence', 4, 0],
    ['teams', 'appService', 'Team Service', 3, 4],
    ['team-db', 'sqlDb', 'Team DB', 4, 5],
    ['export-queue', 'queue', 'Export Queue', 5, 1],
    ['exporter', 'worker', 'Export Workers', 6, 1],
    ['exports', 'objectStore', 'Exported Files', 7, 1],
  ],
  links: [
    ['live', 'presence', 0.4],
    ['lb', 'teams', 0.08],
    ['teams', 'team-db'],
    ['documents', 'export-queue', 0.3],
    ['export-queue', 'exporter'],
    ['exporter', 'exports'],
  ],
};

const bigSale: Detail = {
  login: [2, 5],
  nodes: [
    ['offers', 'appService', 'Offers Service', 4, 0],
    ['offer-cache', 'cache', 'Deal Cache', 5, 0],
    ['sms', 'notifier', 'Order Updates', 7, 6],
    ['order-events', 'stream', 'Order Events', 7, 5],
    ['analytics', 'worker', 'Sales Dashboard', 8, 5],
  ],
  links: [
    ['lb', 'offers', 0.1],
    ['offers', 'offer-cache'],
    ['warehouse', 'sms'],
    ['warehouse', 'order-events', 0.5],
    ['order-events', 'analytics'],
  ],
};

const navigation: Detail = {
  login: [2, 4],
  nodes: [
    ['eta', 'appService', 'Arrival Time Service', 3, 0],
    ['speed-cache', 'cache', 'Road Speeds', 4, 0],
    ['reports-service', 'appService', 'Incident Reports', 3, 5],
    ['incidents', 'nosqlDb', 'Incident DB', 4, 5],
    ['lake', 'objectStore', 'Trip Archive', 6, 3],
  ],
  links: [
    ['lb', 'eta', 0.15],
    ['eta', 'speed-cache'],
    ['lb', 'reports-service', 0.06],
    ['reports-service', 'incidents'],
    ['traffic-builder', 'lake', 0.5],
  ],
};

const codeHost: Detail = {
  login: [2, 4],
  nodes: [
    ['issues', 'appService', 'Issues Service', 4, 0],
    ['issues-db', 'nosqlDb', 'Issues DB', 6, 0],
    ['artifacts', 'objectStore', 'Build Artifacts', 7, 4],
    ['index-queue', 'queue', 'Index Queue', 5, 4],
    ['indexer', 'worker', 'Code Indexer', 6, 4],
  ],
  links: [
    ['lb', 'issues', 0.15],
    ['issues', 'issues-db'],
    ['runners', 'artifacts', 0.5],
    ['git', 'index-queue', 0.15],
    ['index-queue', 'indexer'],
  ],
};

const shortVideo: Detail = {
  login: [2, 4],
  nodes: [
    ['social', 'appService', 'Comment Service', 3, 0],
    ['comment-db', 'nosqlDb', 'Comment DB', 4, 0],
    ['safety', 'worker', 'Content Review', 6, 3],
    ['search-service', 'appService', 'Search Service', 3, 5],
    ['video-index', 'search', 'Video Index', 4, 5],
  ],
  links: [
    ['lb', 'social', 0.12],
    ['social', 'comment-db'],
    ['transcoder', 'safety', 0.5],
    ['lb', 'search-service', 0.1],
    ['search-service', 'video-index'],
  ],
};

const DETAILS: Record<string, Detail> = {
  swiggy: food, zomato: food, uber: rides, ola: rides, payments, streaming,
  chat, amazon: ecommerce, x: feed, instagram: photos, airbnb: stays, bookmyshow: tickets,
  netflix: movies, spotify: music, dropbox: files, discord: community, googlepay: upi, zoom: meetings,
  chatgpt: assistant, claude: agent, figma: multiplayer, flipkart: bigSale, googlemaps: navigation, github: codeHost,
  tiktok: shortVideo,
};

/**
 * The new parts take a share of the traffic, which would leave the original ones relaxed and nothing to break.
 * Each preset scenario is raised by that same share, in its numbers and in its story.
 */
function busier(s: SeedScenario, factor: number): SeedScenario {
  const before = s.config.traffic.peakUsers;
  const peakUsers = Math.round((before * factor) / 500) * 500;
  const config: ScenarioConfig = { ...s.config, traffic: { ...s.config.traffic, peakUsers } };
  return { ...s, story: s.story.replace(before.toLocaleString('en-US'), peakUsers.toLocaleString('en-US')), config };
}

export function detailed(preset: SeedPreset): SeedPreset {
  const detail = DETAILS[preset.slug];
  if (!detail) return preset;
  const [column, row] = detail.login;
  const graph = extend(
    preset.graph,
    [['auth', 'appService', 'Auth Service', column, row], ['sessions', 'cache', 'Session Cache', column + 1, row], ...detail.nodes],
    [['gateway', 'auth', LOGIN_SHARE], ['auth', 'sessions'], ...detail.links],
  );
  const added = detail.links.reduce((sum, [source, , weight]) => sum + (source === 'lb' ? (weight ?? 1) : 0), 0);
  const factor = (1 + LOGIN_SHARE) * (1 + added);
  return { ...preset, graph, scenarios: preset.scenarios.map((s) => busier(s, factor)) };
}
