# Frontend architecture

## Index

1. The big picture
2. One run, step by step
3. Drawing layers
4. Saving
5. Accounts

## 1. The big picture

```
 pages ──► canvas store (the design) ──► worker (the engine)
                     │                          │
                     ▼                          ▼
              React Flow nodes ◄── simulation store (live numbers)
              PixiJS beams     ◄──┘
                     │
              repo ──┴──► IndexedDB (guests)  or  backend API (signed in)
```

Three rules keep it simple:

- **The canvas store is the only copy of the design.** Everything else reads it.
- **The engine knows nothing about the screen.** It is plain TypeScript and runs in a Web Worker.
- **The effects only read.** Beams, rings and charts never change the simulation.

## 2. One run, step by step

1. `Run` sends the design, traffic and seed to the worker.
2. The worker advances the engine in 0.1 s steps, ten steps per simulated second at 1x.
3. About 30 times a second it posts a snapshot: metrics for each node and link.
4. The simulation store keeps the latest snapshot and one history point per simulated second.
5. Nodes, beams, the timeline and the panels redraw from that.
6. At the end the worker posts a summary and hints. The Coach tab opens and, for your own designs, the run is saved.

The same design, traffic and seed always give the same result. Clicking the
timeline replays the run from the start up to that moment, including anything
you killed or slowed by hand.

## 3. Drawing layers

Bottom to top: dot grid, PixiJS beam canvas, React Flow lines, React Flow
nodes, vignette and grain, toolbar and pop-ups.

The beam layer copies React Flow's curve formula (`features/canvas/geometry.ts`)
and camera position, so particles sit on the lines. If you change the edge type,
change that file too.

## 4. Saving

- Designs that live only in this browser are written to IndexedDB within a second.
- Server designs send each change over a WebSocket as it happens, and the server writes it about a second later.
- Changes the server has not confirmed are kept in IndexedDB and sent on reconnect or the next open. If the server has moved on by then, they are saved as a separate design.

## 5. Accounts

Only exploring and running the presets works without signing in. The
playground, saved designs, share links and the workspace are wrapped in
`app/RequireAuth.tsx`, and the API enforces the same rule.

Server designs are saved and shared live by `lib/live.ts`. The browser store in
`lib/repo.ts` (ids beginning `local-`) remains for work made before sign-in was
required: it is offered for import into "Imported from guest" at sign-in.

The token is kept in `localStorage`. It is simple and free, but any script
running on the page could read it, so avoid adding third-party scripts.
