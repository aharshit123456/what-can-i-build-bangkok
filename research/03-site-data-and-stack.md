# 03: Site data sources and rendering stack for the Bangkok buildable-envelope tool

Research date: 2026-12-05. Library versions are from the npm registry on that date. Overpass and Overture numbers come from queries I ran that day (method in Appendix A).

---

## TL;DR recommendation

| Layer | Pick | Fallback |
|---|---|---|
| Map engine | **MapLibre GL JS 6.21** (BSD-3, WebGL2 only, ESM only) | deck.gl 9.4 `MapboxOverlay` (interleaved) on the same map |
| Envelope and massing 3D | **three.js 0.187 in a MapLibre custom layer** (`renderingMode: '3d'`, shares the depth buffer). Write the ~80-line adapter yourself, or use `maplibre-gl-three` 3.1 (MIT, used in the official MapLibre examples) | deck.gl `SimpleMeshLayer` with a custom mesh |
| Envelope geometry kernel | **manifold-3d 3.5.5** (Apache-2.0, 532 KB WASM). 2D offset and booleans through `CrossSection` (Clipper2 inside), `extrude`, `trimByPlane` for sky planes, booleans and `volume()` for pass/fail | clipper2-ts 3.0 / clipper2-wasm + earcut + a hand-built mesh |
| Plot drawing | **terra-draw 1.40** + `terra-draw-maplibre-gl-adapter` 1.5 (MIT). Polygon mode + Select mode with draggable vertices and midpoints, `ValidateNotSelfIntersecting` | `@mapbox/mapbox-gl-draw` 1.5.2 (works on MapLibre with CSS class shims, older UX) |
| Basemap | **OpenFreeMap** (`https://tiles.openfreemap.org/styles/positron` or `liberty`). No key, no account, commercial use allowed | Protomaps PMTiles extract of Bangkok, self-hosted as a static file on Vercel. MapTiler Free (key, no card) as a third option |
| Context buildings | **OSM via Overpass, pre-baked at build time** into static GeoJSON/FlatGeobuf for the demo area, rendered as MapLibre `fill-extrusion` with a smarter height fallback plus a small curated landmark-height override table | OpenFreeMap vector-tile `building` layer (`render_height`) for everything outside the pre-baked area |
| Roads / width | OSM `highway`, `lanes`, `oneway`, `name` from the same pre-bake (or a live Overpass `around:` query), turned into an **estimated right-of-way width** shown as editable, labelled "estimated" | Manual width entry with regulatory snap points |
| Photoreal | **Do not build on Google Photorealistic 3D Tiles** for this deliverable (Bangkok surface coverage unconfirmed, needs billing, "no use with non-Google maps" ToS clash). At most an optional, separate "photoreal preview" mode | n/a |

Why: MapLibre + three.js is the only option here that gives (a) free, keyless tiles, (b) a real map UX for drawing, (c) full control over materials for a client-ready look (translucent envelope, edge lines, shadows), and (d) arbitrary non-prismatic meshes. Manifold does the hard geometry: robust 2D offsets and booleans, exact planar trims, and inside/outside checks. My Node prototype rebuilds a concave plot envelope with per-edge setbacks and a sky plane in about 0.2 ms (Appendix B).

---

## 1. Surrounding 3D buildings for Bangkok

### 1.1 OSM via Overpass: tested

I queried all `way`/`relation` objects with `building=*` in four ~1.1-1.5 km boxes (`out tags`):

| Area (bbox S,W,N,E) | Buildings | `height` | `building:levels` | either | `min_height`/`min_level` |
|---|---|---|---|---|---|
| **Sathorn** (13.718,100.524,13.728,100.538) | **1,985** | **11 (0.6%)** | **627 (31.6%)** | **631 (31.8%)** | 0 |
| Silom (13.722,100.524,13.732,100.538) | 2,453 | 13 (0.5%) | 1,068 (43.5%) | 1,074 (43.8%) | 0 |
| Asok (13.733,100.555,13.743,100.567) | 1,113 | 101 (9.1%) | 454 (40.8%) | 456 (41.0%) | 0 |
| Ratchada (13.757,100.560,13.770,100.572) | 3,590 | 2 (0.1%) | 1,896 (52.8%) | 1,898 (52.9%) | 0 |

