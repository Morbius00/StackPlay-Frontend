/*! Copyright (c) 2026 Raj Saha. All rights reserved.
 *  StackPlay Crisis mode. NOT open source and NOT covered by the AGPL. See LICENSE-CRISIS.md.
 *  SPDX-License-Identifier: LicenseRef-StackPlay-Crisis */
/**
 * The incidents. Companies and people are made up. Each one is a design and a
 * scenario for the simulation engine, so a fix works only if the numbers recover.
 */
import type { Graph } from '../../shared/graph';
import { emptyGraph } from '../../shared/graph';
import type { ScenarioConfig } from '../../shared/scenario';
import { extend, type EdgeSpec, type NodeSpec } from '../presets/presets';
import { COMPANY_CASES } from './companyCases';

export type Who = 'boss' | 'support' | 'engineer';

export interface CrisisCase {
  id: string;
  company: string;
  sector: string;
  /** A colour that tells the company apart on the list. */
  colour: string;
  title: string;
  brief: string;
  level: 'Easy' | 'Medium' | 'Hard' | 'Expert';
  /** The guided first incident: it cannot be lost and does not count towards a rank. */
  training?: boolean;
  graph: Graph;
  scenario: ScenarioConfig;
  /** When things start to go wrong. */
  incidentAt: number;
  /** Who is shouting, and what. */
  alarm: { who: Who; text: string }[];
  calm: string;
  /** What someone sees on looking closely at a part. */
  clues: Record<string, string>;
  /** The part where the trouble starts. */
  culprit: string;
  /** Parts the business cannot do without, so they cannot be removed. */
  core: string[];
  /** Run by somebody else: it can be rewired, never changed. */
  external?: string[];
  /**
   * What must still be connected after a change. `answer` means someone is
   * waiting for the reply, so a queue cannot stand in between.
   */
  needs: { from: string; to: string; answer: boolean }[];
  /** Set where waiting work is as bad as failed work: a queue that keeps growing is not a fix. */
  noBacklog?: boolean;
  /** How long a brand new or emptied cache takes to fill by itself. */
  coldWarmup: number;
  /** Stacky's help, from a nudge to nearly the answer. */
  hints: [string, string, string];
  cause: string;
  lesson: { concept: string; text: string };
}

const design = (nodes: NodeSpec[], edges: EdgeSpec[]) => extend(emptyGraph(), nodes, edges);

const run = (users: number, extra: { points?: [number, number][]; failures?: ScenarioConfig['failures']; readRatio?: number } = {}): ScenarioConfig => ({
  seed: 7,
  failures: extra.failures ?? [],
  traffic: {
    kind: extra.points ? 'custom' : 'steady', durationSeconds: 240, peakUsers: users, requestsPerUserPerSec: 0.2,
    readRatio: extra.readRatio ?? 0.8,
    ...(extra.points ? { points: extra.points.map(([t, u]) => ({ t, users: u })) } : {}),
  },
});

