# AGENTS.md

Statically exported Next.js site (Pages Router) that analyses OpenStreetMap bicycle parking in Karlsruhe and its surrounding municipalities. Code and docs are in English, the UI is in German.

Module details and design rationale live in code comments. This file covers what spans modules or is easy to break.

## Commands

- `npm run dev`: http://localhost:3000/bike-parking-karlsruhe/
- `npm run lint`: Biome lint and format check on `src/`, `scripts/` and `next.config.mjs`; warnings fail
- `npm run lint:fix`: apply safe lint fixes and formatting
- `npm run build`: type-check and export to `out/`
- `node scripts/fetch-osm-data.mjs`: refresh `data/*.geojson` from Overpass and Wikidata

There are no tests. Run lint and build before finishing a code change.

`dev` and `build` add a row to `osm-history.json` when the current month has none, or update today's row. CI records these, so leave that file out of unrelated commits.

Both scripts set `NODE_TLS_REJECT_UNAUTHORIZED=0` because Node rejects the city WFS certificate.

## Data flow

1. `scripts/fetch-osm-data.mjs` writes parking points and boundaries to `data/` (committed).
2. `getOsmData()` in [osmDataCache.ts](src/lib/osmDataCache.ts) parses them once per process, using [src/lib/osm/](src/lib/osm/).
3. `getStaticProps` computes page data and writes the map files to `public/data/` (gitignored). There is no runtime backend.

The city's WFS dataset is used only for the comparison on `/vergleich`.

[The deploy workflow](.github/workflows/deploy-nextjs.yml) runs on pushes to `main`, monthly, and on demand. Keep its order: fetch, build, commit data. The build writes the history row that gets committed. Pushes don't commit data, which avoids a trigger loop.

## Data rules

- The study area is Stadt Karlsruhe plus Landkreis Karlsruhe. In German UI text, call the surrounding area "Umland", never "Landkreis".
- If the study area or access filter changes, update the fetch script, `parseOsmBikeParking` and `scripts/backfill-history.mjs` together, then run `node scripts/backfill-history.mjs --force`. Otherwise the `/progress` chart gets a jump. The backfill never replaces rows with `source: "build"`; those still hold figures for the old scope.
- Each point belongs to exactly one region, by `admin_level` priority 10 > 9 > 8. Levels 9 and 10 are the city, 8 is the Umland.
- Missing OSM tags default to `0` or `false`. Use the `*Tagged` flags to tell "unknown" from "no".
- Rate regions only within their peer group (`stadt` or `umland`), against the group median. A finer split by settlement type was tried and dropped because it took too much explaining.

## Maps

- MapLibre needs `window`. Load map components through a `dynamic(..., { ssr: false })` wrapper, as in [ParkingMap.tsx](src/components/ParkingMap.tsx).
- After upgrading `maplibre-gl`, check that `dist/maplibre-gl-worker.mjs` has no `import` statements, then look at the maps in the exported build in a browser. Turbopack copies the worker verbatim, so an import would 404 and leave the maps blank. Lint and build don't catch this.
- Canvas colours in [maplibre.ts](src/lib/map/maplibre.ts) duplicate tokens from [globals.css](src/styles/globals.css). Change both.
- Choropleth breaks in [scales.ts](src/lib/map/scales.ts) are absolute, so a region keeps its colour when the filter changes.

## UI

- Use [KERN UX](https://kern-ux.com/) components and tokens. Put app styles in [globals.css](src/styles/globals.css).
- Override KERN colour tokens on `.kern-light` as well as `:root`. The class is on `<body>` and shadows root values.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