Additional findings:
- **Footprint coverage is good.** Central Bangkok is densely mapped: houses, shophouses, carports, and `building=roof` canopies (33-60 per box; exclude these from extrusion or extrude them thinly).
- **Height coverage is poor where it matters.** Explicit `height` exists for almost nothing outside Asok. `building:levels` covers 32-53%, but many landmark towers have neither tag. Examples with no `height` or `levels` (tag snapshot 2026-12-05): **Empire Tower, Sathorn Nakorn Tower, Bangkok Bank HQ, The Address Sathorn, Ascott, Thaniya Tower, Exchange Tower, Hilton Grande Asoke, Esplanade Ratchada, True Tower Ratchada.** Among "big" named buildings (`commercial/office/yes/hotel/apartments/residential` with a name), 94/231 in Sathorn and 128/304 in Silom have no height information.
- Tall buildings that are tagged: Sathorn has 25 buildings with `levels >= 20` (max 57); Asok has 60. Explicit heights reach 181-206 m.
- No `building:part` or `min_height` was seen, so podium-plus-tower shapes are flat prisms.
- A 250 m `around:` query at 13.7215,100.5300 returned 58 buildings, of which only **3** had levels or height.
- **Overpass reliability is a real risk for a live demo.** Of about 14 requests to `overpass-api.de` that day, 5 failed instantly with HTTP 502 "server is at capacity". Two public mirrors (`overpass.kumi.systems`, `overpass.private.coffee`) both returned `runtime error: open64 ... osm3s_osm_base` (their databases were down). Successful small queries took **28-36 s**. The public instance's guidance is about 10,000 requests/day and under about 1 GB/day. The 502 page itself says the endpoint is meant for browser-based, human-operated tools and recommends a local instance for automated use.
  - **Consequence: pre-bake.** At build time, run one Overpass query per demo district (or one about 6x6 km box over Sathorn-Silom-Asok-Ratchada), convert it with `osmtogeojson`, and ship it as static GeoJSON (gzipped) or FlatGeobuf/PMTiles on Vercel. Keep a live Overpass call only as an "outside demo area" path, with a timeout, a retry, and a spinner.
- **License:** ODbL. Show the attribution "© OpenStreetMap contributors".

**Height fallback (needed whatever the source).** In order:
1. `height` (parse "m" and "ft").
2. `building:levels × 3.3 m` (+1.5 m roof allowance). For Thai high-rises, use 3.5 m for office and 3.1 m for residential if `building` says so.
3. A small **curated override JSON** (about 20-40 towers in the demo districts, heights from public CTBUH/Wikipedia figures), keyed by OSM id.
4. A class default: `house` 7 m, `residential/apartments` 12 m, `commercial/retail` 12 m, `yes` 9 m, `roof/carport` 3 m. Render these with a visibly different tint, or hatching, as "estimated".
5. In the UI, click a building to see its source ("OSM levels=32", "estimated") and override its height (kept in `localStorage`). This matters for the sky-plane and context story, and is cheap to build.

### 1.2 Overture Maps buildings: tested

Latest release **2026-11-18.0** (`overturemaps` CLI 2.0.1 lists 2026-11-18.0 and 2026-10-21.0). I downloaded the same four boxes with `overturemaps download --type=building`:

| Area | Buildings | `height` | `num_floors` | Footprint sources |
|---|---|---|---|---|
| Sathorn | 2,925 | 11 (0.4%) | 628 (21.5%) | OSM 1,990 · Google Open Buildings 805 · Microsoft ML 130 |
| Silom | 2,884 | 13 (0.5%) | 1,068 (37.0%) | OSM 2,456 · Google 381 · MS 47 |
| Asok | 1,776 | 100 (5.6%) | 452 (25.5%) | OSM 1,114 · Google 536 · MS 126 |
| Ratchada | 4,788 | 2 (0.0%) | 2,058 (43.0%) | OSM 3,759 · Google 900 · MS 129 |

- **Every `height` value in Bangkok came from OSM.** Overture adds about 25-50% more footprints (ML-derived from Google and Microsoft, lower precision), but **no new height data** for Bangkok. The ML footprints mostly fill in small low-rise roofs that matter less for context.
- Access: GeoParquet on S3/Azure, the `overturemaps` Python CLI, or DuckDB. All of these are build-time steps, with no browser API. License: ODbL for buildings.
- Verdict: it is not worth the extra pipeline for this tool. If you pre-bake, Overture is a reasonable "more complete footprints" alternative to raw Overpass, with the same height gap.

