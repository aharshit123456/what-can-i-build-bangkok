# App notes: questions, deviations and spec discrepancies

v0.1, 2026-12-05. Implements `research/00-rules-spec.md` (including the two mid-build revisions: B2 one governing road; B6 toggles with the total-floor-area default; L1 uniform 3 m; H8 → B8 for both regimes; Z4 on the open space provided; B9 added).

## Run

```
cd app
npm install
npm run dev            # http://localhost:5173
npx vitest run         # 55 tests
npm run build
node scripts/fetch-osm.mjs   # re-bake OSM buildings/roads into public/data (Overpass, retries mirrors)
```

## Not verified

- *(Superseded for the visuals, see "Visualization pass" below: the map now renders in headless Chrome and was checked from screenshots. Interactive dragging is still unverified.)* **I could not see the UI in a browser.** Chrome could not reach the sandboxed dev server. Verified: `tsc -b`, `vite build`, all Vitest tests, and that the dev server serves every module, the WASM and the data with HTTP 200. Not verified: anything visual or interactive, including the three.js matrix and y-flip, terra-draw dragging, the alt-click edge picker, the colours and the panel layout. Treat the first browser run as a smoke test.

## Discrepancies with the spec (spec not changed)

| # | Spec says | Code computes | Why |
|---|---|---|---|
| D1 | §6, LOW: F ≈ 1,557 m² "limited by coverage to about 1,360 m²" | **1,400 m²** | The 1,360 uses the OSR at the full 16,000 m² GFA (640 m²). A LOW building must stay below 10,000 m² (C2), so Z3 is at most 400 m² and B3 (600 m²) binds: 2,000 − 600 = 1,400. The HIGH regime reproduces 1,360 exactly. Test: `worked-example.test.ts` "LOW coverage". |
| D2 | §6, A: "8 storeys × ~1,250 m² ≈ 10,000 m² … about FAR 5" | Design A at W = 12 with 2.8 m floors: **5 storeys, 7,000 m² residential + 2,820 m² basement parking = 9,340 m² total (FAR 4.67 counted)**. C2 binds. | C2 counts **all** floor area in the building, basement parking included. With the revised B6 default (total-area basis, N = A/90), 1,400 m² plates fill the 10,000 m² cap in 5 whole storeys. The design adds whole floors only. A smaller top plate could reach about 7,700 m² residential. Either way the result is below the spec's "8 storeys". |
| D3 | §6 parking check: `N = ceil((10,000 − 30N)/120)` → 67 | Still reproduced (`parkingFor(10000, true)` = 67), but that formula uses the **GFA-excluding-parking** basis | Under the revised B6 default (total floor area including parking), a 10,000 m² total gives N = ceil(10,000/120) = 84 → 2,520 m² parking and about 7,480 m² sellable. The §6 text was probably written before the B6 change. |
| D4 | §5 implies B is the GFA-maximising option | B at W = 12 **fails Z4** with the default R18 base | Inset(P, 6) leaves open space that is almost all the paved 6 m fire ring (H4). 50% of the open space provided can't be permeable. This follows directly from the revised Z4 and H4. Under the "required" base it passes only if planting fits outside the ring. |

## Deviations and implementation choices

