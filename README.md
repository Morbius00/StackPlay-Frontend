# Stackplay frontend

Draw a system, send it traffic, and see which part gives way first and why.
Vite, React and TypeScript. The simulation runs entirely in the browser.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

In a second terminal, start the backend from the `StackPlay-Backend` folder:

```bash
npm install
npm run dev          # http://localhost:4000
```

The dev server forwards `/api` to port 4000. The frontend also works without
the backend: presets, the playground and saving on this device all still work.
Accounts, sharing and the coach need the backend.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Simulation engine tests |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Put it online for free

1. Deploy the backend first (see its README).
2. Import this folder into Vercel or Cloudflare Pages. Build command `npm run build`, output folder `dist`.
3. Set `VITE_API_URL` to the backend address, without `/api/v1`, for example `https://stackplay-api.onrender.com`.
4. In the backend settings, allow your frontend address as an origin.
5. Turn on the single-page-app fallback so every path serves `index.html`
   (for Vercel this is already set in `vercel.json`).

## Documents

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit together
- [docs/MODULES.md](docs/MODULES.md): what each file does
- [docs/DECISIONS.md](docs/DECISIONS.md): choices made, differences from the plan, what is not built
