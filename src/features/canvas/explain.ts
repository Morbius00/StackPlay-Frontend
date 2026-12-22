/** Every component in everyday words, for people who are new to system design. */
import type { NodeKind } from '../../shared/graph';

export interface Explanation {
  /** One sentence, what it is. */
  what: string;
  /** The same idea in a restaurant or a shop. */
  likeA: string;
  why: string;
  ifItFails: string;
}

export const EXPLAIN: Record<NodeKind, Explanation> = {
  users: {
    what: 'The people using the app. Every tap or page load sends a request.',
    likeA: 'Customers walking into a restaurant.',
    why: 'Everything starts here. More users means more requests for every part behind them.',
    ifItFails: 'With no users there is nothing to do.',
  },
  cdn: {
    what: 'Cached images and files kept in servers close to each user.',
    likeA: 'A local shop that stocks popular items, so you do not drive to the warehouse.',
    why: 'Pages load faster, and your own servers get far fewer requests.',
    ifItFails: 'Images load slowly or not at all.',
  },
  gateway: {
    what: 'The single front door that every API request goes through.',
    likeA: 'A reception desk that checks who you are and points you to the right room.',
    why: 'One place to check logins and limit how fast people can call you.',
    ifItFails: 'Nobody can get in, even if everything behind it is fine.',
  },
  loadBalancer: {
    what: 'Shares incoming requests between several instances of your services.',
    likeA: 'The person at a bank who sends you to whichever counter is free.',
    why: 'No single server gets crushed, and a broken one is skipped.',
    ifItFails: 'Requests have no way to reach the servers behind it.',
  },
  webServer: {
    what: 'A computer that receives web requests and sends back pages or data.',
    likeA: 'A waiter taking your order and bringing the food.',
    why: 'It is what actually answers the user. Add instances to serve more users.',
    ifItFails: 'Pages stop loading.',
  },
  appService: {
    what: 'A program that does one job of your app, such as orders or search.',
    likeA: 'One station in a kitchen: the grill, the salads, the desserts.',
    why: 'Separate jobs can be scaled and fixed without touching the others.',
    ifItFails: 'That one feature stops working.',
  },
  worker: {
    what: 'A program that does slow jobs in the background, taking them from a queue.',
    likeA: 'The person packing delivery orders while the waiters keep serving.',
    why: 'Users do not have to wait for slow work to finish.',
    ifItFails: 'Jobs pile up and get done late.',
  },
  serverless: {
    what: 'Code that runs only when a request arrives. The cloud starts instances for you.',
    likeA: 'Calling a taxi when you need one instead of owning a car.',
    why: 'You pay only when it runs, and it grows by itself.',
    ifItFails: 'The job it does stops. A sudden rush also waits while new instances start.',
  },
  sqlDb: {
    what: 'A database that keeps data in tables, such as users, orders and payments.',
    likeA: 'The account book of a shop. Every sale has to be written down correctly.',
    why: 'It is the permanent record. Saving (writing) is harder work than reading.',
    ifItFails: 'Nothing can be saved or looked up. This is usually the worst thing to lose.',
  },
  nosqlDb: {
    what: 'A database built to spread simple data over many machines.',
    likeA: 'Many filing cabinets, each holding one part of the alphabet.',
    why: 'It handles very large amounts of simple reads and writes.',
    ifItFails: 'The data it holds cannot be read or saved.',
  },
  cache: {
    what: 'Very fast memory that keeps answers people ask for again and again.',
    likeA: 'Keeping the most ordered dish ready on the counter.',
    why: 'Most reads never reach the database, so the database stays relaxed.',
    ifItFails: 'Every read goes to the database, which may not cope.',
  },
  search: {
    what: 'A database made for finding things by words.',
    likeA: 'The index at the back of a book.',
    why: 'Searching a normal database for text is slow.',
    ifItFails: 'The search box stops returning results.',
  },
  objectStore: {
    what: 'Storage for files: photos, videos, documents.',
    likeA: 'A warehouse with a label on every box.',
    why: 'Large files do not belong in a database.',
    ifItFails: 'Photos and files go missing from the app.',
  },
  queue: {
    what: 'A waiting line for jobs that can be done a little later.',
    likeA: 'The row of order slips hanging in a kitchen.',
    why: 'A sudden rush waits in line instead of breaking the next service.',
    ifItFails: 'New jobs are refused and may be lost.',
  },
  stream: {
    what: 'A running list of events that several services can read.',
    likeA: 'A news ticker that anyone can follow at their own speed.',
    why: 'One event, such as "order placed", can start many things.',
    ifItFails: 'Services stop hearing about what happened.',
  },
  notifier: {
    what: 'Sends push messages, SMS and email.',
    likeA: 'The person who calls your name when the order is ready.',
    why: 'Users hear about things without keeping the app open.',
    ifItFails: 'Messages arrive late or never.',
  },
  rateLimiter: {
    what: 'Allows only a set number of requests each second and refuses the rest.',
    likeA: 'A guard letting people into a full hall a few at a time.',
    why: 'Turning some away early is better than everything falling over.',
    ifItFails: 'Requests cannot pass through it.',
  },
  circuitBreaker: {
    what: 'Stops calling a service that keeps failing, then tries again later.',
    likeA: 'A fuse that cuts the power before the wiring burns.',
    why: 'Fast failure is better than thousands of requests stuck waiting.',
    ifItFails: 'Requests cannot pass through it.',
  },
  paymentGateway: {
    what: 'Another company that moves the money when a user pays.',
    likeA: 'The card machine at a shop counter. The bank behind it is not yours.',
    why: 'Handling cards yourself is hard and risky. You cannot add instances of theirs.',
    ifItFails: 'People cannot pay.',
  },
  mapsService: {
    what: 'Another company that gives locations, routes and distances.',
    likeA: 'Asking a local for directions.',
    why: 'Building your own maps is enormous work. They only allow so many questions.',
    ifItFails: 'Delivery times and tracking stop working.',
  },
};