- **Polygon offsetting:** I didn't add clipper2-js. manifold-3d's `CrossSection` *is* Clipper2, and it does every 2D boolean and offset here. Per-edge setbacks = plot − ⋃(edge buffer of radius dᵢ, with round caps), which is exact Euclidean distance on concave plots. The test covers an L-plot reflex corner (514 + 36 − 9π).
- **Envelope:** manifold-3d CSG as specified: extrude → `trimByPlane` (sky plane) → mesh. No analytic fallback was needed. A rebuild takes about 0.5–1 ms in Node, including both regimes, meshes and classification.
- **Sky plane (B2):** one governing road = the selected frontage edge. `d` is measured perpendicular to that edge's **infinite line**, and the far boundary is that line shifted out by W. This matches the spec for straight roads. For a curved road the error grows with depth. Corner and parallel-road relief (MR 55 ข้อ 45–46) and the 80 m-road rule are not applied. The B9 corner chamfer is listed but not checked.
- **Frontage auto-pick** = the edge with the lowest (distance from the edge midpoint to the road + 30 × (1 − |cos angle|)), with +15 for service ways and +5 for unnamed ways. The B1 frontage and the B2 governing road are the same edge in v1. The UI has no multiple-frontage support.
- **W estimate:** OSM `width` (carriageway; it under-reports) → lanes × 3.25 + 4 → class default. A one-way half of a dual carriageway is estimated as one side only. When the governing road changes, a manual W resets to the estimate.
- **LOW envelope:** a single prism (B1 on the frontage, uniform 3 m elsewhere) capped at a 23.00 m slab, then trimmed by the sky plane. It assumes a 9–23 m building. A ≤ 9 m building could use 2 m (not modelled).
- **HIGH envelope:** inset(P, 6) − H2 corridor, extruded to 2(W + d_max) and trimmed. **H2** is modelled as a 12 m strip from the frontage midpoint to the 6 m line, so it normally removes nothing from F. It is drawn for clarity. Its true position should follow the driveway design (R7).
- **H1** uses the length of the selected frontage edge. When W < 18 the HIGH GFA cap drops to 30,000 m² instead of failing outright.
- **Designs (§5):**
  - Parapet: 1.2 m above every storey's slab in the sky-plane checks (R5 assumption, `Y10.parapet`).
  - Plates are shrunk with a uniform mitred offset until they fit the coverage max at the regime's GFA cap (conservative).
  - Design B: podium = parking. The tower = the rear part of the podium footprint with the target plate area. Floors stop at the GFA cap, or when the sky plane cuts a plate below 40%.
  - Units: a uniform unit size (slider). EIA uses gross area as "usable".
  - B8 test: the road-facing side = boundary segments of the union of all floors whose outward normal is within about 45° of the road, inside 20 m. P = the outer perimeter.
  - Z4 in LOW assumes no paved area (driveways ignored).
- **R1 alternative (largest floor):** assumes the largest floor = ground coverage, so c ≤ A/1.3.
- **Zone:** the centroid point-in-polygon. A boundary crossing is flagged by sampling 4 points per edge.
- **Map:** it opens on the default plot (13.7279, 100.5795), about 450 m north of the requested 13.7242, 100.5785, so the plot fills the view. The local metric frame's origin stays at 13.7242, 100.5785.
- **Buildings:**
  - The height chain uses `height` → levels × 3.3 → a type default.
  - Steps the spec lists but I skipped: the **curated tower table** and **click-to-edit heights**.
  - Tint: dark = tagged height, mid = levels, light = default.
  - Buildings whose centroid falls inside the plot are hidden.
  - Only 8 of the 2,382 buildings have `height` and 125 have levels, so most of the context is estimated.
- **OSM fetch (2026-12-05):** overpass-api.de answered first time: roads 31 s (699 ways), buildings 51 s (2,382). The public server returns **406 without a User-Agent**; the script sends one. The bbox is 13.7170–13.7315 N, 100.5710–100.5870 E.

## Open questions raised by the build

1. D1/D2: should §6 restate design A under C2 with basement parking counted (about FAR 3.5–3.9 rather than 5)?
2. Is the 30 m²/car allowance meant to cover ramps in a podium? It drives B6 pass/fail for design B.
3. Z4 with HIGH: can planting on the podium roof count, or a permeable paver on the fire road? If not, nearly every tower-on-podium on a small plot fails Z4.
4. Should "storeys" for B8 count the podium floors? I count every floor.

## Fixes after the first browser run

- **Black map / "Worker failed to load" (2026-12-05).** MapLibre 6 builds its worker URL as `new URL('./maplibre-gl-worker.mjs', import.meta.url)`. Vite pre-bundles maplibre-gl into `node_modules/.vite/deps/`, where that sibling file doesn't exist, so the worker fails and nothing renders. In a production build the pattern isn't statically analysable either. Fix in `src/map/MapView.tsx`: `import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'` plus `maplibregl.setWorkerUrl(url)`. The worker is a self-contained ES module, so emitting it as an asset is safe. The build now emits `assets/maplibre-gl-worker-*.mjs`.

## Visualization pass (2026-12-05): plot, envelopes, buildings, cameras, designs A/B

Rendering and UI only. The engine's rule logic and results are unchanged: all 46 earlier tests pass as before, and 9 tests were added.

### What changed, by file