**Better height source, out of scope for 40 h but worth noting:** Google's **Open Buildings 2.5D Temporal** dataset (Earth Engine `GOOGLE/Research/open-buildings-temporal/v1`). It covers Thailand with a building-height raster at 4 m effective resolution for 2016-2023, and Google reports a mean absolute error of about 1.5 m. You could sample it once per OSM footprint in an Earth Engine script to fill missing heights. It is a raster (bad at tall-tower peaks, 4 m pixels), so treat it as a stretch goal.

### 1.3 Google Photorealistic 3D Tiles

- **Bangkok coverage: not confirmed.** I opened Google's official coverage map (developers.google.com/maps/documentation/javascript/3d/coverage, "coverage data is updated daily") on 2026-12-05. Europe and the US are densely highlighted in blue, but I saw **no blue highlight over Thailand or Bangkok** at regional zoom. The map's search box did not respond, so I could not zoom to street level. Treat Bangkok surface coverage as unconfirmed or likely absent. Terrain is worldwide, but that does not help. The only definitive check is to load the root tileset over Sathorn with a key.
- **Key and billing:** Map Tiles API key with **billing enabled on the project**, so a credit card is required. The no-billing "Maps Demo Key" is documented for select Maps JavaScript API features, not the Map Tiles API. A route that avoids Google billing is **Cesium ion's Community plan**, which proxies Google P3DT with a quota of **1,000 root tiles/month**. That plan is for personal or non-commercial use plus "exploratory" commercial development.
- **Cost:** Enterprise SKU. **1,000 free root-tileset requests/month**, then **$6.00 per 1,000** (falling to $2.40 at 5M+). Each root request gives a session good for 3 hours of renderer tile requests, which are unlimited and not billed. Limits: 10,000 root requests/day per project and 12,000 tile QPM.
- **Combining with custom geometry:** Allowed. The policy says you may overlay your own 3D objects as long as they are not extracted, traced, or derived from the tiles. CesiumJS (`createGooglePhotorealistic3DTileset`, `showCreditsOnScreen: true`), deck.gl (`Tile3DLayer` with `X-GOOG-API-KEY` header), and three.js (`3d-tiles-renderer` 0.5.4) all work.
- **Showstopper for this stack:** GMP Terms §3.2.3(e), **"No Use With Non-Google Maps"**: you "will not use the Google Maps Core Services with or near a non-Google Map". That rules out putting Google 3D tiles on an OpenFreeMap or MapLibre basemap, or mixing them with OSM building extrusions in one view. Other constraints: Google logo and aggregated per-tile attribution, no pre-fetch or caching beyond Cache-Control, no offline use.
- **Verdict:** Not the primary source. If a "wow" mode is wanted later, build a **separate CesiumJS-only view** (Google tiles + your envelope mesh + `ClippingPolygonCollection` to cut out the existing building on the plot), behind a feature flag, after confirming Bangkok coverage.

### 1.4 Mapbox and MapTiler vector-tile 3D buildings

- **Both draw on OSM building data**, so they have the same height gaps. OpenMapTiles' `render_height` is computed as `ceil(COALESCE(height, levels * 3.66, 5))`, checked in `openmaptiles/layers/building/building.sql`. **Every untagged building, including Empire Tower, renders at 5 m.** That is the same schema OpenFreeMap and MapTiler use.
- **MapTiler Cloud Free:** no credit card. 5k map sessions, 2k 3D sessions, and 100k API requests per month. Service pauses on overage. The MapTiler logo is mandatory. The plan is positioned as testing, personal, or non-commercial use.
- **Mapbox:** 50,000 free GL JS map loads/month, then $5/1,000. mapbox-gl-js v2+ (now 3.36.1) is **proprietary** ("SEE LICENSE IN LICENSE.txt") and requires a Mapbox token even if you only use your own data. Mapbox Streets uses OSM plus some licensed height data in select markets; I could not verify Bangkok without a token. Mapbox Standard's landmark buildings are curated for a limited set of cities. Verdict: not worth the token and license lock-in for this project.

### 1.5 Cesium OSM Buildings

- A global 3D Tiles tileset from OSM, **updated quarterly**. Height comes from `height`, else `levels × 3 m`, else **1 level (3 m)**, so towers get the same flattening. It needs a Cesium ion account and token. Community plan: 15 GB/month streaming, non-commercial or exploratory use.
- It only works well inside CesiumJS, which is a heavy bundle with its own camera and input model and weaker map-drawing UX. Verdict: no advantage over your own OSM extrusions, and less control over the height fallback.

