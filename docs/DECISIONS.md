# Decisions, differences and gaps

## Differences from the planning documents

| Plan | Built | Why |
| --- | --- | --- |
| Beam canvas above the lines | Under React Flow | Nodes stay crisp above the light, and dragging keeps working |
| Framer Motion | CSS transitions | The motions needed are simple |
| TanStack Query | A small API client | Few screens fetch data |
| uPlot or Recharts | Hand-drawn SVG | One line and a threshold did not need a library |
| Zod checks on responses | Stored graphs are checked; other responses are trusted | Both sides are ours |
| Presets fetched with a bundled fallback | Always bundled | They work with the server asleep. Editing presets on the server does not change the app |
| Email and Google sign in | Email only | The backend has no Google sign in |
| "Autoscaler group", "SMS and Email provider" in the library | Left out | Neither is in the backend catalogue or engine spec |
| Landing clips use the PixiJS layer | 2D canvas with the real engine | Several small simulations need their own state |

## Engine choices

- Reads and writes travel separately, so a cache only absorbs reads.
- The database connection pool setting is not modelled.
- Retries only add load.
- A loop loses a sixth of its traffic each pass, in place of a 12-hop limit.
- p95 latency is estimated as 1.6 times the traffic-weighted average path.

## Design document items simplified

- The rule that lowers halo strength when over 20% of the screen glows is not built. Particle numbers drop when the frame rate falls.
- A removed pod disappears at once instead of fading.
- The compare view is a small table, without the thin delta line.
- Version difference compares a version with the current design, not any two versions.
- Panels collapse with a tab on the canvas edge.

## Not built

- Google sign in, password reset, email verification.
- Account page (export and delete account exist in the backend).
- Managing several coach conversations: each visit starts a new one.
- Editing your own scenarios, and dragging edge weights.
- Analytics, and browser tests inside the repository.
- Building on phones. Phones can view and run.

## Not verified

- Real AI answers (tested with no key, so the rule-based fallback).
- Frame rate on real hardware. Tests used software rendering.
- Safari and Firefox.
- A live deployment.

## Changes after first use (22 Dec 2026)

Raj tried the app and found some buttons seemed dead, the request effect hard to follow, and no way to learn what a component is. These override the design system where they differ.

| Design system says | Now | Why |
| --- | --- | --- |
| Beams coloured by health (mint, then amber, then red) | Beams coloured by direction: blue request, green reply, red failed. Health shows on the node rings and lines. Dots and rings were tried; Raj preferred the beams | A beginner has to tell going from coming at a glance |
| Bone lines in charts and timeline; bone selection marks | Request blue for traffic, red for failures, cyan for reply time, each with a flat wash; ice blue for selected chips, tabs and sliders | More colour that still means something. Component boxes and icons are unchanged, as Raj asked |
| Quick panel opens next to the node | Docks on the canvas side away from the node | Next to the node it could open under the toolbar, out of reach |
| Round 36 px play button | Button that says Run, Pause or Resume | Plainer |

Also added: an `i` button on every component, a plain-language strip under the canvas with a legend and "Fix everything", a step by step "How it works", and a starter example on an empty canvas.

Restore pressed by hand brings a component back in about 3 seconds. Failures that heal by themselves inside a scenario still take the component's full start-up time.

Tried and rejected: tinting each component box and icon by family. Raj found it looked generic, so boxes and icons stay neutral and only health rings colour them.

Button and label wording uses standard infrastructure terms (Terminate, Inject latency, Scale up, Flush cache, instances, utilisation, latency p95). The plain explanations stay in the `i` card.

Landing page (23 Dec 2026): replaces the design system's section 8 layout. The hero is centred with a self running diagram and no controls (a control panel was tried and Raj found it too much), the live number strip was dropped, and the company strip became filterable cards. Added: a workflow player, a component explorer, concept links, FAQ. Files are in `src/pages/landing/`.

Hero background (23 Dec 2026): Raj asked for React Bits "Gradient ASCII" with its Atmosphere preset. It is a deliberate exception to "colour only as signal", used on the landing hero only. The component is copied unchanged into `src/features/effects/GradientASCII.tsx` with its licence (MIT + Commons Clause: fine inside an app, not to be sold or redistributed as a component). The headline block is centred in the first screen and the glow is half the screen height, so the diagram starts after a scroll.