- `src/map/ThreeLayer.ts` (rewritten):
  - Lighting: hemisphere (sky/ground) + a directional "Bangkok" sun (ESE, about 55° up) + a little ambient, all on Lambert materials.
  - The y-flip stays in the projection (see "Gotchas").
  - Envelopes: front faces only, with lower opacity (LOW 0.13, HIGH 0.10, sky 0.07) and crisp `EdgesGeometry` outlines. The sky plane has 10 m height contours.
  - HTML labels are pinned to 3D points using the layer's own projection matrix, so they follow orbit and pitch. They are decluttered by priority: a lower-priority label is nudged up or down, else hidden. The labels are frontage, LOW, HIGH, sky plane, A and B.
  - Per-design materials and selection: the selected design gets orange edges and a ground halo, and the other design fades. Clicks are picked by raycasting with the inverse projection.
  - Failing designs get a red-multiplied translucent ghost, a red wireframe, a hatched footprint and a "NOT PERMITTED: …" label. A design B that could not be generated (H1) gets a hatched red footprint of the HIGH base and the full H1 explanation.
- `src/map/massing.ts` (new): builds the architectural massing from the engine's floor plates.
  - Per floor: a slab band flush with the plate (the floor line), then, inset, a recessed glazed lobby on the ground floor, a parking upstand with dark openings on podium floors, or a spandrel band with glazing and mullions on residential floors.
  - Parapets on every exposed roof edge (terraces, podium roof, main roof).
  - A roof plant box of about 12% of the roof, set ≥ 3 m in from the edge and **clipped so its top stays under the sky plane**.
  - Palettes: A uses warm white, timber-tone spandrels and blue glass. B uses a sandstone podium and a white/glass tower.
  - Geometry is vertex-coloured, with no textures.
  - `massing.test.ts` checks that every vertex lies inside the engine's plates and under the sky plane.
- `src/engine/verdict.ts` (new, pure presentation): aggregates a design's checklist into **pass / conditional / fail**.
  - A design is "fail" if it was not generated, is infeasible, or has any `fail` row. It is never shown as compliant in that case.
  - It is "conditional" if a non-EIA row is flagged, e.g. B8 needs a 12 m space that isn't modelled, or the C1 regime flag.
  - It orders the rows failing-first and words the headline. For H1 the headline is "Design B not permitted: road 6.0 m (estimated) < 10 m required for a high-rise (H1, MR 33 ข้อ 2). Widen W to ≥ 10 m only if the actual right-of-way is that wide."
- `src/engine/designs.ts`: adds a **display-only** `stats` field (podium/tower floors, units, parking required/provided/area, FAR) built from values the functions already computed. No rule logic changed.
- `src/map/MapView.tsx`:
  - Existing buildings are drawn as three fill-extrusion layers filtered by `hsrc`: tag = dark and solid, levels = medium, estimated = light at 0.5 opacity. The hidden-in-plot filter is applied to each layer.
  - The plot gets a fill, a cased dark outline, and a thicker rose frontage edge with a white casing. The road reserve is now neutral grey (it was red).
  - A map legend with building counts per source.
  - Camera presets: top-down, isometric (pulls back for tall massing), street level and fit plot.
  - Clicking a design selects it (3D ray hit, else the ground footprint), with a pointer cursor on hover.
  - `fitPlot`, `fitToken`, the orbit, plan view, reset/draw and alt-click frontage are kept. Fit, orbit and plan view now reset the field of view and step back out of a street-level zoom.
- `src/App.tsx`:
  - New state: selection, camera command, designs on by default, a labels toggle, and verdicts.
  - URL state `?w=12&cam=iso|top|street|fit&sel=A|B&view=LOW|HIGH|both&designs=0`.
  - A dev-only hook `window.__gm` (preset, select, setW, setDp, setOptions, …) for scripted screenshots.
- `src/ui/Panel.tsx`:
  - A design status strip under the header that is always visible, with the H1 explanation in full.
  - Camera preset buttons and a 3D-labels toggle.
  - Selectable design cards showing: verdict, failing rules first, footprint, storeys (podium + tower), H_slab / H_top, GFA residential / parking / total and counted, FAR, parking required vs provided, units, binding rule, and the full checklist with the binding row marked.
  - For a design that was not generated, rows other than the failing ones read "not evaluated" instead of showing vacuous passes.
- `src/App.css`: styles for the legend, labels, strip and cards.
- Tests:
  - `src/engine/default-plot-designs.test.ts`: on the default plot at W = 6, B is infeasible with H1 failing and binding, and its verdict is fail. At W = 12, B is generated with podium and tower floors, and its verdict matches its own checklist. A is generated in both cases.
  - `src/map/massing.test.ts`: described above.

