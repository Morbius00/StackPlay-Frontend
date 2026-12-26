/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * Incidents set at well-known companies. They are made-up practice scenarios:
 * not real events, and not how any of these companies actually build things.
 */
import { emptyGraph } from '../../shared/graph';
import type { ScenarioConfig } from '../../shared/scenario';
import { extend, type EdgeSpec, type NodeSpec } from '../presets/presets';
import type { CrisisCase } from './cases';

/** Nothing grows by itself here unless the player switches it on. */
const design = (nodes: NodeSpec[], edges: EdgeSpec[]) => {
  const graph = extend(emptyGraph(), nodes, edges);
  return { ...graph, nodes: graph.nodes.map((n) => ({ ...n, config: { ...n.config, autoscaling: { ...n.config.autoscaling, enabled: false } } })) };
};

/** Quiet traffic until second 13, then the rush. */
const surge = (from: number, to: number, readRatio: number, failures: ScenarioConfig['failures'] = []): ScenarioConfig => ({
  seed: 7, failures,
  traffic: { kind: 'custom', durationSeconds: 240, peakUsers: to, requestsPerUserPerSec: 0.2, readRatio, points: [{ t: 0, users: from }, { t: 11, users: from }, { t: 15, users: to }, { t: 240, users: to }] },
});

const fixed = (enabled = false) => ({ enabled, scaleUpAt: 0.7, scaleDownAt: 0.3, sustainSeconds: 5, startupSeconds: 10, cooldownSeconds: 8, step: 2 });
const service = (instances: number) => ({ instances, minInstances: instances, autoscaling: fixed() });
/** Someone else's system, sized on purpose and never randomly failing. */
const outside = (capacity: number) => ({ capacityPerInstance: capacity, kindConfig: { flakiness: 0 } });

