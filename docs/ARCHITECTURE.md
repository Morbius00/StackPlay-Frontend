# Frontend architecture

## Index

1. The big picture
2. One run, step by step
3. Drawing layers
4. Saving
5. Guests and accounts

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

- Every change is written to IndexedDB within a second.
- Signed in, the server draft is updated every 10 seconds, with a revision number.
- If the server has a newer revision, a dialog offers **Reload** or **Save as copy**.
- Closing the tab with unsent changes is safe: they are sent on the next open.

## 5. Guests and accounts

`lib/repo.ts` has one set of functions with two homes. Ids beginning `local-`
live in the browser; everything else lives on the server. After signing up,
guest designs can be imported into a folder called "Imported from guest".

The token is kept in `localStorage`. It is simple and free, but any script
running on the page could read it, so avoid adding third-party scripts.