### Engine observations (logged, not changed)

- **D5: on every plot I tried, design B fails Z4, so its architectural palette only ever appears as a red "not permitted" ghost.** The podium is drawn to fill `inset(P, 6)` (shrunk only to the coverage maximum). The 6 m paved fire ring around it then covers almost all the remaining open space, so the permeable area is far below 50% under both R18 bases.
  - Swept: rectangles 60×80, 80×100 and 100×120 m; W = 12 and 20; both Z4 bases; 2–4 podium floors; tower plates of 600, 900 and 1,200 m².
  - On the default plot at W = 12: B has 4 podium + 15 tower floors, slab 58.5 m, FAR 7.74, and fails only Z4.
  - This follows from D4 / R18. A podium inset further from the 6 m line, or planting on the podium roof counting toward Z4, would change it. That is a rules decision, so I left it.
- At W = 6 the H1 gate empties B, but its checklist still lists Z1/Z3/Z4/B3 etc. as "pass" for zero floor area. The UI shows those rows as "not evaluated" and the verdict as FAIL. The engine output is unchanged.
- The roof plant box (2.4 m) rises above the engine's assumed 1.2 m parapet (R5). It is clipped to the sky plane, so B2 still holds, and C1 uses the slab height. The panel's H_top stays the engine's slab + 1.2 m, and the card says so.

### Gotchas found

- **Headless Chrome map blank:** the blank map came from `--virtual-time-budget`. Virtual time ran out before the tiles, the worker and the WASM had loaded. Driving Chrome over CDP and waiting in real time (12–15 s) renders the map with SwiftShader WebGL. The script is in the session scratchpad (`shot.mjs`).
- **Winding:** MapLibre's `mainMatrix` mirrors handedness (mercator y points south). The `scale(s, −s, s)` in the model matrix cancels that. Moving the flip elsewhere makes three.js cull the wrong faces (you see slab undersides).
- **Hemisphere light:** three.js treats +y as "up" by default. Here z is up, so the light's position is set to (0, 0, 1).
- **Street level:** pitch must stay < 90°. Above 90° the eye ray misses the ground, MapLibre re-clamps the centre to the ground and the camera jumps far away. The preset uses pitch 88°, FOV 68°, eye 1.7 m, standing 0.8 m inside the far road boundary and 0.6·L + 6 m ahead of the frontage, looking back at it. `maxZoom` is now 24, and `maxPitch` is 89 (it was 85).

### Verified vs not

- Verified:
  - `tsc -b`, `vitest run` (55 tests), `npm run build`.
  - Headless screenshots (SwiftShader) of: the default view; isometric at W = 6 and W = 12; top-down; street level; orbit after street level; plan view; A selected by a synthetic map click; B selected at W = 6 (H1) and at W = 12 (Z4); a live W 6 → 12 change and a live floor-to-floor change with no reload.
- Not verified:
  - Real-GPU rendering and frame rate with a tall B while dragging sliders. Each rebuild is a few ms in Node; a browser profile was not done.
  - Terra-draw vertex dragging together with the new click picking on real mouse input. The synthetic click worked.
  - Touch devices.
  - Label overlap in every view; labels are nudged, else hidden.

## Z4 inspector (2026-12-05)

