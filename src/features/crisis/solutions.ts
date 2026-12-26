/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * How each incident is solved, one step at a time, with the reason for it. After a lost game
 * every step is checked against what the player built. The tests hold these checks to the
 * engine: a winning design passes them all, a losing one misses at least one.
 */
import type { Graph, NodeKind } from '../../shared/graph';
import { isPrewarmed } from './plan';

export interface Built {
  graph: Graph;
  /** Copies of a part, counting any that autoscaling has added. */
  copies: (id: string) => number;
}

export interface Step {
  /** What is wrong, said without giving the answer away. */
  problem: string;
  text: string;
  why: string;
  done: (built: Built) => boolean;
}

const linked = (g: Graph, from: string, to: string) => g.edges.some((e) => e.source === from && e.target === to);
function reach(g: Graph, start: string, backwards = false): Set<string> {
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of g.edges) if ((backwards ? e.target : e.source) === id) stack.push(backwards ? e.source : e.target);
  }
  return seen;
}
/** The parts of these kinds sitting between two others, once their direct link is gone. */
function between(g: Graph, from: string, to: string, ...kinds: NodeKind[]) {
  if (linked(g, from, to)) return [];
  const ahead = reach(g, from);
  const behind = reach(g, to, true);
  return g.nodes.filter((n) => kinds.includes(n.kind) && n.id !== from && n.id !== to && ahead.has(n.id) && behind.has(n.id));
}
const cached = (g: Graph, from: string, to: string) => between(g, from, to, 'cache').length > 0;
const queued = (g: Graph, from: string, to: string) => between(g, from, to, 'queue', 'stream').length > 0;
const atLeast = (id: string, count: number) => (b: Built) => b.copies(id) >= count;

