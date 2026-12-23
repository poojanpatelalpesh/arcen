# ARCEN Architects — Website

Production website for **ARCEN Architects** (Mehsana | Gandhinagar | Ahmedabad | Jamnagar).
The design is the approved preview in [`design-preview/`](design-preview/), kept for reference.

| Layer     | Choice |
|-----------|--------|
| Frontend  | React 18 + TypeScript + Vite · Three.js (hero) · GSAP + ScrollTrigger · Lenis smooth scroll · self-hosted Sansation |
| Backend   | Node.js + Express (TypeScript) · helmet (CSP) · compression · rate limiting · zod validation |
| Database  | SQLite (`better-sqlite3`), file at `server/data/arcen.db`. Created, migrated and seeded on first start |
| Shared    | `shared/` holds the types, the approved copy and the enquiry schema. Client and server use the same validation |

## Run it

Needs Node.js 20.12 or newer.

```bash
npm install          # once
npm run dev          # development: site http://localhost:5173 (hot reload), API :4000
npm run build        # production build (client → client/dist, server → server/dist)
npm start            # production: site + API on http://localhost:4000
```

Optional: copy `.env.example` to `.env` to change the port, database path or admin token.

## Project layout

```
client/            React app
  public/seq/      149-frame logo revolve (brand-coloured WebP, from "Sequence 01_1.mp4")
  src/lib/         PlanScene.ts (3D hero) · motion.ts (single animation clock) · frames.ts · iso.ts · api.ts
  src/components/  Intro, Nav, Hero, Meaning, Services, Work, People, Presence, Contact, Footer
  src/styles/      global.css (brand tokens from the Brand Guide Sheet)
server/
  src/db/          migrations.ts · seed.ts · repo.ts (the only file with SQL)
  src/routes/      api.ts
shared/src/        types · approved content · enquiry schema
design-preview/    approved static design (reference only)
```

## API

| Method | Path | Notes |
|--------|------|-------|
| GET  | `/api/health` | liveness |
| GET  | `/api/content` | services, projects, team, studios, sectors (from the database) |
| POST | `/api/enquiries` | contact form. Validated, honeypot-protected, 5 requests per 10 min per IP |
| GET  | `/api/admin/enquiries?limit=50&offset=0` | needs `Authorization: Bearer <ADMIN_TOKEN>`. Disabled when `ADMIN_TOKEN` is empty |

## Editing content

The first start seeds the approved copy. After that the database is the source of truth.
Any SQLite tool can edit it, for example [DB Browser for SQLite](https://sqlitebrowser.org/):

- **Projects:** add rows to `projects`. Set `image_url` (for example `/img/projects/p01.webp`, placed in `client/public/img/projects/`) and `is_placeholder = 0` to replace the drawn placeholder with photography.
- **Team:** `team_members`. `is_visible = 0` hides a profile; this is the "future team, hidden at launch" option.
- **Studio addresses / Google Maps links:** the `studios` table (`address`, `maps_url`).
- **Enquiries:** stored in `enquiries`, with status `new | contacted | closed | spam`.

## Smoothness: how the motion is built

- **One clock.** Lenis, ScrollTrigger, the WebGL hero and the logo sequence all run on `gsap.ticker`: one `requestAnimationFrame` per frame, with no competing animation loops.
- **Frame-rate-independent easing.** Scroll and pointer follow use exponential damping, so motion feels the same at 60, 120 and 144 Hz.
- **Render on demand.** The 3D hero draws only while something moves. The shadow map re-renders only when the model changes.
- **Adaptive resolution.** If a device sustains under about 45 fps, the hero lowers its pixel ratio in steps.
- **Pre-decoded frames.** The logo frames are decoded to `ImageBitmap` up front, so the 3-second revolve never stutters.
- **No backdrop blur over animated layers** (the nav and stage list use near-opaque fills instead).
- `prefers-reduced-motion` is respected.

## Preview on GitHub Pages

Every push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml). It publishes a **static preview** to
`https://<github-user>.github.io/arcen/` for client review: the full front end (intro, 3D hero, every section) with the approved copy.
GitHub Pages cannot run Node, so the enquiry form shows a "preview — not connected yet" note instead of submitting.
The full production site (API, database, working form) is the Node deployment below.

To build the preview locally: `VITE_BASE=/arcen/ VITE_STATIC=1 npm run build -w client`.

## Deploying

Any Node host with a persistent disk works (a VPS, Render, Railway or Fly.io).
Run `npm ci && npm run build`, then `NODE_ENV=production npm start` behind nginx or the platform's HTTPS proxy.
Set `TRUST_PROXY=1` so rate limiting sees real client IPs, and back up `server/data/arcen.db`.
To move to PostgreSQL later, swap `server/src/db/index.ts` and `repo.ts`; nothing else touches SQL.
