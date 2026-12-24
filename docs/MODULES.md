# Modules

All paths are under `src/`.

## app/
| File | Purpose |
| --- | --- |
| `main.tsx` | Routes, error screen, session expiry dialog |
| `ui.tsx` | Dialog, name prompt, toasts, server banner, top bar, empty-state drawing |
| `Thumbnail.tsx` | Small map of a design |

## pages/
| File | Route |
| --- | --- |
| `Landing.tsx` | `/` |
| `Explore.tsx` | `/explore` |
| `Studio.tsx` | `/playground?new`, `/a/:id`, `/explore/:slug`, `/s/:slug` |
| `Workspace.tsx` | `/workspace` |
| `Auth.tsx` | `/login`, `/signup` |
| `Docs.tsx` | `/docs` |

## features/canvas/
| File | Purpose |
| --- | --- |
| `store.ts` | The design, selection, undo and redo, zones, locks |
| `Canvas.tsx` | React Flow setup, drag and drop, right-click menu, minimap |
| `NodeView.tsx` | One node: ring, pods, label, tooltip |
| `EdgeView.tsx` | One link; arrows and numbers when motion is reduced |
| `QuickPanel.tsx` | Node settings and failure buttons |
| `Library.tsx` | Component list |
| `Toolbar.tsx` | Run, reset, speed, undo, zoom, display settings |
| `useShortcuts.ts` | Keyboard control |
| `geometry.ts` | Curve maths shared with the beams |
| `catalog.ts` | Names, groups and descriptions of node types |

## features/simulation/
| File | Purpose |
| --- | --- |
| `engine.ts` | The model: traffic, queues, caches, scaling, failures, verdict |
| `traffic.ts` | Traffic shapes and seeded randomness |
| `hints.ts` | Rule-based tips |
| `worker.ts` | Runs the engine off the main thread |
| `store.ts` | Run status, live numbers, history, run controls |
| `types.ts` | Shared shapes |

## features/effects/
| File | Purpose |
| --- | --- |
| `BeamLayer.tsx` | PixiJS particles and sparks |
| `streak.ts` | The shape of one beam: bright core, soft halo, fading tail |
| `MiniSim.tsx` | Small live simulations on the landing page |

## features/panels/
`TrafficPanel`, `MetricsPanel`, `CoachPanel`, `HistoryPanel`, `Timeline`, `charts`.

## features/presets/, features/history/
Preset graphs, scenarios and node defaults (copied from the backend seeds), and
the version difference used on the canvas.

## lib/
| File | Purpose |
| --- | --- |
| `api.ts` | Requests, retries, waking-up and offline states |
| `auth.ts` | Sign in, sign out, session |
| `repo.ts` | Designs, folders, versions and runs, local or remote |
| `save.ts` | Autosave and conflicts |
| `ui.ts`, `toast.ts`, `tween.ts` | Display preferences, messages, number counting |

## shared/ and styles/
`shared/` holds the data schemas, copied from the backend. **If you change one
side, copy it to the other.** `styles/tokens.css` holds every colour; components
should not hard-code them.

## Adding a node type

1. Backend: add it to the catalogue and `shared/graph.ts`, then copy `shared/` here.
2. `features/presets/nodeTypes.ts`: defaults.
3. `features/canvas/catalog.ts`: group and description.
4. `assets/nodes/NodeArt.tsx`: its drawing and family.
5. `features/simulation/engine.ts`: only if it behaves differently.

## Beginner helpers

| File | What it does |
| --- | --- |
| `features/canvas/explain.ts` | Plain-words text for every component |
| `features/canvas/InfoCard.tsx` | The `i` button and the card it opens |
| `features/canvas/Guide.tsx` | The strip under the canvas and the walk-through |
| `features/canvas/tour.ts` | The order of the walk-through steps |