export const SOLUTIONS: Record<string, Step[]> = {
  'zomato-new-year': [
    { problem: 'Orders wait on a slow message provider', text: 'Put a Queue between Order Service and Notification Service.', why: 'The message provider is eight times slower and every order waits for it. A queue confirms the order now and sends the message later.', done: (b) => queued(b.graph, 'order', 'notify') },
    { problem: 'Order servers are full', text: 'Raise Order Service to about 10 copies.', why: 'The order servers are full from the rush, even without the slow provider.', done: atLeast('order', 8) },
  ],
  'swiggy-ipl': [
    { problem: 'Search answers the same searches again and again', text: 'Put a Cache between Discovery Service and Restaurant Search.', why: 'Everyone searches for the same things, and the search index answers every one from scratch.', done: (b) => cached(b.graph, 'find', 'search') },
    { problem: 'Menu database is buried in repeat reads', text: 'Put a Cache before Menu Database too. One shared cache can serve both.', why: 'The menu database is past its limit with the same reads over and over.', done: (b) => cached(b.graph, 'find', 'menus') },
  ],
  'bookmyshow-tour': [
    { problem: 'Booking servers are full', text: 'Raise Booking Service to about 8 copies.', why: 'Three servers cannot take a crowd five times the usual size.', done: atLeast('booking', 7) },
    { problem: 'Every seat-map read hits the database', text: 'Put a Cache between Booking Service and Seat Database.', why: 'Almost all the load is seat-map reads, and one database takes every one. Copies alone are not enough.', done: (b) => cached(b.graph, 'booking', 'seats') },
    { problem: 'One seat database cannot carry the rest', text: 'Give Seat Database 2 copies.', why: 'What the cache misses is still more than one database can carry.', done: atLeast('seats', 2) },
  ],
  'razorpay-bank': [
    {
      problem: 'Nothing switches away from the dead bank', text: 'Add a Load Balancer after Payment Service and connect it to both Bank A and Bank B.',
      why: 'A load balancer checks health, so it stops sending to the bank that is down and uses the spare.',
      done: (b) => b.graph.nodes.some((n) => (n.kind === 'loadBalancer' || n.kind === 'gateway') && linked(b.graph, 'pay', n.id) && linked(b.graph, n.id, 'banka') && linked(b.graph, n.id, 'bankb')),
    },
    { problem: 'Payments still go straight to Bank A', text: 'Remove the direct link from Payment Service to Partner Bank A.', why: 'While it stays, some payments still go straight to the dead bank.', done: (b) => !linked(b.graph, 'pay', 'banka') },
  ],
  'paytm-hotkey': [
    { problem: 'One merchant’s record overloads the store', text: 'Put a Cache between Wallet Service and Wallet Store.', why: 'One popular merchant’s record sits on one partition. More store machines cannot share it, but a cache can answer it from memory.', done: (b) => cached(b.graph, 'wallet', 'store') },
    { problem: 'Wallet servers are full', text: 'Raise Wallet Service to about 10 copies.', why: 'The wallet servers are full too.', done: atLeast('wallet', 10) },
  ],
  'phonepe-diwali': [
    {
      problem: 'Your own rate limit rejects payments', text: 'Set the Rate Limiter to 3,000 a second, or remove it.',
      why: 'Your own limit of 600 a second is turning festival payments away.',
      done: (b) => b.graph.nodes.every((n) => n.kind !== 'rateLimiter' || (n.config.kindConfig?.limitPerSecond ?? 0) >= 1800),
    },
    { problem: 'UPI servers are too few', text: 'Raise UPI Service to about 8 copies.', why: 'Once more payments get through, three servers cannot handle them.', done: atLeast('upi', 6) },
  ],
  'uber-midnight': [
    { problem: 'Location writes pile onto one partition', text: 'Put a Queue between Location Service and Location Store.', why: 'These are writes piling onto one partition. A cache cannot take a write, but a queue can hold it until the store is ready.', done: (b) => queued(b.graph, 'loc', 'geo') },
    { problem: 'Location servers are full', text: 'Raise Location Service to about 10 copies.', why: 'The location servers are full.', done: atLeast('loc', 10) },
  ],
  'netflix-premiere': [
    { problem: 'Your servers send every video themselves', text: 'Put a CDN between Viewers and Load Balancer.', why: 'The same video files are being sent millions of times. A CDN serves them near the viewer, so your servers never see them.', done: (b) => between(b.graph, 'users', 'lb', 'cdn').length > 0 },
    { problem: 'Profile database is over its limit', text: 'Give Profile Database 3 copies, or put a Cache before it.', why: 'It is over its limit as well, and a CDN does not help it.', done: (b) => b.copies('profile') >= 2 || cached(b.graph, 'api', 'profile') },
  ],
  'flipkart-sale': [
    { problem: 'Shop servers are full', text: 'Raise Shop Service to about 14 copies.', why: 'The shop servers are completely full.', done: atLeast('shop', 11) },
    { problem: 'Checkout servers are too few', text: 'Raise Checkout Service to about 8 copies.', why: 'Once shoppers get through, checkout fills up next.', done: atLeast('checkout', 7) },
    { problem: 'Product pages hit the database every time', text: 'Put a Cache between Shop Service and Product Catalog.', why: 'The database reads the same product pages again and again.', done: (b) => cached(b.graph, 'shop', 'catalog') },
    { problem: 'Checkout waits on a slow payment provider', text: 'Put a Queue between Checkout Service and Payment Provider.', why: 'The provider is four times slower and you cannot change it, so stop checkout waiting for it.', done: (b) => queued(b.graph, 'checkout', 'pay') },
  ],
  'zerodha-bell': [
    { problem: 'Orders are drained too slowly', text: 'Raise Order Sender to about 10 copies.', why: 'Two senders drain the order queue far slower than it fills. A bigger queue only fills later.', done: atLeast('sender', 10) },
    { problem: 'Portfolio reads bury one database', text: 'Put a Cache before Holdings Database, or give it 3 copies.', why: 'Portfolio reads are burying one database.', done: (b) => cached(b.graph, 'folio', 'holdings') || b.copies('holdings') >= 3 },
  ],
  'dinner-rush': [
    {
      problem: 'The menu cache is empty', text: 'Select Menu Cache and switch on “Fill it now”, or give Menu Database 2 or more copies.',
      why: 'The restart emptied the cache, so every read falls through to one database.',
      done: (b) => b.copies('db') >= 2 || b.graph.nodes.some(isPrewarmed),
    },
  ],
  'salary-day': [
    { problem: 'Payments wait on a slow bank', text: 'Put a Queue between Payment Service and Bank Network.', why: 'The bank network is five times slower and you do not run it. A queue takes the request now and calls the bank later.', done: (b) => queued(b.graph, 'pay', 'network') },
  ],
  'ticket-sale': [
    {
      problem: 'Too few booking servers for the crowd', text: 'Switch on autoscaling for Booking Service, or raise it to about 10 copies.',
      why: 'Two servers cannot take a crowd several times their size.',
      done: (b) => b.copies('booking') >= 6 || !!b.graph.nodes.find((n) => n.id === 'booking')?.config.autoscaling.enabled,
    },
  ],
  'viral-post': [
    { problem: 'One database answers every read', text: 'Put a Cache between Feed Service and Post Database, or give the database 4 copies.', why: 'One database is reading the same post thousands of times a second.', done: (b) => cached(b.graph, 'feed', 'db') || b.copies('db') >= 3 },
  ],
  training: [{ problem: 'Web servers are full', text: 'Raise Web Server to 5 copies.', why: 'Two servers cannot take all these visitors.', done: atLeast('web', 4) }],
};