### Recommendation for buildings
**Primary:** a pre-baked OSM (Overpass) GeoJSON for the demo districts with the height fallback chain above, rendered as a MapLibre `fill-extrusion` layer. It is GPU-cheap for 50k+ polygons, `queryRenderedFeatures` gives hover and click, and it shares the depth buffer with the three.js layer. Estimated heights get a lighter tint. The plot's own existing buildings get a `filter` to hide them or show them as ghosts.
**Fallback:** the OpenFreeMap vector `building` layer extruded with `render_height` everywhere outside the pre-baked area (zero work, but with the 5 m default problem), plus a live Overpass fetch on demand.

---

## 2. Roads and road widths

### Tested OSM tag availability (non-service drivable ways, `out tags`)

| Box | Ways (non-service) | `lanes` | `width` | Notes |
|---|---|---|---|---|
| Sathorn | 176 | 84 (48%) | 10 (6%) | primary 19/19 have lanes · secondary 31/32 · tertiary 7/7 · residential 24/107 |
| Asok | 162 | 79 (49%) | **0** | primary 50/50 have lanes · residential 23/99 |

- `width` is almost absent. Where it exists, it is the **carriageway** width ("Soi Sathon 12 width=3", "Pan Road width=3"). The Thai rules use **public road width (right-of-way, เขตทาง)** measured to the **opposite road boundary**. So even a tagged `width` is the wrong quantity, and it under-reports.
- `lanes` is reliable on primary and secondary roads (Sathon Tai/Nuea 4 lanes each direction on dual carriageways, Sukhumvit 5, Ratchadaphisek 4-5, Naradhiwas 5). It is sparse on sois (about 22%).
- Dual carriageways are mapped as two `oneway=yes` ways (for example Sathon Tai and Sathon Nuea, which are also separate named roads either side of the canal). Total right-of-way = both ways + median, or canal, + sidewalks. A single-way estimate is not enough.
- The vector tiles (OpenMapTiles, Protomaps) **drop `lanes` and `width` entirely** (only class/kind, oneway, brunnel). So you need Overpass or a pre-bake for roads, not the basemap tiles.

### Finding the road the plot faces
1. Pre-baked (or `around:` live) road ways with `out geom`, filtered to drivable classes (query in Appendix A).
2. For each plot edge, score each road: distance from the edge's midpoint to the road centerline (turf `pointToLineDistance`) plus a penalty for non-parallelism (angle between the edge and the nearest road segment). Penalise `service` ways and favour named ways.
3. Auto-select the best (edge, road) pair as the **frontage**. Highlight that edge in the 3D view and show a chip like "Faces: Sathon Tai Road (primary, 4 lanes, oneway)". A dropdown lists the 2-3 next-best candidates. Allow clicking a road on the map or clicking a plot edge to reassign it. Support **multiple frontages** (corner plots), each with its own width.

### Width default (estimated right-of-way, metres)
- With `lanes`: `ROW ≈ lanes_total × 3.25 + 2 × 2.0 (footpaths)`, rounded up to 1 m. For `oneway=yes` ways that belong to a named dual carriageway pair, ask the user, or show "one side only", because the median or canal varies.
- Without `lanes`, by class: motorway/trunk 40 · primary 30 · secondary 20 · tertiary 12 · unclassified 8 · residential (soi) **6** · living_street/service 4. Thai soi width is the single most consequential unknown, so default conservatively.
- Always label it "Estimated from OSM (lanes=4, primary)". Never present it as surveyed.

### Width override UI
- In the side panel: a **slider + numeric field** (2-60 m) with **snap ticks at the regulatory thresholds** the rules engine uses (for example 6, 8, 10, 12, 16, 18, 30 m; take the exact set from the rules research). Show a coloured band that says which rule tier is active ("≥10 m: high-rise allowed").
- In 3D, show a **translucent road-reserve strip** drawn from the frontage edge outward by W, with the opposite boundary line drawn. Dragging that far line in the 3D/map view changes W, and the sky plane visibly pivots. This also explains the sky-plane rule to a client at a glance.
- A source badge cycles "OSM estimate → user value". Keep user values in the URL hash so a scenario can be shared without a backend.

---

## 3. Rendering stack

### Options compared