export const COMPANY_CASES: CrisisCase[] = [
  {
    id: 'zomato-new-year', company: 'Zomato', colour: '#e23744', sector: 'Food delivery', level: 'Hard',
    title: 'New Year’s Eve, orders hang',
    brief: 'Midnight is near and the whole country is ordering at once. Order buttons spin and then fail.',
    graph: design(
      [['users', 'users', 'Users', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1], ['order', 'appService', 'Order Service', 2, 1, service(4)],
        ['orders', 'nosqlDb', 'Order Store', 3, 0], ['notify', 'notifier', 'Notification Service', 3, 2]],
      [['users', 'door'], ['door', 'order'], ['order', 'orders'], ['order', 'notify']],
    ),
    scenario: surge(4000, 12_000, 0.6, [{ atSecond: 13, type: 'slow', nodeId: 'notify', factor: 8 }]),
    incidentAt: 13, calm: 'Orders are steady. The kitchens are busy.',
    alarm: [
      { who: 'support', text: 'People are paying twice because the button keeps spinning!' },
      { who: 'boss', text: 'Biggest night of the year. Why can nobody order?' },
      { who: 'engineer', text: 'I see two problems, not one. Look past the first red light.' },
    ],
    clues: {
      door: 'The front door is passing everything on.',
      order: 'The order servers are completely full.',
      orders: 'The order store is comfortable.',
      notify: 'The SMS and push provider is eight times slower than usual, and every order waits for it.',
    },
    culprit: 'notify', core: ['order', 'orders', 'notify'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'order', answer: true }, { from: 'order', to: 'orders', answer: true }, { from: 'order', to: 'notify', answer: false }],
    hints: [
      'Two parts are struggling for two different reasons. Fix both.',
      'An order does not need the SMS to be sent before it is confirmed. And your own servers need more room.',
      'Put a Queue between Order Service and Notification Service, and raise Order Service to about 10 copies.',
    ],
    cause: 'A rush filled the order servers, while every order also waited on a slow notification provider.',
    lesson: { concept: 'Do slow side work later', text: 'Confirm what the customer is waiting for, queue the rest, and size the servers for the rush.' },
  },
  {
    id: 'swiggy-ipl', company: 'Swiggy', colour: '#fc8019', sector: 'Food delivery', level: 'Hard',
    title: 'IPL final, search goes dark',
    brief: 'The match reaches the last over and millions look for something to eat. Search returns nothing.',
    graph: design(
      [['users', 'users', 'Users', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1], ['find', 'appService', 'Discovery Service', 2, 1, service(12)],
        ['search', 'search', 'Restaurant Search', 3, 0], ['menus', 'sqlDb', 'Menu Database', 3, 2]],
      [['users', 'door'], ['door', 'find'], ['find', 'search'], ['find', 'menus']],
    ),
    scenario: surge(5000, 15_000, 0.98),
    incidentAt: 13, calm: 'Quiet overs. A few orders trickle in.',
    alarm: [
      { who: 'support', text: 'Search shows “no restaurants” for everybody!' },
      { who: 'boss', text: 'The match ends in minutes. This is our whole evening.' },
      { who: 'engineer', text: 'The same searches, again and again, straight to the stores.' },
    ],
    clues: {
      door: 'Nothing unusual at the front door.',
      find: 'Discovery servers have room. They are waiting on what is behind them.',
      search: 'The search index is past its limit, answering the same popular searches repeatedly.',
      menus: 'The menu database is far past its limit, almost all of it reads.',
    },
    culprit: 'search', core: ['find', 'search', 'menus'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'find', answer: true }, { from: 'find', to: 'search', answer: true }, { from: 'find', to: 'menus', answer: true }],
    hints: [
      'Two stores are drowning in the same repeated reads.',
      'Answer popular requests from memory before they reach either store.',
      'Put a Cache after Discovery Service and connect it to both Restaurant Search and Menu Database (or give each its own cache).',
    ],
    cause: 'Everyone searched for the same things at once, and both stores answered every request themselves.',
    lesson: { concept: 'Cache the read path', text: 'One cache in front of what is read over and over can protect several stores at once.' },
  },
  {
    id: 'bookmyshow-tour', company: 'BookMyShow', colour: '#f0475b', sector: 'Event tickets', level: 'Expert',
    title: 'The stadium tour goes on sale',
    brief: 'The world tour everyone waited for opens at noon. Seat maps will not load and bookings die half way.',
    graph: design(
      [['users', 'users', 'Users', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1], ['booking', 'appService', 'Booking Service', 2, 1, service(3)],
        ['seats', 'sqlDb', 'Seat Database', 3, 1]],
      [['users', 'lb'], ['lb', 'booking'], ['booking', 'seats']],
    ),
    scenario: surge(2000, 10_000, 0.95),
    incidentAt: 13, calm: 'The waiting crowd refreshes. Sale opens at noon.',
    alarm: [
      { who: 'boss', text: 'The sale opened and we are a meme already!' },
      { who: 'support', text: 'Fans say seats vanish and payments hang.' },
      { who: 'engineer', text: 'Full servers in front, and a database behind them that cannot cope either.' },
    ],
    clues: {
      lb: 'The load balancer has room.',
      booking: 'Three booking servers, completely full, with autoscaling off.',
      seats: 'One database takes every seat-map read and every booking write. Copies share reads only.',
    },
    culprit: 'booking', core: ['booking', 'seats'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'booking', answer: true }, { from: 'booking', to: 'seats', answer: true }],
    hints: [
      'Fixing the first full part will only move the trouble to the next one.',
      'Add booking servers. Then take seat-map reads off the database; extra copies alone are not enough.',
      'Raise Booking Service to about 8 copies, put a Cache in front of Seat Database, and give the database 2 copies.',
    ],
    cause: 'A crowd five times normal met too few servers, and behind them one database did all the reading and writing.',
    lesson: { concept: 'Fix the whole path', text: 'Removing one bottleneck reveals the next. Follow the request all the way down.' },
  },
  {
    id: 'razorpay-bank', company: 'Razorpay', colour: '#3395ff', sector: 'Payment gateway', level: 'Hard',
    title: 'A partner bank goes dark',
    brief: 'Payments through Partner Bank A are failing. You signed a second bank last month, but it is not wired in.',
    graph: design(
      [['users', 'users', 'Merchants', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1], ['pay', 'appService', 'Payment Service', 2, 1, service(5)],
        ['banka', 'paymentGateway', 'Partner Bank A', 3, 0, outside(600)], ['ledger', 'sqlDb', 'Ledger', 3, 1, { instances: 2 }], ['bankb', 'paymentGateway', 'Partner Bank B', 3, 2, outside(600)]],
      [['users', 'door'], ['door', 'pay'], ['pay', 'banka'], ['pay', 'ledger']],
    ),
    scenario: surge(3000, 3000, 0.7, [{ atSecond: 13, type: 'kill', nodeId: 'banka' }]),
    incidentAt: 13, calm: 'Payments are flowing through Partner Bank A.',
    alarm: [
      { who: 'support', text: 'Merchants say checkouts are failing!' },
      { who: 'boss', text: 'We promise 99.9%. What do I tell the merchants?' },
      { who: 'engineer', text: 'Bank A is not answering. We have a second bank sitting idle.' },
    ],
    clues: {
      door: 'The gateway is fine.',
      pay: 'The payment service is healthy, but every call to Bank A comes back empty.',
      banka: 'Partner Bank A is down. You cannot restart someone else’s bank.',
      ledger: 'The ledger is calm.',
      bankb: 'Partner Bank B is signed and ready. Nothing is connected to it.',
    },
    culprit: 'banka', core: ['pay', 'ledger', 'banka', 'bankb'], external: ['banka', 'bankb'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'pay', answer: true }, { from: 'pay', to: 'ledger', answer: true }, { from: 'pay', to: 'banka', answer: true }],
    hints: [
      'Connecting the second bank directly still sends some payments to the dead one.',
      'Something that checks health can stop sending to a bank that is down, and use it again when it returns.',
      'Put a Load Balancer between Payment Service and the banks: Service to balancer, balancer to Bank A and to Bank B.',
    ],
    cause: 'One partner bank went down and there was no automatic way around it.',
    lesson: { concept: 'Failover with health checks', text: 'A spare only helps if something notices the failure and routes around it by itself.' },
  },
  {
    id: 'paytm-hotkey', company: 'Paytm', colour: '#00baf2', sector: 'Payments', level: 'Hard',
    title: 'One merchant, a million scans',
    brief: 'A stadium food stall’s QR code is being scanned by everyone. Wallet balances stop loading across the app.',
    graph: design(
      [['users', 'users', 'Users', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1], ['wallet', 'appService', 'Wallet Service', 2, 1, service(4)],
        ['store', 'nosqlDb', 'Wallet Store', 3, 1, { instances: 3, kindConfig: { skew: 0.8 } }]],
      [['users', 'door'], ['door', 'wallet'], ['wallet', 'store']],
    ),
    scenario: surge(4000, 14_000, 0.95),
    incidentAt: 13, calm: 'Scans and payments are normal.',
    alarm: [
      { who: 'support', text: 'Nobody can see their balance, not just at the stadium!' },
      { who: 'boss', text: 'You said the store scales by adding machines. Add machines!' },
      { who: 'engineer', text: 'One partition is taking most of the traffic. More machines will not share it.' },
    ],
    clues: {
      door: 'The front door is fine.',
      wallet: 'The wallet servers are full.',
      store: 'One partition holds the popular merchant and takes four requests in five. The other copies are idle.',
    },
    culprit: 'store', core: ['wallet', 'store'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'wallet', answer: true }, { from: 'wallet', to: 'store', answer: true }],
    hints: [
      'Look at how the load is spread inside the store before buying more of it.',
      'The same few records are read over and over. Serve them from memory, and give the service more room.',
      'Put a Cache between Wallet Service and Wallet Store, and raise Wallet Service to about 10 copies.',
    ],
    cause: 'One very popular record put almost all the reads on a single partition.',
    lesson: { concept: 'Hot partition', text: 'Adding machines does not help when everyone wants the same record. Cache it.' },
  },
  {
    id: 'phonepe-diwali', company: 'PhonePe', colour: '#9b6be0', sector: 'Payments', level: 'Hard',
    title: 'Diwali, and the door is shut',
    brief: 'Festive UPI payments are being turned away with “try again later”, though the database is bored.',
    graph: design(
      [['users', 'users', 'Users', 0, 1], ['limit', 'rateLimiter', 'Rate Limiter', 1, 1, { kindConfig: { limitPerSecond: 600 } }], ['door', 'gateway', 'API Gateway', 2, 1],
        ['upi', 'appService', 'UPI Service', 3, 1, service(3)], ['switch', 'paymentGateway', 'NPCI Switch', 4, 0, outside(3000)], ['ledger', 'nosqlDb', 'Ledger', 4, 2]],
      [['users', 'limit'], ['limit', 'door'], ['door', 'upi'], ['upi', 'switch'], ['upi', 'ledger']],
    ),
    scenario: surge(2500, 9000, 0.4),
    incidentAt: 13, calm: 'An ordinary evening of payments.',
    alarm: [
      { who: 'support', text: '“Payment failed, try later” on every other phone!' },
      { who: 'boss', text: 'It is Diwali. Shops are queuing. Fix it.' },
      { who: 'engineer', text: 'We are refusing people ourselves. Check what is behind the door before opening it.' },
    ],
    clues: {
      limit: 'The limiter allows 600 requests a second. Far more than that are arriving.',
      door: 'The gateway only sees what the limiter lets in.',
      upi: 'Three UPI servers, sized for a normal day. Autoscaling is off.',
      switch: 'The national switch has plenty of room.',
      ledger: 'The ledger is relaxed.',
    },
    culprit: 'limit', core: ['upi', 'switch', 'ledger'], external: ['switch'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'upi', answer: true }, { from: 'upi', to: 'ledger', answer: true }, { from: 'upi', to: 'switch', answer: true }],
    hints: [
      'Something of yours is rejecting requests on purpose.',
      'Raise the limit, but whatever gets through must have somewhere to go.',
      'Set the Rate Limiter to 3,000 a second (or remove it) and raise UPI Service to about 8 copies.',
    ],
    cause: 'A limit set for a normal day rejected the festival, and the servers behind it were just as small.',
    lesson: { concept: 'Rate limits must follow capacity', text: 'A limiter protects what is behind it. Raise both together before a known rush.' },
  },
  {
    id: 'uber-midnight', company: 'Uber', colour: '#cfd3da', sector: 'Ride hailing', level: 'Hard',
    title: 'Midnight surge, drivers vanish',
    brief: 'Every driver downtown is sending their position, and the map shows empty streets.',
    graph: design(
      [['users', 'users', 'Driver Apps', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1], ['loc', 'appService', 'Location Service', 2, 1, service(5)],
        ['geo', 'nosqlDb', 'Location Store', 3, 1, { instances: 3, kindConfig: { skew: 0.7 } }]],
      [['users', 'lb'], ['lb', 'loc'], ['loc', 'geo']],
    ),
    scenario: surge(5000, 14_000, 0.05),
    incidentAt: 13, calm: 'Cars are moving on the map.',
    alarm: [
      { who: 'support', text: 'Riders see no cars. Drivers see no riders.' },
      { who: 'boss', text: 'Surge night, and the map is blank. How?' },
      { who: 'engineer', text: 'It is nearly all writes, and most land on the downtown partition.' },
    ],
    clues: {
      lb: 'The load balancer is fine.',
      loc: 'Location servers are full.',
      geo: 'The downtown partition takes most writes. A cache cannot take a write, and more copies barely help.',
    },
    culprit: 'geo', core: ['loc', 'geo'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'loc', answer: true }, { from: 'loc', to: 'geo', answer: false }],
    hints: [
      'These are writes. A cache will not help with them.',
      'A position can be saved a moment later. Hold the writes and let the store take them at its own pace.',
      'Put a Queue between Location Service and Location Store, and raise Location Service to about 10 copies.',
    ],
    cause: 'A burst of location writes piled onto one partition, and the servers in front were too few.',
    lesson: { concept: 'Buffer write bursts', text: 'Writes that can wait belong in a queue, which smooths a spike the store cannot take.' },
  },
  {
    id: 'netflix-premiere', company: 'Netflix', colour: '#e50914', sector: 'Streaming', level: 'Hard',
    title: 'The season premiere',
    brief: 'A new season drops and the whole world presses play in the same minute.',
    graph: design(
      [['users', 'users', 'Viewers', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1], ['api', 'webServer', 'Playback Service', 2, 1, service(6)],
        ['video', 'objectStore', 'Video Storage', 3, 0, { instances: 3 }], ['profile', 'sqlDb', 'Profile Database', 3, 2]],
      [['users', 'lb'], ['lb', 'api'], ['api', 'video'], ['api', 'profile']],
    ),
    scenario: surge(8000, 60_000, 0.99),
    incidentAt: 13, calm: 'People are browsing, waiting for the release.',
    alarm: [
      { who: 'support', text: 'Endless loading circles, worldwide!' },
      { who: 'boss', text: 'We advertised this for a month. Play the episode!' },
      { who: 'engineer', text: 'Our own servers are sending every second of video. They should not be.' },
    ],
    clues: {
      lb: 'The load balancer is busy but coping.',
      api: 'Playback servers are swamped with requests for the same video files.',
      video: 'Storage is being asked for the same files millions of times.',
      profile: 'The profile database is over its limit too.',
    },
    culprit: 'api', core: ['api', 'video', 'profile'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'api', answer: true }, { from: 'api', to: 'video', answer: true }, { from: 'api', to: 'profile', answer: true }],
    hints: [
      'Even twenty servers cannot send all this video. Stop it reaching them.',
      'Serve the video from places close to viewers. Then look at the database that is still struggling.',
      'Put a CDN between Viewers and Load Balancer, and give Profile Database 3 copies or a cache.',
    ],
    cause: 'Every viewer fetched the same files from the origin, and the profile database could not keep up either.',
    lesson: { concept: 'Content delivery network', text: 'Identical files for millions of people belong at the edge, not on your servers.' },
  },
  {
    id: 'flipkart-sale', company: 'Flipkart', colour: '#4c8dff', sector: 'E-commerce', level: 'Expert',
    title: 'Big Billion Days, midnight',
    brief: 'The sale opens. Product pages crawl, carts empty themselves and the payment provider is wheezing.',
    graph: design(
      [['users', 'users', 'Shoppers', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1], ['shop', 'appService', 'Shop Service', 2, 1, service(5)],
        ['catalog', 'sqlDb', 'Product Catalog', 3, 0], ['checkout', 'appService', 'Checkout Service', 3, 2, service(3)],
        ['pay', 'paymentGateway', 'Payment Provider', 4, 1, outside(600)], ['orders', 'nosqlDb', 'Order Store', 4, 3]],
      [['users', 'lb'], ['lb', 'shop'], ['shop', 'catalog', 3], ['shop', 'checkout', 2], ['checkout', 'pay'], ['checkout', 'orders']],
    ),
    scenario: surge(4000, 16_000, 0.95, [{ atSecond: 13, type: 'slow', nodeId: 'pay', factor: 4 }]),
    incidentAt: 13, calm: 'Shoppers are filling wishlists.',
    alarm: [
      { who: 'support', text: 'Carts are failing and people paid for nothing!' },
      { who: 'boss', text: 'Every minute of this sale is crores. Status!' },
      { who: 'engineer', text: 'Three separate fires. Take them one at a time, or all in one rollout.' },
    ],
    clues: {
      lb: 'The load balancer is coping.',
      shop: 'Shop servers are completely full.',
      catalog: 'The catalog database is answering the same product pages again and again.',
      checkout: 'Checkout waits on the provider, and will need more room as traffic gets through.',
      pay: 'The payment provider is four times slower. You cannot change it.',
      orders: 'The order store is fine.',
    },
    culprit: 'shop', core: ['shop', 'catalog', 'checkout', 'pay', 'orders'], external: ['pay'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'shop', answer: true }, { from: 'shop', to: 'catalog', answer: true }, { from: 'shop', to: 'checkout', answer: true }, { from: 'checkout', to: 'orders', answer: true }, { from: 'checkout', to: 'pay', answer: false }],
    hints: [
      'Count the fires: your servers, a database, and someone else’s system.',
      'Cache the product pages, queue the slow provider, and give both of your services more servers.',
      'Shop Service about 14 copies, Checkout about 8, a Cache before Product Catalog, and a Queue before Payment Provider.',
    ],
    cause: 'The sale exposed three limits at once: servers, repeated database reads and a slow outside provider.',
    lesson: { concept: 'Several bottlenecks at once', text: 'Big events break more than one thing. Scale what you own, cache what repeats, queue what you cannot control.' },
  },
  {
    id: 'zerodha-bell', company: 'Zerodha', colour: '#5b9bd9', sector: 'Stock broking', level: 'Expert',
    title: '9:15, the opening bell',
    brief: 'Markets open with a crash. Orders bounce and portfolios will not load.',
    graph: design(
      [['users', 'users', 'Traders', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1], ['orders', 'appService', 'Order Service', 2, 0, service(4)],
        ['pending', 'queue', 'Order Queue', 3, 0, { queueLimit: 1500 }], ['sender', 'worker', 'Order Sender', 4, 0, { instances: 2, minInstances: 2, autoscaling: fixed() }],
        ['exchange', 'paymentGateway', 'Stock Exchange', 5, 0, outside(5000)], ['folio', 'appService', 'Portfolio Service', 2, 2, service(4)], ['holdings', 'sqlDb', 'Holdings Database', 3, 2]],
      [['users', 'door'], ['door', 'orders'], ['orders', 'pending'], ['pending', 'sender'], ['sender', 'exchange'], ['door', 'folio'], ['folio', 'holdings']],
    ),
    scenario: surge(1500, 9000, 0.95),
    incidentAt: 13, calm: 'Pre-market. Traders are sipping chai.',
    alarm: [
      { who: 'support', text: 'Orders are rejected and the P&L page is blank!' },
      { who: 'boss', text: 'Every second someone loses money and blames us.' },
      { who: 'engineer', text: 'The order queue is overflowing, and that is only half of it.' },
    ],
    clues: {
      door: 'The gateway is fine.',
      orders: 'Order servers are healthy, but what they hand over has nowhere to wait.',
      pending: 'The queue is full and turning orders away. An order stuck waiting is as bad as a lost one.',
      sender: 'Only two senders drain the queue. They are flat out.',
      exchange: 'The exchange has lots of room.',
      folio: 'Portfolio servers are waiting on their database.',
      holdings: 'The holdings database is well past its limit, mostly reads.',
    },
    culprit: 'sender', core: ['orders', 'sender', 'exchange', 'folio', 'holdings'], external: ['exchange'], coldWarmup: 10, noBacklog: true,
    needs: [{ from: 'users', to: 'orders', answer: true }, { from: 'users', to: 'folio', answer: true }, { from: 'folio', to: 'holdings', answer: true }, { from: 'orders', to: 'exchange', answer: false }],
    hints: [
      'Two unrelated problems: one on the order path, one on the portfolio path.',
      'A queue only helps if it is drained as fast as it fills. Then relieve the database.',
      'Raise Order Sender to about 10 copies, and put a Cache before Holdings Database (or give it 3 copies).',
    ],
    cause: 'Orders arrived far faster than two senders could drain them, while portfolio reads buried one database.',
    lesson: { concept: 'Size the consumers', text: 'A queue hides a slow consumer only until it is full. Scale what drains it.' },
  },
];