- **R18 default switched to `plantedBase: 'required'`** (the user agreed). Design B's generator is **unchanged**: the podium still fills inset(P, 6). That's deliberate, so B demonstrates the failure. A planting-aware podium was tried and reverted at the user's request.
- On the §6 plot at W = 12, B fails **only Z4**. Required open space is 620 m² (Z3 binds over B3's 600). Provided is 936 m², of which 905 m² is the paved 6 m fire ring. Permeable ground is 31 m² against 310 m² required, a **shortfall of 278 m²**. Under the literal 'provided' base the shortfall is 437 m².
- `DesignResult.openSpace` (`OpenSpaceBreakdown`, in `engine/designs.ts`) feeds the inspector panel (`OpenSpacePanel` in `ui/Panel.tsx`). Fix analysis:
  - **Landscaping:** it can't help, because the only unplanted ground is the paved fire road. It would pass only if grass-block pavers counted as permeable (unverified).
  - **Footprint:** binary search for the largest uniformly shrunk podium that meets Z4. At the default it's about 863 m² (−201 m²), losing about 26 podium stalls, which then need a basement or fail B6.
- Tests: 57 pass, including a Z4-breakdown test. Screenshot: `screenshots/09-z4-inspector-w12-selB.png`.

## Break-it pass (2026-12-05)

**Tools**
- `src/engine/fuzz.test.ts`: seeded random and adversarial plots (convex, star, sliver, tiny, huge, L/U, 60–260 vertices, collinear, duplicate points, spikes, CW, far from origin) × road widths × options × building types. The geometry is re-checked independently: floors inside the plot, sky plane, setbacks, the 6 m boundary distance, FAR, the LOW limits, H1, open space and the use gate. `FUZZ_N=150` runs 2,250 cases.
- `scripts/breakit.mjs`: headless Chrome scenarios. It records exceptions and console errors, checks the panel text and takes screenshots into `screenshots/breakit/`.

**Bugs found and fixed**
1. **H1 30,000 m² gate:** it was applied to the *counted* GFA. With parking not counted (R2 off), B reached > 30,000 m² total on a 12 m road. Now tested on total floor area including parking.
2. **Large plots (> ~13,000 m²) got no design A:** one storey at full coverage already broke C2. A now shrinks its plate so all storeys fit under 10,000 m².
3. **Plots outside ย.10** showed ย.10 results as PASS. A zone gate (`verdict.ts contextRows`) now fails them as "NOT ASSESSED". A plot across a zone boundary, or with no road found, is at best CONDITIONAL.
4. **Crash guards:** design errors are caught per design, plus a React error boundary. Vertex cap of 120 (1,000 vertices took 1.2 s per rebuild).
5. **Phone layout:** the panel overflowed and the map was invisible. Isometric camera padding was wider than a phone map, so MapLibre silently refused to move. Fixed with a responsive grid and padding scaled to the map size.
6. **`fmt()`** created an `Intl.NumberFormat` on every call (45 ms per 10 rebuilds). It is now cached.

**Performance**
- Engine: about 12–18 ms per change.
- In headless swiftshader a change takes about 400 ms, but the main thread is idle about 73% of the time (software GPU). Real GPUs are much faster.

## Import / share / export (2026-12-05)

- **Paste coordinates** (`geo/importPlot.ts`): lat/lng either order, or UTM 47N (E/N either order), with point numbers, headers and elevations ignored. UTM datum is WGS 84 or Indian 1975 (EPSG:1304 shift, ≈ 3 m). `geo/utm.ts` uses Krüger series, round-trip < 1 mm.
- **Files:** GeoJSON (largest polygon; EPSG:32647/24047 metres understood) and KML (Google Earth). Pick with the file picker or drop on the map. KMZ is refused with instructions.
- Every import goes through `validatePlot`: ≥ 3 distinct corners, ≤ 120, inside Bangkok, no crossing edges, 20 m² – 1 km².
- **Share link** (`share.ts`): `?plot=…&edge=&w=&type=&opt=&dp=&sel=&view=`. The URL is kept in step with the state, and "Copy link" copies it.
- **Export** (`export/exporters.ts`):
  - GLB: plot, envelopes, designs with verdict in extras, and OSM context within 200 m. Metres, Y-up, origin at the plot centroid, with its lng/lat in the scene extras.
  - CSV: long format with site, envelopes, designs, every checklist row, the Z4 breakdown, assumptions, computed rules and the share link. UTF-8 BOM.

## Building types (2026-12-05)

`rules/uses.ts`, from `research/05-building-types.md`.

| | Open space (B3) | Per-use parking | EIA (B7) | Z6 gate |
|---|---|---|---|---|
| condo, apartment | 30% | units ≥ 60 m² | 80 units / 4,000 m² | none |
| mixed | 30% | units + ground-floor retail at 1/20 m² | 80 units / 4,000 m² | retail > 5,000 m² |
| hotel | 10% (? R20) | room bands | 80 rooms / 4,000 m² | > 80 rooms needs 12 m or a station |
| office | 10% | 1/60 m² | ≥ 23 m or ≥ 10,000 m² | > 10,000 m² needs 12 m or a station |
| retail | 10% | 1/20 m² (department store, ? R21) | ≥ 23 m or ≥ 10,000 m² | > 5,000 m² needs 12 m, > 10,000 m² needs 16 m, or a station |

- Per-use parking is compared with 1/120 m² (max).
- Gated uses are **capped** by the generator (binding Z6), not shown as failing.
- The station distance is a user-confirmed checkbox; there is no station data yet.