| | MapLibre + three.js custom layer | deck.gl (+MapLibre interleaved) | CesiumJS | react-three-fiber + map tiles ground |
|---|---|---|---|---|
| Free keyless basemap and drawing UX | Excellent (native style, terra-draw adapter) | Good (MapLibre underneath; deck has an editable layer, but nebula.gl is semi-abandoned) | Weak (needs its own draw tools; globe-first camera) | Poor (you rebuild a map: tiles, panning, labels) |
| Arbitrary non-prismatic mesh | Native (BufferGeometry) | `SimpleMeshLayer` with a custom mesh, or `SolidPolygonLayer` `_full3d` (experimental) | Primitive/Geometry API, verbose | Native |
| Client-ready look (transparency, edges, shadows, sun study) | Best (three.js materials, `EdgesGeometry`, shadow maps; shadows on map need care) | Good (Lighting/ShadowEffect, limited materials) | Good lighting, "GIS" look | Best, but no real map |
| Context buildings | `fill-extrusion` (cheap) + shared depth | `PolygonLayer extruded` (picking built in) | 3D Tiles / entities | You extrude everything |
| Bundle | maplibre ~800 KB + three ~650 KB + manifold 532 KB wasm | deck ~1 MB+ | Cesium 4-5 MB+ static assets | three + r3f + tile code |
| Google 3D tiles possible | via `3d-tiles-renderer` (ToS conflict with basemap) | `Tile3DLayer` (same ToS conflict) | First-class | via `3d-tiles-renderer` |
| 40 h risk | Low-medium (custom layer matrix plumbing) | Low-medium (mesh plumbing, less visual control) | Medium-high | High |

### Recommended: MapLibre GL JS 6 + three.js custom layer + manifold-3d + terra-draw (Vite, static deploy on Vercel)

**Wiring**
- One MapLibre map in `mercator` projection (do not enable globe), with `pitch` up to about 70, `maxPitch: 85`, and `canvasContextAttributes: { antialias: true }`.
- One custom layer (`type: 'custom', renderingMode: '3d'`), added **above `fill-extrusion`** so the two depth-test against each other. It holds one `THREE.Scene` positioned in **local ENU metres around the plot centroid**. Compute one model matrix from `MercatorCoordinate.fromLngLat(origin)` and `meterInMercatorCoordinateUnits()`. In `render(gl, args)`, set `camera.projectionMatrix = args.defaultProjectionData.mainMatrix × model`, call `renderer.resetState()`, `renderer.render()`, then `map.triggerRepaint()` only while something animates. Alternatively use `maplibre-gl-three` 3.1.0 (MIT, Nov 2026), which the official MapLibre examples now use and which provides `getEcefMatrix({point,height})`.
- All geometry work (setbacks, envelope, massings, checks) runs in **local metres** (project lng/lat to ENU once with a local equirectangular or `proj4` UTM 47N, EPSG:32647). No geodesic maths per frame.
- The plot is drawn with **terra-draw** (Polygon mode, then Select mode with `coordinates.draggable`, `midpoints`, `deletable`, and `ValidateNotSelfIntersecting`). On every `change` event (throttled with `requestAnimationFrame`): project to ENU, run the solver, swap the BufferGeometry attributes. No reload.

**Envelope construction (the sky plane makes it non-prismatic)**
Use **manifold-3d** as the solid-modelling kernel. It is robust (guaranteed manifold output) and fast.
1. **Plot** → `CrossSection([ring], 'NonZero')`. Watch winding: a clockwise ring under the default `Positive` fill rule is silently empty. This happened in my prototype.
2. **Per-edge setbacks on concave plots.** A uniform inward offset (`offset(-d)`) only handles a single setback. For different front, side, and rear values: build, for each edge *i*, a strip of half-width *d_i* around the edge (a rectangle plus round caps at the vertices for true Euclidean distance; square caps are slightly conservative at reflex corners). Then `footprint = plot − ⋃ strips`. This is exact for concave, L, and flag plots, and can return multiple islands, which is correct and should be shown as such. Drop slivers below a minimum width with `offset(-w/2).offset(+w/2)` (morphological opening).
3. **Height cap:** `env = footprint.extrude(Hmax)`.
4. **Sky planes:** for each frontage road, with the opposite road boundary line *L* (the frontage edge translated outward by road width *W*), the rule `z ≤ k · dist(p, L)` is a half-space. Apply `env = env.trimByPlane(n, offset)` with `n ∝ (k·û, −1)`, where *û* is the unit vector pointing away from the road. Corner plots apply one trim per road, and the result is the exact min-of-planes solid. Other envelope rules (angular planes from rear boundaries, podium/tower step-backs) are also half-spaces, unions of extrusions, or differences.
5. **Mesh:** `env.getMesh()` gives `vertProperties` and `triVerts` straight into a `THREE.BufferGeometry`. Draw it translucent (`MeshPhysicalMaterial`, `transparent`, `depthWrite:false`) plus `EdgesGeometry(geom, 20°)` lines for the crisp architectural look.
6. **Massings** (≥2 parametric concepts, for example podium+tower, slab, courtyard/U): generate each as a manifold from the footprint (offset podium, centred tower rectangle aligned to the frontage, courtyard via `subtract`).
   **Pass/fail:**
   - Containment: `massing.subtract(envelope).volume() < ε` (also gives the violating volume to highlight in red).
   - Height: bbox z-max.
   - Coverage: footprint area / plot area.
   - FAR: Σ floor plates. Slice with `splitByPlane` every 3.x m, or compute analytically for prismatic massings.
   - OSR/open space: plot area minus footprint.
   - Setback compliance: the 2D `subtract` area.
   Every check is a few ms.