/** Gentle first incidents, at companies that do not exist. */
export const WARMUPS: CrisisCase[] = [
  {
    id: 'dinner-rush', colour: '#4fc08d', company: 'TiffinGo', sector: 'Food delivery', title: 'The dinner rush meltdown', level: 'Easy',
    brief: 'It is 8 pm on a Friday. Menus stopped loading and hungry people are giving up.',
    graph: design(
      [
        ['users', 'users', 'Users', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1],
        ['menu', 'appService', 'Menu Service', 2, 1, { instances: 4, minInstances: 4 }],
        ['cache', 'cache', 'Menu Cache', 3, 1, { kindConfig: { hitRate: 0.85, warmupSeconds: 900 } }],
        ['db', 'sqlDb', 'Menu Database', 4, 1],
      ],
      [['users', 'door'], ['door', 'menu'], ['menu', 'cache'], ['cache', 'db']],
    ),
    scenario: run(4000, { readRatio: 0.95, failures: [{ atSecond: 12, type: 'cacheWipe', nodeId: 'cache' }] }),
    incidentAt: 12,
    calm: 'Orders are flowing. Friday dinner looks good.',
    alarm: [
      { who: 'support', text: 'Phones are ringing! Customers say menus will not open.' },
      { who: 'boss', text: 'We lose money every second. What happened?' },
      { who: 'engineer', text: 'A deploy just restarted the menu cache. Check what that did.' },
    ],
    clues: {
      door: 'The front door is fine. It is passing everything on.',
      menu: 'The servers are healthy. They spend their time waiting for answers.',
      cache: 'The cache is running but empty. It was flushed, so almost every read misses.',
      db: 'The database is getting several times its usual reads. It cannot keep up.',
    },
    culprit: 'cache', core: ['menu', 'db'], coldWarmup: 900,
    needs: [{ from: 'users', to: 'menu', answer: true }, { from: 'menu', to: 'db', answer: true }],
    hints: [
      'Look at each part in the server room. One of them is running, but not doing its job.',
      'The cache is empty, so the database takes every read. Either fill the cache again, or give the database more help with reads.',
      'Open the system, select Menu Cache and switch on “Fill it now”. More copies of the database also work, but cost more.',
    ],
    cause: 'A restart emptied the cache. Every read fell through to one database, which could not carry the load. This is called a cache stampede.',
    lesson: { concept: 'Cache stampede', text: 'A cache hides how small your database is. Warm a cache before it takes traffic.' },
  },
  {
    id: 'salary-day', colour: '#e9b44c', company: 'PaisaBank', sector: 'Banking', title: 'Salary day, payments failing', level: 'Medium',
    brief: 'Everyone got paid today. Transfers are failing and the queue outside the CEO’s door is growing.',
    graph: design(
      [
        ['users', 'users', 'Users', 0, 1], ['door', 'gateway', 'API Gateway', 1, 1],
        ['pay', 'appService', 'Payment Service', 2, 1, { instances: 4, minInstances: 4 }],
        ['ledger', 'sqlDb', 'Ledger Database', 3, 0, { instances: 2 }],
        ['network', 'paymentGateway', 'Bank Network', 3, 2, { capacityPerInstance: 600 }],
      ],
      [['users', 'door'], ['door', 'pay'], ['pay', 'ledger'], ['pay', 'network']],
    ),
    scenario: run(3000, { failures: [{ atSecond: 12, type: 'slow', nodeId: 'network', factor: 5 }] }),
    incidentAt: 12,
    calm: 'Payments are going through. Salary day has started.',
    alarm: [
      { who: 'support', text: 'People say money is stuck. Social media is on fire.' },
      { who: 'boss', text: 'The regulator will call. Why are transfers failing?' },
      { who: 'engineer', text: 'Our servers look fine. Something we depend on is slow.' },
    ],
    clues: {
      door: 'Nothing unusual at the front door.',
      pay: 'The payment service is healthy, but many of its calls never come back.',
      ledger: 'The ledger is calm. It is not the problem.',
      network: 'The bank network is five times slower than usual. You do not run it and cannot add servers to it.',
    },
    culprit: 'network', core: ['pay', 'ledger', 'network'], external: ['network'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'pay', answer: true }, { from: 'pay', to: 'ledger', answer: true }, { from: 'pay', to: 'network', answer: false }],
    hints: [
      'Your own servers are healthy. Find what they are waiting for.',
      'You cannot make the bank faster. Ask whether people need the bank to finish before you answer them.',
      'Open the system and put a Queue on the link between Payment Service and Bank Network.',
    ],
    cause: 'The outside bank network slowed down. Payment requests waited for it directly, so they failed with it.',
    lesson: { concept: 'Decouple with a queue', text: 'When you depend on something you cannot scale, take the request now and do the slow part later.' },
  },
  {
    id: 'ticket-sale', colour: '#d97fa0', company: 'SeatRush', sector: 'Event tickets', title: 'The stadium sale', level: 'Easy',
    brief: 'Tickets for the biggest tour of the year go on sale in a few seconds.',
    graph: design(
      [
        ['users', 'users', 'Users', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1],
        ['booking', 'appService', 'Booking Service', 2, 1, { instances: 2, autoscaling: { enabled: false, scaleUpAt: 0.7, scaleDownAt: 0.3, sustainSeconds: 5, startupSeconds: 10, cooldownSeconds: 8, step: 3 } }],
        ['seats', 'nosqlDb', 'Seat Store', 3, 1, { instances: 3 }],
      ],
      [['users', 'lb'], ['lb', 'booking'], ['booking', 'seats']],
    ),
    scenario: run(9000, { points: [[0, 2000], [10, 2000], [15, 9000], [240, 9000]] }),
    incidentAt: 13,
    calm: 'Fans are refreshing the page. Sale opens soon.',
    alarm: [
      { who: 'boss', text: 'The sale opened and the site is dying!' },
      { who: 'support', text: 'Fans see errors. They say the sale is rigged.' },
      { who: 'engineer', text: 'Traffic jumped several times over. Who is out of room?' },
    ],
    clues: {
      lb: 'The load balancer has plenty of room.',
      booking: 'Only two booking servers, both completely full. Autoscaling is switched off.',
      seats: 'The seat store is comfortable. It gets only what the servers let through.',
    },
    culprit: 'booking', core: ['booking', 'seats'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'booking', answer: true }, { from: 'booking', to: 'seats', answer: true }],
    hints: [
      'Follow the traffic and find the first part that is completely full.',
      'Two booking servers are not enough for this crowd. Capacity can be added by hand, or automatically.',
      'Open the system, select Booking Service and switch on autoscaling.',
    ],
    cause: 'Two servers met a crowd several times their size, and autoscaling was off.',
    lesson: { concept: 'Autoscaling', text: 'Add capacity automatically, or have it ready before a rush you know is coming.' },
  },
  {
    id: 'viral-post', colour: '#7cc4ff', company: 'Chirp', sector: 'Social media', title: 'One post, a million eyes', level: 'Medium',
    brief: 'A famous cricketer just posted. Everyone is opening the app at once.',
    graph: design(
      [
        ['users', 'users', 'Users', 0, 1], ['lb', 'loadBalancer', 'Load Balancer', 1, 1],
        ['feed', 'webServer', 'Feed Service', 2, 1, { instances: 6, minInstances: 6 }],
        ['db', 'sqlDb', 'Post Database', 3, 1],
      ],
      [['users', 'lb'], ['lb', 'feed'], ['feed', 'db']],
    ),
    scenario: run(5000, { points: [[0, 1200], [10, 1200], [15, 5000], [240, 5000]], readRatio: 0.98 }),
    incidentAt: 13,
    calm: 'A quiet afternoon at Chirp.',
    alarm: [
      { who: 'support', text: 'Feeds are blank for everyone!' },
      { who: 'boss', text: 'This is our biggest moment of the year. Fix it.' },
      { who: 'engineer', text: 'Everyone is reading the same post, again and again.' },
    ],
    clues: {
      lb: 'The load balancer is fine.',
      feed: 'The feed servers have room to spare. They are stuck waiting.',
      db: 'One database is answering the same question thousands of times a second.',
    },
    culprit: 'db', core: ['feed', 'db'], coldWarmup: 10,
    needs: [{ from: 'users', to: 'feed', answer: true }, { from: 'feed', to: 'db', answer: true }],
    hints: [
      'Everyone wants the same thing. Which part has to answer every single time?',
      'The database is reading one post over and over. Keep popular data somewhere faster.',
      'Open the system and put a Cache on the link between Feed Service and Post Database.',
    ],
    cause: 'A viral post meant the same data was read over and over, straight from one database.',
    lesson: { concept: 'Cache hot data', text: 'What everyone reads at once should come from memory, not the database.' },
  },
];