7. **Fallback if WASM is unwanted:** do it in 2D. Split the footprint by the lines where active planes intersect (half-plane clips with **clipper2-ts** 3.0.0, BSL-1.0, updated 2026-12-02), triangulate each region with **earcut** 3.2.4, lift vertices with `z = min(planes)` (linear within a region, so exact), then build walls by inserting breakpoints on boundary edges. Expect about 150 lines and more edge cases.

**Offsetting library choice:** Clipper2 (through manifold's `CrossSection`, or `clipper2-ts`/`clipper2-wasm` directly) over `@turf/buffer`. Turf buffers in geodesic space through JSTS, is slow and degrades near-degenerate concave vertices, and gives no per-edge control. The older `clipper-lib` (Clipper1 6.4.2, 2019) works but is unmaintained.

**Live-update performance**
- Prototype numbers (Node, M-series laptop): envelope rebuild for an L-shaped plot with 6 per-edge setbacks plus 1 sky plane takes **~0.2 ms** (100 rebuilds in 16-19 ms, excluding first-call warm-up). The containment check is exact (it matched the hand-calculated 1,300 m³ violation).
- Budget per drag frame: solver under 2 ms, then geometry upload. Reuse BufferGeometries (`setAttribute` + `needsUpdate`) instead of re-creating materials. Throttle to `requestAnimationFrame`. If plots ever reach hundreds of vertices, move the solver to a Web Worker (manifold works in workers).
- Context buildings stay in MapLibre `fill-extrusion` (GPU, tiled), not in three.js. Do not put 50k meshes in three.js. If shadows on context buildings are wanted, extrude only those within about 300 m of the plot into one merged three.js geometry.
- `map.triggerRepaint()` only on change. Otherwise MapLibre idles at 0% CPU, which keeps laptops quiet.

**Gotchas**
- MapLibre 6 is **ESM-only** (`import * as maplibregl from 'maplibre-gl'`, with no UMD or default import) and **WebGL2-only**. Most old blog snippets (v1-v4 custom layer `render(gl, matrix)`) are outdated: in v5+ the matrix comes from `args.defaultProjectionData.mainMatrix`.
- Keep the map in mercator. Under globe projection the custom layer needs `getProjectionData`/ECEF handling.
- Float precision: always render in local metres about a nearby origin. Never feed raw mercator coordinates (about 0.5) for 0.1 m detail into float32 vertices.
- three.js has to share MapLibre's GL context. Call `renderer.resetState()` every frame, set `renderer.autoClear = false`, and never call `renderer.setSize`. Transparent envelopes need sorted draw order (envelope after massing) and `depthWrite:false`.
- `fill-extrusion` vertical walls have no edge lines. Add `fill-extrusion-vertical-gradient` and a muted palette, then put the colour emphasis on the plot.
- terra-draw draws on the map's 2D plane. At high pitch, vertex picking gets harder, so give the user a "plan view" toggle (pitch 0) while editing and ease back to 3D afterwards.
- OSM building polygons with inner rings (courtyards) need `fill-extrusion` (which handles holes) or earcut with holes.
- Attribution: OSM ODbL + OpenFreeMap/OpenMapTiles credits stay visible (MapLibre's `AttributionControl` handles it).

**deck.gl alternative (if the team knows it better):** MapLibre + `@deck.gl/mapbox` `MapboxOverlay({interleaved:true})`. Context buildings use `PolygonLayer` (extruded, `getElevation`, picking and tooltips free). Envelope and massings use `SimpleMeshLayer` with the manifold mesh in `COORDINATE_SYSTEM.METER_OFFSETS` from the plot origin. You lose fine material control (no real transparency sorting or edge lines without extra layers), and you gain picking, transitions, and simpler coordinates.

---

## 4. Free basemap tiles (no credit card)

| Service | Key/account | Card | Limits | Terms that matter | 3D buildings |
|---|---|---|---|---|---|
| **OpenFreeMap** (`tiles.openfreemap.org/styles/{liberty,bright,positron,dark,fiord,3d}`) | None (no registration, keys, or cookies) | No | No view/request limits stated for normal map use. Bulk offline downloads are capped at 3,000 tiles / 50 MB per download, 4 parallel requests, unique User-Agent. Automated scraping is prohibited | ToS updated 2025-02-26: free, "as-is", no warranty or SLA, Budapest arbitration. Commercial use allowed. OSM + OpenMapTiles attribution required (MapLibre shows it automatically) | Yes, OpenMapTiles `building` layer with `render_height`/`render_min_height` (5 m default when untagged); "3d" style available |
| **Protomaps PMTiles** (self-host) | None | No | Your own hosting (Vercel static file or R2/S3). Daily planet builds at maps.protomaps.com/builds; `pmtiles extract --bbox=… --maxzoom=15` gives a Bangkok-only file of a few tens of MB | ODbL produced work, OSM attribution. Don't hotlink their builds | `buildings` layer has `height`/`min_height` (individual buildings from z15). Styles from `@protomaps/basemaps` |
| **MapTiler Cloud Free** | API key, account | No | 5k sessions, 2k 3D sessions, 100k requests/month. **Pauses** when exceeded | Positioned for testing, personal, or non-commercial use. MapTiler logo required on Free | OpenMapTiles-style `building` with `render_height` |
| Mapbox | Token, account | Free tier exists (50k loads/month); check card rules at signup | | Proprietary GL JS v2+ license | Mapbox Streets building heights |
| OSM tile.openstreetmap.org (raster) | None | No | Tile usage policy forbids heavy or commercial-app use | Avoid for a product demo | none |

**Recommendation:** OpenFreeMap **Positron** (light, quiet, makes the coloured envelope pop) as the default style, with a satellite toggle later if available. For resilience on demo day, add a fallback: a self-hosted **Protomaps PMTiles extract of central Bangkok** in `/public` (PMTiles works from a static file on Vercel through HTTP range requests with the `pmtiles` 4.5 protocol), switched by a single config flag.

---

## Appendix A: Queries used (reproducible)

Buildings in a bbox (Overpass QL, POST to `https://overpass-api.de/api/interpreter`):
```
[out:json][timeout:120];
(way["building"](13.718,100.524,13.728,100.538);
 relation["building"](13.718,100.524,13.728,100.538););
out tags;            // use `out geom;` (or `out body; >; out skel qt;`) to get geometry
```
Roads in a bbox: `way["highway"](S,W,N,E); out tags;`

Roads near a plot (frontage candidates), which returned in 35.6 s on the 2nd attempt:
```
[out:json][timeout:25];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(_link)?$"](around:60,13.7215,100.5300);
out tags geom;
```
Result: Sathon Tai Rd (primary, lanes=4, oneway), Sathon Nuea Rd (primary, lanes=4, oneway), Naradhiwas Rajanagarindra Rd (primary/secondary, lanes=5, oneway), a primary_link, and 6 service ways. No `width` on any of them.

Overture: `overturemaps download --bbox=100.524,13.718,100.538,13.728 -f geojson --type=building -o sathorn.geojson` (release 2026-11-18.0).

Analysis counted the presence of `height`, `building:levels`, `min_height`/`building:min_level`, and `lanes`/`width` per element (Python). Overpass reliability log for 2026-12-05: about 14 requests to overpass-api.de, 5 instant 502 "at capacity" errors, successful small queries taking 28-36 s, and two mirrors down (DB file error).

## Appendix B: manifold-3d prototype (Node, manifold-3d 3.5.5)

```js
import Module from 'manifold-3d';
const wasm = await Module(); wasm.setup();
const { CrossSection } = wasm;
const plot = [[0,0],[40,0],[40,25],[18,25],[18,50],[0,50]];  // concave L, metres, front edge y=0
const setbacks = [6,2,2,2,2,2];
let cut = null;
plot.forEach((a,i) => { const b = plot[(i+1)%plot.length], d = setbacks[i];
  const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy), nx=-dy/L*d, ny=dx/L*d, ex=dx/L*d, ey=dy/L*d;
  const strip = new CrossSection([[a[0]-ex+nx,a[1]-ey+ny],[b[0]+ex+nx,b[1]+ey+ny],
                                  [b[0]+ex-nx,b[1]+ey-ny],[a[0]-ex-nx,a[1]-ey-ny]], 'NonZero');
  cut = cut ? cut.add(strip) : strip; });
const footprint = new CrossSection([plot]).subtract(cut);          // 962.0 m² (hand check: 612 + 350)
const W = 12, Hmax = 80, n = [0,2,-1], len = Math.hypot(...n);    // sky plane z <= 2*(y + W)
const env = footprint.extrude(Hmax).trimByPlane(n.map(v=>v/len), -2*W/len);
const tower = new CrossSection([[[3,8],[16,8],[16,22],[3,22]]]).extrude(60);
tower.subtract(env).volume();   // 1300.0 m³ outside → FAIL (matches analytic ∫(36-2y)dy·13)
// 100 rebuilds (extrude + trim + getMesh): 16-19 ms total
```

## Library versions (npm, 2026-12-05)
maplibre-gl 6.21.0 (BSD-3, 2026-12-04) · three 0.187.0 (MIT) · maplibre-gl-three 3.1.0 (MIT) · @deck.gl/core 9.4.2 (MIT) · cesium 1.148.1 (Apache-2.0) · terra-draw 1.40.0 (MIT) · terra-draw-maplibre-gl-adapter 1.5.0 · @mapbox/mapbox-gl-draw 1.5.2 (ISC) · manifold-3d 3.5.5 (Apache-2.0) · clipper2-ts 3.0.0 (BSL-1.0) · clipper2-wasm 0.4.0 · clipper2-js 1.2.4 (last release 2024) · clipper-lib 6.4.2 (2019) · @turf/turf 7.5.1 · earcut 3.2.4 · pmtiles 4.5.0 · 3d-tiles-renderer 0.5.4 · three-bvh-csg 0.0.19 · osmtogeojson 3.0.0-beta.5 · mapbox-gl 3.36.1 (proprietary).

## Sources
- Overpass API usage guidance: https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
- Overture buildings guide: https://docs.overturemaps.org/guides/buildings · release notes: https://docs.overturemaps.org/blog/2026/08/19/release-notes/
- Google Open Buildings 2.5D Temporal: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1 · https://research.google/blog/open-buildings-25d-temporal-dataset-tracks-building-changes-across-the-global-south/
- Google 3D coverage map: https://developers.google.com/maps/documentation/javascript/3d/coverage
- Google Map Tiles usage and billing: https://developers.google.com/maps/documentation/tile/usage_limits · pricing: https://developers.google.com/maps/billing-and-pricing/pricing · policies: https://developers.google.com/maps/documentation/tile/policies · GMP Terms §3.2.3(e): https://cloud.google.com/maps-platform/terms · Demo key: https://developers.google.com/maps/demo-key
- deck.gl Tile3DLayer (Google 3D Tiles example): https://deck.gl/docs/api-reference/geo-layers/tile-3d-layer
- Cesium ion pricing: https://cesium.com/platform/cesium-ion/pricing/ · Cesium OSM Buildings: https://cesium.com/platform/cesium-ion/content/cesium-osm-buildings/
- MapTiler pricing: https://www.maptiler.com/cloud/pricing/ · schema: https://docs.maptiler.com/schema/planet/
- Mapbox pricing: https://www.mapbox.com/pricing
- OpenFreeMap: https://openfreemap.org/ · ToS: https://openfreemap.org/tos/
- OpenMapTiles building schema: https://openmaptiles.org/schema/#building · height SQL: https://github.com/openmaptiles/openmaptiles/blob/master/layers/building/building.sql
- Protomaps downloads: https://docs.protomaps.com/basemaps/downloads · layers: https://docs.protomaps.com/basemaps/layers
- MapLibre changelog (v6: ESM-only, WebGL2-only): https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md · three.js example: https://github.com/maplibre/maplibre-gl-js/blob/main/test/examples/add-3d-tiles-3d-objects-and-models-using-threejs.html
- terra-draw modes guide: https://github.com/JamesLMilner/terra-draw/blob/main/guides/4.MODES.md
- manifold-3d: https://github.com/elalish/manifold (types in the npm package `manifold-encapsulated-types.d.ts`)
- Thai height/road rules (leads only, verify against the Royal Gazette text): MR 55 overview https://www.yotathai.com/yotanews/rule55-buildinglaw · BUILT journal study https://ph02.tci-thaijo.org/index.php/BUILT/article/view/255703 · Bangkok Post on the 23 m cap for roads under 10 m https://www.bangkokpost.com/business/news/1676200/high-rises-skirt-law-to-spring-up-in-narrow-sois