/** The guided first incident: one problem, one change. */
export const TRAINING: CrisisCase = {
  id: 'training', colour: '#7cc4ff', company: 'Practice Co', sector: 'Tutorial', level: 'Easy', training: true,
  title: 'Your first day on call',
  brief: 'A small website is about to get busy. We will fix it together.',
  graph: design(
    [['users', 'users', 'Users', 0, 1], ['web', 'webServer', 'Web Server', 1, 1, { instances: 2, minInstances: 2, autoscaling: { enabled: false, scaleUpAt: 0.7, scaleDownAt: 0.3, sustainSeconds: 5, startupSeconds: 8, cooldownSeconds: 8, step: 2 } }], ['db', 'nosqlDb', 'Database', 2, 1]],
    [['users', 'web'], ['web', 'db']],
  ),
  scenario: run(8000, { points: [[0, 2000], [8, 2000], [11, 8000], [240, 8000]] }),
  incidentAt: 9,
  calm: 'All quiet. This is what a healthy system looks like.',
  alarm: [{ who: 'support', text: 'The website is showing errors!' }, { who: 'boss', text: 'Can you sort it out?' }],
  clues: { web: 'Two web servers, completely full. Autoscaling is off.', db: 'The database is comfortable.' },
  culprit: 'web', core: ['web', 'db'], coldWarmup: 10,
  needs: [{ from: 'users', to: 'web', answer: true }, { from: 'web', to: 'db', answer: true }],
  hints: ['Find the red server.', 'It needs more copies.', 'Raise Web Server to 5 copies.'],
  cause: 'More visitors arrived than two servers could handle.',
  lesson: { concept: 'Scale out', text: 'When servers are full, add more of them.' },
};

/** Every incident that counts towards a rank. */
export const CASES: CrisisCase[] = [...COMPANY_CASES, ...WARMUPS];
