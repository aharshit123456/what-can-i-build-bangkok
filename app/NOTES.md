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

## Design library (2026-12-05, spec `docs/superpowers/specs/2026-12-05-design-library-editor-import-agent-design.md`)

### One checker for any design (`engine/check.ts`)
- `evaluateDesign(site, input)` checks placed floors, whoever placed them. Designs A and B now only generate floors and call it.
- **The regime comes from the design:** HIGH if the slab is ≥ 23 m or the total floor area is ≥ 10,000 m², otherwise LOW. The generator's regime is only a hint, used when there are no floors.
- **Stricter rows, computed from geometry:**
  - **P1, building inside the plot:** each floor minus the plot must be ≤ 0.01 m². Offending floors are grouped by band, with their z range.
  - **H4, fire road:** computed against `inset(P, 6)` for every HIGH floor, so a podium built out over the ring fails.
  - **Coverage:** the union of every floor projected to the ground, so overhangs count (R25).
  - **H1:** checks the total floor area including retail.
- **Basement parking:** `'auto'` sizes it to the requirement (as A does), a number is a stall count, `0` means none. With parking floors, `'auto'` tops them up to the requirement.
- **Golden regression** (`engine/golden.test.ts`, 40 plots × A/B, snapshot from the pre-refactor engine). Every difference is listed in `expectedChange` with its reason:
  - new row P1;
  - H1 total now includes retail;
  - a B lower than 23 m and below 10,000 m² is now checked as LOW (1 fuzz plot);
  - B's parking note no longer claims podium parking that isn't there;
  - `shrinkTo` used to stop at a 40 m inset, so on very large plots A or B came out empty (once as 150 zero-area floors marked feasible). It now widens its search.
- **Performance:** geometry is computed once per distinct plate. A 40-floor design checks in about 1–2 ms without a mesh.

### Starter library (`design/presets.ts`, `design/library.ts`)
- **20 deterministic presets:** 6 low-rise, 10 high-rise and 4 lessons. Each is built from engine shapes (`engine/shapes.ts`) and checked with `evaluateDesign`.
- **Stacking:** the stacking helper adds storeys until a cap (Z1/Z2, C1/C2, H1, Z6) or the sky plane would be broken, using the same arithmetic as the checker.
- **Not applicable:** a preset that can't be built here says why and is shown greyed out, for example "high-rise not allowed here: road 6 m < 10 m (H1)".
- **Results on the default plot:**
  - At W = 12, 11 real designs pass: 6 LOW and 5 HIGH.
  - At W = 6, the low-rise presets pass and the HIGH presets are not applicable.
  - Each lesson fails its rule:

    | Lesson | Fails |
    |---|---|
    | no setbacks | B1/H3/H4/B2 |
    | narrow soi | H1 below 10 m; the card says it doesn't apply at ≥ 10 m |
    | podium over the fire lane | H4 |
    | over FAR | Z1 |
- **Ranking:**
  - Real designs come before lessons; then pass, conditional, fail, not applicable; then counted GFA, largest first.
  - The pinned cards are the best passing LOW and the best passing HIGH.
  - If no tower passes, the second card is the next low-rise design, with the reason, H1 first and otherwise the most common failing rule.
- **Debouncing:** presets are rechecked 150 ms after an edit. A and B are taken from the live designs, so the tour and the pinned cards are never stale.

### Panel, 3D, My designs, design files
- **Designs section:** pinned cards, then the selected design's card, the compare diff (only the rows that differ) and the library list with All / Passing / Failing / Mistakes filters. Shift-click or "compare" picks the compare design.
- **3D:** ThreeLayer keeps two slots: the low-rise side and the high-rise side.
  - Nothing selected: the pinned pair. If no tower passes, B's hatched ghost explains why.
  - A design selected: it goes in its regime's slot, next to its partner (A↔B, or the other pinned card) or the compare design.
- **My designs:** `localStorage` key `bkk-designs-v1`, scoped by a plot key (centroid ≈ 10 m and area ≈ 20 m²), so they don't attach to another plot. They are ranked with the presets and can be renamed, deleted or downloaded.
- **Design files (`.bkk-design.json`):**
  - The validator and conversions are in `design/format.ts` and `convert.ts` (EPSG:4326 / 32647 / 24047 / local + anchor).
  - Any design exports with the current plot.
  - Import through Import → Design, or drop the file on the map. Errors name the band and the point.
  - "Also load its plot" is skipped when it's the same plot, because re-placing it would reset the frontage and road width.
- **`sel=`** accepts any id, including presets and `my-<n>`.
- **CSV:** the column `design` became `design_id`, and a `source` row was added.
- **GLB:** builds a mesh for designs checked without one.

### Design gallery and onboarding (added on request; not in the spec)
- **Opening it:** a modal grid of every design as a picture card (`ui/Gallery.tsx`). It opens from:
  - the "Browse N designs" button on the map;
  - the panel's "Open the design gallery" button;
  - the tour's end card ("Browse the designs").
- **Card drawings (`ui/Thumb.tsx`):** each card has an SVG three-quarter view from the road, drawn from the design's real floors.
  - The plot is yellow, with the road side red.
  - Shops are amber, parking grey and the main use light; failing designs are red.
  - Every card on a plot uses one projection and scale, so heights compare honestly.
  - Painter's order: bands bottom-up, far before near; front faces only.
- **Cards and tabs:** cards show the verdict, the pinned-best badges ("next best (no tower passes)" when there's no tower), a common-mistake stripe, key numbers and all failing rule ids. Tabs: All / Passing / Low-rise / High-rise / Common mistakes / My designs.
- **Actions:** clicking a card selects it in 3D. "Compare with selected" and "Import a design file…" are available in the gallery. Esc or a click outside closes it.
- **Onboarding:**
  - the welcome card says "20 starter designs checked on your plot, or bring your own";
  - the tour's last caption points to the gallery, and the tour closes it on start;
  - the end card has "Browse the designs";
  - the guide's library step mentions the gallery.
- `Controls.openGallery`.
- The tour still demonstrates A and B: the spec says not to restructure it.

### Deviations from the spec
- **The containment row is P1, not P0:** P0 already exists, as the zone row.
- **Export uses 9 decimals, not 7 (≈ 0.1 mm).** With 7, a design sitting exactly on a limit (A on B3, a tower on the H3/H4 line) failed after a round trip.
- **Area limits (Z1/Z2 FAR, Z3, Z4, B3) are checked to 0.05 m² (`AREA_TOL`)** instead of 1e-6. They are shown to 1 m². The golden test is unchanged.
- **Bands side by side at the same level form one storey (several parts).** Otherwise twin bars would count 14 storeys, not 7 (storeys, B8).
- **`tower-max-gfa` sweeps the tower plate (5 sizes) and keeps the largest GFA that passes every check.** It does not bisect podium and tower separately.
- **`mistake-no-setback`:** the spec says it fails P0, but extruding the plot itself stays inside the plot, so P1 passes. It fails B1/H3/H4/B2/Z3/B3 instead.
- **Presets are evaluated on the main thread.** About 150–400 ms for all 20 in Node, mostly in A's own generator on 120-vertex plots; the default plot is much faster. The Web Worker (P2) is not done.

### Tests
- **Unit tests:** `check.test.ts` (rows), `golden.test.ts`, `presets.test.ts` (20 presets, lessons, W = 6/12 passing counts, all uses, 25-plot fuzz, ranking/pinning), `mine.test.ts` (every preset exports → validates → re-checks to the same statuses; store), `format.test.ts` / `convert.test.ts` (59).
- **Browser:**
  - `scripts/library.mjs`: 30 checks, all passing, including the gallery and the tour's end card.
  - `scripts/onboarding.mjs`: 41/41.
  - `scripts/breakit.mjs`: 19/19.

## Guided editor (2026-12-05, design-library spec §5)

- **Code:** `src/editor/`.
  - `editorState.ts`: the design as bands with an `auto` flag (sits on the band below), band operations and a capped undo history.
  - `fixes.ts`: one deterministic fix per failing row kind. `useEditor.ts`: the session. `Editor.tsx` and `BandList.tsx`: the panel.
- **Checked by the same `evaluateDesign`** as the library (design id `edit`), so a preset opened in the editor gets exactly the preset's statuses (tested for all 20).
- **Fixes:** clip to the design base (G1, B1, L1–L3, H3, H4); remove top floors or trim back to the sky plane (B2), the option that keeps more area listed first; remove top floors to fit a cap (Z1, Z2, C2, H1 30,000 m², Z6); shrink every band to the largest footprint that leaves the planting (Z4); basement parking to auto (B6).
  - H1 on a road under 10 m has no fix, only an explanation and *Start from a passing low-rise design*.
  - Each fix is checked in tests to turn its row from fail to pass.
- **Deviation:** the spec asked for a second terra-draw instance for band outlines. The editor reuses the one instance instead: while a band is selected, its outline replaces the plot in terra-draw, and the plot comes back when editing ends. Two instances on one map would compete for the same pointer events and layers. While the editor is open the plot is locked.
- **Gotcha:** terra-draw rejects coordinates with more than 9 decimals, and lng/lat converted back from local metres have about 15. The band ring is rounded to 1e-8° (about 1 mm) before it goes in.
- **One drag = one undo step:** changes within 600 ms of the previous one replace the present step instead of pushing a new one, and map updates are throttled to every 100 ms.
- **Browser check** (`scripts/library.mjs` K): Edit a copy → drag a corner 120 px outside the plot → G1 (and 6 other rows) fail → Apply "Clip" → all pass → Cmd+Z → G1 fails again → redo → save → close shows the saved design selected.

## Undo/redo for the plot and settings (2026-12-05, spec `docs/superpowers/specs/2026-12-05-undo-bin-rotate-design.md` §1–§2)

- **One history implementation** (`src/history/history.ts`): labelled steps, a cap, `replace` for drags, coalescing by key within 1 s ("Road width 6 → 12 m" from 6 → 7 → 8 → 12). The editor uses it as `History<EditDesign>` (cap 50) with a label on every operation; the main view as `History<WorkState>` (cap 100).
- **WorkState** = plot, frontage choice, typed road width, engine options, design parameters (`src/history/useWorkHistory.ts`). `App` reads all five from the history.
- **Rules that follow from an edit run inside the action** (`settle`), not in effects:
  - a vertex-count change clears the frontage choice;
  - a change of governing road clears a typed road width. The old `lastRoad` effect is gone: after an undo it would have wiped out the width the undo restored. If the road is unknown (data not loaded yet), the width is kept, so a `w=` link still applies to the first road found.
  - a new building type brings its default unit size in the same step (it used to be two setter calls).
- **One drag = one step:** the gesture lasts while a pointer is held down on the map, and ends on release (the pending frame is flushed first) or terra-draw's select `finish`. Without a held pointer, 400 ms idle ends it.
  - Found in the browser run: the headless page took about 800 ms per frame during a drag (each change recomputes the site and designs), so an idle-only rule made a 20-move drag into 16 steps. A slow laptop would do the same.
- **Undo puts the plot back without moving the camera** (`load.fit = false`). The map echoes the ring back through `onPlotChange`; an unchanged ring (within 1e-7°) adds nothing.
- **Keyboard:** one handler in `App`, routed by the pure `routeKey` (Z, Shift+Z, Ctrl+Y; R and A for rotate later). It ignores text fields (they keep their own undo) and plot drawing. The editor's own listener is gone.
- **The onboarding tour's changes are not steps** (`setSilently`): the tour sets W and the building type and restores them afterwards.
- **Feedback:** a toast ("Undid: move corner"), not the message area under the header: the bin needs the same toast with an Undo action.
- **Browser check** (`scripts/library.mjs` L): drag a corner = one "Move corner" step; Cmd+Z restores the exact ring; the restore adds no step; Shift+Cmd+Z redoes; reset is one step and the panel ↶ undoes it; road width typed 7 → 9 → 14 is one step "Road width 12 → 14 m".

## Bin for deleted designs (2026-12-05, undo-bin-rotate spec §3)

- **Storage:** one optional field on `MyDesign`, `deletedAt` (ISO time; set = in the bin). The key stays `bkk-designs-v1` and old data loads unchanged, so there is no migration.
- **Pure functions** in `design/mine.ts`, all tested: `trashDesign`, `untrashDesign`, `deleteForever` (only for a design in the bin), `emptyBin`, `purgeBin` (more than 30 days in the bin; runs on load).
- **Designs in the bin are left out** of the library, gallery, ranking, compare and share links, so `sel=my-3` for a binned design gives the usual "not found". Their ids stay taken (`nextId` counts them), so a restore never clashes with a newer design.
- **UI:** Delete is one click: the design goes to the bin and a toast says "Moved ‘X’ to the bin. Undo" for 8 s. The old in-place "Delete?" confirmation is gone. The bin lists only this plot's designs, newest first. *Delete forever* and *Empty bin* ask in place ("This can't be undone.").
  - *Empty bin* empties this plot's bin only (the bin shows only this plot), so it doesn't use `emptyBin`, which empties every plot's.
- **Not undone by Cmd+Z** (spec decision): Cmd+Z stays with the plot and settings. Deletion is undone through the toast and the bin.
- **Browser check** (`scripts/library.mjs` F): delete → in the bin and out of the library → toast Undo → back; delete → Restore from the bin → back; delete → Delete forever asks in place → gone.

## Rotate tool (2026-12-05, undo-bin-rotate spec §4)

- **Maths** (`editor/transform.ts`, tested): `rotateRing`, `rotateBand` (outline and holes), `rotateBands(d, sel, deg)`, `pivotOf` (a band: its centroid; the whole building: the centroid of its largest ground-level band, one pivot for all bands so they stay stacked), `snapAngle`, `wrapDeg`. Degrees are anticlockwise-positive in local metres.
- **Mode** (`editor/useRotate.ts`): a pure reducer (idle → rotating → confirmed | idle). Typed digits win over the pointer; the pointer angle is measured from where it was when R was pressed (or its first position), across the ±180° seam; Shift snaps to 15°.
- **App:** R (no modifier, focus not in a field) starts rotating the selection; A selects the whole building. While rotating the editor's present step is replaced with the turned design at most every 100 ms (live 3D and checklist); confirm puts the original back as the present and pushes the turned one as a step ("Rotate Tower +90°"); Esc or right-click puts it back with no step. Pointer → `map.unproject` → local metres → bearing about the pivot, so it is right at any pitch and bearing.
- **Map:** a GeoJSON overlay (turning outlines, pivot, dashed guide line, arc) and an HTML label at the cursor. Map pan and rotation are paused while rotating; terra-draw goes static.
  - **Deviation:** the spec had the turning outline go through the band's terra-draw feature. The overlay draws it instead, and the band's terra-draw feature is taken off the map while rotating: re-adding a terra-draw feature every frame is slower, and its echo had to be filtered anyway (below).
- **terra-draw keys:** its select-mode rotate (Ctrl+R, which also reloads the page) and scale keys are off, and so is its Delete key (default `Delete`), which removes the selected feature, the plot or band outline, from the drawing tool (not verified in a browser what the app then showed; turned off rather than handled).
- **The plot is now really locked while the editor is open:** terra-draw is in its static mode unless a band outline is being edited (before, with no band selected, the plot's corners could still be dragged).
- **Two echo bugs found by the browser run, fixed:**
  - when an outline is put into terra-draw, terra-draw echoes it back through `onBandChange` rounded to about 1 mm; that was recorded as an "Edit outline" step. Echoes within 1 cm of the current outline are now ignored.
  - the band ring given to the map was memoised on its reload token only, so after Esc the map got the stale rotated ring back and its echo moved the band. The ring now always follows the band; the token only says when to reload.
- **Browser check** (`scripts/library.mjs` M): R 90 Enter turns the tower band +90° about its centroid as one labelled step; Cmd+Z puts it back; R with the mouse turns it live and Esc restores it with no step; ↺ 90° on the whole building keeps every band's offset.

## Corner plots and dual carriageways (2026-12-05, from the reality check)

The reality check (below) found two engine errors that a judge drawing a plot on Sukhumvit would hit:
- **Sukhumvit was 14 m.** OSM maps it as two one-way ways of 3 lanes; the estimate took one carriageway (3 × 3.25 + 4). `estimateFrontWidth` (`data/site.ts`) now looks for the other carriageway: a one-way way with the same name, parallel, 5–60 m across, measured square to the road at the frontage. W = centreline spacing + half of each carriageway + 4 m footpaths: Sukhumvit at Soi 59 is 26 m (spacing 11 m). That is below the ~30 m the reality check read from OSM, but above 18 m, so the 30,000 m² cap (H1) no longer applies wrongly. A tagged `width` still wins.
- **Corner plots picked the soi.** `autoFrontage` keeps the nearest road (ข้อ 49) unless the plot is on a corner: two frontages on different roads, not parallel, the other road wider. Then the wider road governs (MR 55 ข้อ 46), **only if** the plot's side on the narrower road is ≤ 60 m. The relief limits the *building's* length along the narrower road to 60 m; the plot side is an upper bound for it, so the check is conservative (a 70 m-deep corner plot keeps the soi even if the building would fit). The panel says why: "auto: corner plot, the wider road governs (MR 55 ข้อ 46). Soi Sukhumvit 59: 6 m, plot side along it 55 m ≤ 60 m". The frontage can still be overridden.
- A frontage is a plot edge whose road runs along it (≤ 25°) within W/2 + 15 m of its midpoint.
- **R6** reading updated (it was "corner relief is a flag only"). Parallel-road relief (ข้อ 45) stays a flag. No rule values changed; golden tests unchanged.
- **Tests:** `site.test.ts` (Soi 59 corner: 26 m, corner pick, > 60 m keeps the soi, default plot unchanged); `library.mjs` R (in the app: Sukhumvit governs, 24–32 m, a tower passes). The 60 m limit is strict: a plot side of exactly 60 m can tip over after coordinate rounding.

## Left out of the undo/bin/rotate spec (2026-12-05)

- **Design versions** (every Save kept as v1, v2, v3 with compare and restore) and **editor drafts that survive a reload** were left out to fit the deadline. Saving a design replaces it; the bin and toast Undo cover the riskiest loss (a delete), and the browser's leave-page warning covers an unsaved editor.

## Gap fixes §10.1 and §10.3 (2026-12-05, undo-bin-rotate spec)

- **§10.1 Local-only designs in a share link:** `isLocalOnly(sel)` in `share.ts` (`my-<n>`). *Copy link* with one of *My designs* selected (or as the compare pick) copies the link as usual and shows a 12 s toast: saved only in this browser, the link opens the plot and settings, [Download design]. The tooltip says so too. A recipient whose browser doesn't have `sel=my-<n>` gets "This link points at a design saved in someone else's browser…" (before, nothing was selected and nothing was said); if it is in their own bin, they are told to restore it.
- **§10.3 Estimated road width:** `roadPrompt(view, W, wIsUser, detail)` in `ui/roadPrompt.ts` (tested). It reads the high-rise card's H1 row and `wIsUser`, no new rule logic: H1 fails with an estimated W < 10 m → "The road width is estimated (6 m, from the road class, residential). A tower needs at least 10 m. Measure the right-of-way, then [Enter the road width]"; an estimated W ≥ 10 m with a passing tower → "This tower passes only if the estimated 12 m road width is right."
  - The prompt sits under the two design cards (the cards are buttons, so it can't go inside one).
  - The road width was a slider only; a number field "Measured right-of-way: [ ] m" was added for a typed value (Enter or leaving the field applies it, one undo step). The prompt's button scrolls to it and focuses it.
- **Test runs in parallel:** the browser scripts take `CDP_PORT` (each had a fixed Chrome debugging port).

## Rule registry and rule guide (2026-12-05, spec `docs/superpowers/specs/2026-12-05-rule-registry-guide-jurisdictions-design.md`, Part A)

### Registries
- **Types:** `regulation/types.ts`.
- **Concepts:** `regulation/concepts.ts`, 36 jurisdiction-neutral concepts. `aka` holds general terms only.
- **Open questions:** `regulation/openQuestions.ts`, one-line summaries of R1–R27. `research/OPEN-QUESTIONS.md` stays the record.
- **Bangkok data:** under `jurisdictions/th/`, one file per instrument, composed in `th/bangkok/profile.ts` (`BANGKOK`).
  - B4, B5 and L1 live in `national/mr55.ts`, not `bylaw2544.ts` as the spec's tree has it: their primary source is MR 55, and each instance id starts with its file's instrument.
- **Rule values:** every rules-table value is copied byte for byte (a test checks this).
- **Open questions per rule:** the union of the rules table and the spec's §5.1 table. Z6 adds R23/R24; B6 adds R21/R22. S5, a sources question, sits in B7's note.
- **Dates:** `effectiveFrom` is set only where a research file states it (Plan 2556).
- **Part B not started:** the engine still reads `rules/y10.ts`. The registries drive the UI only.

### Codes and aliases (spec §7)
- **Geometry and data checks:** P1 → **G1** (building inside the plot), P0 → **G2** (zone supported), B2r → **G3** (governing road identified), P6 → **G4** (plot inside one zone).
  - P6 isn't in the spec's table; it follows the same rule.
  - This rename was committed alone. Every golden status, actual, limit and number is unchanged; only the G1 label text changed.
- **Modelling assumptions:** **M1** parapet 1.2 m, **M2** 30 m² per stall, **M3** 45 m² unit. M is a new prefix: a letter that means nothing else in the app.
- **H6** is an alias of B3: one instance. The engine's `L1–L3` row id is an alias of L1.
- **Preset ids:** `L-…` → `low-…`, `H-…` → `tower-…`, `X-…` → `mistake-…`. For example `L-courtyard` → `low-courtyard`, `H-point-tower` → `tower-point`, `L-shape` → `low-l-shape`.
  - Old ids stay as aliases (`design/ids.ts`). Share links decode them, and a test covers it.
  - A and B keep their ids, so `sel=A` and `sel=B` still work. They are shown by name ("Low-rise block", "Tower on podium"); headlines, tour captions and the rules panel no longer print "Design A/B".
- **Confidence:** shown as words ("legal text", "secondary source", "our assumption") instead of T/S/A.

### UI
- **`RuleChip`:** monospace, coloured by concept group.
  - Hover or focus shows a card: title, plain line, this plot's value, confidence and source. The card follows the chip on scroll.
  - Click opens the guide at that entry. Touch: tap shows the card, a second tap opens the entry. Esc closes the card.
- **Where the chips are:** checklist rows (a new code column), the binding line, the failing list, verdict headlines, the rules table, the Z4 inspector (OQ R18), assumption labels, the legend, compare rows and gallery cards.
  - Library rows keep plain text, because the row is itself a button.
  - 3D map labels stay plain text.
- **Guide drawer:**
  - opens from the chips, the "§ Rule guide" button in the header and the help menu (`Controls.openGuide`);
  - has search (code, alias, title, value, concept, aka, clause such as "ข้อ 49", open questions) and three tabs: Concepts with six schematic SVG diagrams, Laws (national → plan; the draft 4th revision is marked "Draft, not in force") and A–Z (a code key, then every code, alias and OQ);
  - shows each rule's value for this plot, taken from `engine/explain.ts`, the same strings as the rules table.
- **Header:** "Bangkok · Comprehensive Plan 2556 · ย.10 · researched from primary texts". For another zone it shows "Zone ย.X: not covered: rules for illustration only". "v0.1 learning tool" is removed.

### Tests
- `regulation/registry.test.ts`: references resolve; codes are unique; texts exist; laws cite a source; R1–R27 are all present; rules-table values match; documents exist; the draft has no instances. Every code the app emits resolves: checklists, bindings, context rows and rules-table keys across 6 uses × 3 road widths × A, B and all presets.
- `guide/model.test.ts`: A–Z completeness; concepts and laws coverage; lookup of aliases and "OQ R18"; search by code, clause (ข้อ 49), aka (FSI) and word (sky); value here for Z1, B1 and H3.
- `share.test.ts`: old preset ids in links.
- `scripts/breakit.mjs` 20–25:
  - a chip shows its card, and a click opens the guide at H3;
  - search "sky" and the Laws tab with the draft marked;
  - a ย.9 plot shows "not covered";
  - `sel=L-courtyard` still selects the courtyard block.


## No WebGL (2026-12-05, undo-bin-rotate spec §10.4)

- **On start:** App tests WebGL once with `hasWebGL()` (`map/webgl.ts`) and passes it to `MapView` (`webgl` prop; MapView tests it itself if the prop is left out). Without WebGL no MapLibre map, terra-draw or three.js layer is created; the map area shows the spec's message ("This browser can't show the 3D map …") as a card, with no legend.
  - If the test passes but `new maplibregl.Map` still throws (no context for its canvas), MapView catches it (`console.warn`) and shows the same message. The onboarding doesn't learn of this case (App's test said yes), so a first visit would still get the welcome card (its backdrop just doesn't orbit); not handled further.
- **The panel works from the plot alone:** the plot already lives in App's work history (`initialPlot` = link plot or default), so `site`, the designs, the library and the checklists compute without the map. Import, reset, links, road width, building type, undo/redo all work. Map-only buttons (Draw new plot, Zoom to plot, plan view, Orbit, camera presets) do nothing; they are left as they are.
- **Onboarding (choice):** without WebGL there is no welcome card and no tour (both play on the map, and `controls.map` would throw "map not ready"; the tour would sit on "Loading the map…" for 10 s and then fall back). `useOnboarding(map)` starts in `idle` instead of `welcome`/`tour` (also for `?tour=1`), `tour()` opens the step-by-step guide instead, and the Help menu, the "New here?" nudge and the "You're set" toast don't offer the tour. The 7-step guide works (it points at panel elements only).
- **Lost context during use:** MapView listens for `webglcontextlost` on the map canvas and shows "The 3D view stopped (the graphics card reset it). [Reload the view]" over the map; the button calls `location.reload()` (the URL holds the plot and settings; the undo history is lost). The listener is removed before `map.remove()`, which loses the context on purpose (React StrictMode remounts the map in dev, which would otherwise show the card on every load: checked by commenting the removal out, when scenario B failed).
- **Browser check** (`scripts/nowebgl.mjs`): A, Chrome with `--disable-webgl --disable-webgl2 --disable-3d-apis` (the page confirms `getContext('webgl'/'webgl2')` is null): the message shows, no map, no welcome/tour (fresh profile, and `?tour=1`), verdicts for the default plot, a typed road width changes the cards, Help offers the guide but not the tour and the guide opens, an imported plot is assessed and its link loads it again, no console errors. B, Chrome with WebGL (SwiftShader): no card on a normal load; `WEBGL_lose_context.loseContext()` shows the card; *Reload the view* reloads with W from the URL. C, the same Chrome with MapLibre's canvas refused a context (`getContext` patched): the same message, no console errors.
- **`scripts/library.mjs` hung after section M** (seen on this branch and on other runs of the same script): M leaves the editor with an unsaved rotation, so N's `Page.navigate` opens a "Leave site?" (beforeunload) dialog and never returns. The script now accepts beforeunload dialogs (`Page.javascriptDialogOpening` → `Page.handleJavaScriptDialog`), and counts any alert/confirm/prompt as an error.

## Reality check (2026-12-05)

Research notes for undo-bin-rotate spec §10.6. Nothing here ships: no preset, label or verdict on a named building appears in the UI, exports or screenshots. The engine was used as it is (`computeSite`, `rankFrontage`, `estimateRoadWidth`, `checkZone`), from a throwaway vitest script that has been deleted. Every conclusion is about **our engine and our reading of the rules**, never about whether a building is lawful. "Likely reason" means a likely reason, not a finding.

### Method

- **Towers:** taken from `buildings.geojson` by OSM name, with a `height` or `building:levels` tag. Each footprint centroid is in ย.10 (`zoneAt`).
- **Plot (a guess for every tower):** there was no imagery, so each plot comes from OSM only. A side on a road runs along the road edge: the centreline offset by half the class-default width, or by about 8 m for the Sukhumvit kerb (half a 3-lane carriageway plus a footpath). A side facing a neighbour runs midway between the two footprints. A side with nothing mapped is marked "not tested".
- **Road width W:** first the app's automatic pick (top `rankFrontage` edge with `estimateRoadWidth`). Then the Sukhumvit edge with the app's own estimate, 14 m, which covers one one-way carriageway. Then Sukhumvit at about 30 m, measured from OSM: the two carriageway centrelines are about 11–12 m apart, plus half of each 3-lane carriageway and the footpaths. That is a rough reading, not a survey.
- **Real height:** the OSM `height` tag if there is one, otherwise floors × 3.2 m.
- **B2:** the sky plane 2·(W + d) at the outline's nearest point to the frontage (d_front), and the d the real height would need.
- **Z1 floor area:** OSM outline area × floors, an upper bound because it treats the outline as every floor. Where there is a height tag, height ÷ 3.2 × outline is also given. The limit compared is 8 × the guessed plot.
- **H3/H4:** the smallest gap from the OSM outline to each guessed boundary, against 6 m.
- **Plot sizes and completion years:** from property-listing sites (DDproperty, FazWaz, Thailand-Property, Nation/Bangkok Post PR). They are not authoritative and are marked "listing".

| Tower (OSM id) | OSM tags | Outline m² | Guessed plot m² (listing) | Built (listing) |
|---|---|---|---|---|
| Hyde Heritage Thonglor (w1067654886) | 45 levels, no height | 1,647 | 4,034 (≈ 4,070: 2-2-18 rai) | 2022, so 2013 plan |
| The Madison (w253416405) | 36 levels, height 140 | 2,106 | 4,349 (≈ 3,920: 2-1-80 rai) | 2006/07 |
| Fullerton (w324275318) | 37 levels, height 163 m | 1,282 | 5,183 (≈ 3,620: 905 sq wah) | 2006 |
| Waterford Diamond Tower (w76510915) | 46 levels, no height | 2,234 | 3,735 (≈ 3,320: 2-0-30 rai) | 1997–99 |

**The Marque Sukhumvit was not checked.** It sits on the west edge of the OSM extract (bbox w = 100.571; its outline crosses that edge), so the roads and neighbours to its west (the Soi 39 side) are missing. A plot guess there would have only one side.

### Hyde Heritage Thonglor (the only one likely permitted under the 2013 plan)

- **Plot guess:** a corner plot. Soi 59 is on the west and Sukhumvit on the south. The east side runs along lane w1548737589 (centreline) and the north side along lane w872851241. Area 4,034 m², close to the listing's ≈ 4,070 m². Two of the road-side vertices fall in the digitisation's unzoned road corridor, so `checkZone` flags a boundary crossing (see observation 4).
- **H1:**
  - **App's automatic pick: Soi 59, W = 6 (class default). H1 fails.** Inconsistent; likely reason: our road choice (observation 1, R6).
  - On the Sukhumvit edge (47 m frontage): at W = 14, H1 passes but the floor-area cap is 30,000 m² (H1 needs a road of 18 m or more above that). At W = 30, H1 passes and FAR 8 caps the floor area.
- **B2 (Sukhumvit, W = 30):** the outline comes to d = 7.6 m from the kerb, where the plane allows 75 m. The estimated 144 m would need d ≥ 42 m. The outline runs from d = 7.6 to 76.9 m, so its back half clears the plane (214 m allowed there).
  - Inconsistent for the OSM outline as one prism. Likely reason: the outline is the base or podium, and the tower stands further back. A press article mentions 8 floors of common areas. Only imagery can confirm it.
  - With the app's automatic road (Soi 59, W = 6), the plane allows 25 m at the front.
  - MR 55 ข้อ 46 corner relief (the wider road governs) is only a flag in the engine (R6). Its 60 m limit on length along the narrower road is near the edge here: the outline is about 64 m along Soi 59.
- **Z1:** 45 × 1,647 = 74,116 m² against 8 × 4,034 = 32,272 m² (38,726 m² at 9.6).
  - Inconsistent on the outline. Consistent if the typical floor averages ≤ ~720 m² (FAR 8) or ≤ ~860 m² (FAR 9.6, with a bonus, R4).
  - Likely reason: the OSM outline is the podium, not the typical floor. 311 units over 45 floors is about 7 units a floor, which suits a floor of that size.
  - R2 (parking counts toward FAR) and the two basements push the other way.
- **H3/H4:** gaps of 7.6 m (south), 8.8 m (east), 15.1 m (north) and 6.5 m (west). **Consistent.** This is a weak test: two sides are lane guesses, and the west gap is only 0.5 m over 6 m.

### The Madison

- **Plot guess:** a corner plot. Sukhumvit is on the south and Soi 41 on the east. The west side runs along the centreline of service lane w1367269561 (between the tower and S-Metro). The north side is unknown, so it was put 6 m off the face and is not tested. Area 4,349 m², more than the listing's ≈ 3,920 m², so the north side is probably too generous.
- **H1:**
  - **App's automatic pick: Soi 41, W = 6. H1 fails.** Inconsistent; likely reason: our road choice (observation 1, R6).
  - On the Sukhumvit edge (46 m): at W = 14, H1 passes but the cap is 30,000 m². At W = 30, H1 passes.
- **B2 (Sukhumvit, W = 30):** d_front = 9.6 m, where the plane allows 79 m. The tagged 140 m would need d ≥ 40 m. The outline runs from d = 9.6 to 92.8 m.
  - Inconsistent as one prism. Likely reason: the outline is podium and tower together, and the tag may include a roof crown (R5: we measure B2 to the highest point).
  - B2 is a building-control rule (bylaw ข้อ 49 / MR 55 ข้อ 44), so the plan's era is not a likely reason here.
- **Z1:** 36 × 2,106 = 75,813 m², or 140 ÷ 3.2 × 2,106 = 92,134 m², against 8 × 4,349 = 34,792 m² (31,360 m² on the listing area). Inconsistent. Likely reasons:
  - it was permitted under the 1999 plan or earlier (built 2006/07);
  - the outline is the podium, not the typical floor.
- **H3/H4:** gaps of 9.6 m (south), 8.7 m (east) and 6.4 m (west). The north side is not tested. **Consistent under the guess.** The west gap drops to about 4.4 m if the whole service lane belongs to the neighbour.

### Fullerton

- **Plot guess:** Sukhumvit is on the south and Soi Chumbala (`highway=service`) on the west. The east side runs at x = 36 m, beyond driveway w1286197094. The north side runs midway to the small building to the north. Area 5,183 m², against the listing's ≈ 3,620 m². The guess is too big; the triangle along Sukhumvit to the south-east is probably not part of the plot.
- **H1:** the app's automatic pick is Sukhumvit at W = 14. H1 passes, but the cap is 30,000 m². At W = 30 the cap is FAR 8. **Consistent** at both widths; the cap at W = 14 is covered under Z1 below.
- **B2 (W = 30):** d_front = 25.4 m, where the plane allows 111 m. At W = 14 it allows 79 m.
  - Against the tagged 163 m: inconsistent; it would need d ≥ 51.5 m.
  - Against 37 × 3.2 = 118 m: it would need d ≥ 29 m, which is within the error of our W and kerb line, so this is close to consistent.
  - Likely reason for the gap: the 163 m tag includes a crown, or the tag is wrong. 37 levels at 4.4 m each is tall for flats. Under R5 a real crown would count toward B2.
- **Z1:** 37 × 1,282 = 47,441 m², or 65,311 m² from the tag.
  - On the guessed plot the limit is 41,464 m² (49,757 m² at 9.6). The floors-based figure is consistent only with the bonus.
  - On the listing area (28,960 m², or 34,752 m² at 9.6) it is inconsistent.
  - At the app's W = 14 the 30,000 m² cap is also exceeded. Likely reason: the one-carriageway width estimate (observation 2).
  - Likely reasons overall: it was permitted under the 1999 plan (built 2006), or the typical floor is smaller than the outline.
- **H3/H4:** 2.2 m to the assumed east edge of Soi Chumbala (4.2 m to its centreline), 15 m (east), 6.3 m (north, a guess) and 28.6 m (south). **Inconsistent on the west.** Likely reasons:
  - Soi Chumbala is a private lane on the same plot or on an amalgamated plot, so the boundary lies beyond it. Its far edge is about 6.2 m from the outline.
  - The OSM outline is offset by a few metres, which is common for outlines traced from imagery.

### Waterford Diamond Tower

- **Plot guess:** a rectangle. The east, south and west sides run midway to the neighbouring footprints (The Capital, the buildings to the south, G.M. Mansion). The north side runs along the south edge of service lane w762773205, which leads to Soi 30/1. Area 3,735 m², against the listing's ≈ 3,320 m².
  - No side of the guess touches a public road: The Capital stands between the tower and Soi 30/1. Access is by lanes w762773205 or w872859286.
- **H1:**
  - The app's automatic pick is Soi 30/1 at W = 6 (class default; OSM has no width tag). Every nearby road is a residential or service way at its class default, so H1 fails whichever is picked.
  - Inconsistent. Likely reasons:
    - The permit likely predates the current access rule (MR 50 amended it in 1997; built 1997–99), not verified.
    - Soi 30/1 is wider than its 6 m class default.
- **B2:** even with a hypothetical 10 m road on the north lane, d_front = 15.9 m gives 52 m against about 147 m. Measured to the far side of Soi 30/1 (about 28 m from the east face), the plane allows about 55 m. Inconsistent. Likely reason: the permit predates the rules we encode; the dates were not checked.
- **Z1:** 46 × 2,234 = 102,762 m² against 8 × 3,735 = 29,880 m², 3.4 times the limit. Inconsistent. Likely reasons:
  - it was permitted before the 1999 plan, which introduced plan FAR limits of this kind (from memory, not checked);
  - the outline includes a podium.
- **H3/H4:** 3.9 m (west), 4.9 m (east) and 4.4 m (south), all midway guesses, and 15.9 m (north).
  - The east and south could still work if the boundary sat 6 m from the tower and closer to the low neighbours.
  - The west cannot. G.M. Mansion (OSM `building:levels=20`, so also over 23 m) is about 7 m from the tower's west face. No boundary line gives both buildings 6 m.
  - Inconsistent. Likely reasons: the permits predate MR 33 or fall under its transitional rules, or the levels tag is wrong. This cannot be told apart from here.

### Engine observations (logged, not changed)

1. **The automatic road pick makes H1 fail on Sukhumvit corner plots.**
   - `rankFrontage` scores each plot edge by the distance from its midpoint to the nearest road centreline. On both corner plots (Hyde with Soi 59, The Madison with Soi 41) the long soi edge wins, at its 6 m class default, so H1 fails even though the plot has 46–47 m on Sukhumvit.
   - The engine uses one road for both H1 and B2. MR 33's access test (H1) reads as "frontage on a road of 10 m or more", which any adjoining road can satisfy. B2 uses the nearest road, with corner relief.
   - Separating the two, with H1 taking the best adjoining road and B2 the nearest one plus the relief flag, would remove this false fail. It is a reading-of-rules change (R6), so it is left for a decision. Today the user can override the frontage by hand.
2. **The dual-carriageway width estimate caps floor area on Sukhumvit.** Sukhumvit is mapped as two one-way ways, each estimated at 14 m (already noted under "W estimate"). On all three Sukhumvit plots this makes the H1 cap of 30,000 m² for roads under 18 m bind, where the right-of-way is about 30 m and FAR 8 would bind instead.
3. **The B2 comparison is weak with OSM outlines.** An OSM outline has one height, so the podium and tower come as one prism. All three Sukhumvit towers break the 2:1 plane at the front of their outline and clear it at the back. A real test needs the tower outline separate from the podium.
4. **The road-side vertices of a kerb-drawn plot fall in the digitisation's unzoned road corridor** (Hyde, Fullerton). `checkZone` then reports a boundary crossing into "(unzoned)". A plot drawn to the kerb in the app would show the same warning. The digitisation's ย.10 edge sits a few metres inside our kerb guess; this is not a zone question.
5. **R10 is untested** (the arterial-road frontage strips). Three of the four plots front Sukhumvit, which is exactly the case it covers.

### Not verified

- **Plots:** every plot is a guess from OSM geometry; none was checked against imagery or land records.
- **Listing figures:** plot sizes and completion years come from listing and PR sites. Permit dates, which are what decide the plan era, were not found.
- **Sukhumvit W of about 30 m:** a reading of OSM geometry, not a survey.
- **Tags and outlines:** OSM height and levels tags, and the outlines, were taken as they are.
- **The Marque Sukhumvit:** not run (edge of the extract).
## Designs for an earlier plot shape (2026-12-05, undo-bin-rotate spec §10.2)

- **Why:** *My designs* are filed by `plotHashOf(plot)` (centroid to about 10 m, area to 20 m²). Moving one corner changes the hash, so designs saved for the old shape left the list without a word.
- **Pure functions** in `design/mine.ts`, tested: `parsePlotHash` (the hash back into centroid and area), `nearbyDesigns(all, plotHash, maxDistM = 50)` (not in the bin, not filed under `plotHash`, centroid within 50 m; the distance uses the hash's 4-decimal centroid, so it is only good to about 10 m) and `refileDesign(all, id, plotHash)` (changes only `plot`).
- **UI** (`ui/EarlierShape.tsx`, placed by App as `earlierSlot` and shown by `LibraryList` at the end of *My designs*): "N designs are saved for an earlier shape of this plot. [Show]". Each row:
  - *Check on this plot*: `refileDesign` to the current hash; toast "Moved ‘X’ to this plot." with Undo (files it back).
  - *Open its plot*: loads the file's own `file.plot` through `placeImported` as one work-history step, "Load plot of ‘X’", so Cmd+Z returns. Like any plot import it puts frontage and road width back to auto. Hidden when the file has no plot.
- **Interpretation:** the spec says "when the list is non-empty". It is read as "when there are nearby designs": the line shows even when no design is filed under the current plot (then *My designs* holds just this line), because that is exactly the case after editing the plot of a one-design site. It ignores the library filter (Passing/Failing), since those designs are not checked here.
- **Not changed:** the bin still lists only the current plot's designs. A design of a neighbouring plot within 50 m also shows here; the spec accepts that.
- **Browser check** (`scripts/library.mjs` Q): save a design, drag a plot corner 30 m → the line shows; Show → Open its plot is one step "Load plot of ‘…’" and the design is back; Cmd+Z → the moved shape and the line again; Check on this plot → in the list, only `plot` changed, toast with Undo → filed back. `library.mjs` also takes `CDP_PORT` (default 9337) so parallel runs don't clash.

## Plots outside ย.10 (2026-12-05, undo-bin-rotate spec §10.5)

- **Zone in plain words** (`data/zoneLabel.ts`, from the data's `category` only): the header badge ("Zone ย.9 · high-density residential: not covered: rules for illustration only"), the zone section and the verdict headline ("NOT ASSESSED: this plot is in ย.9 (high-density residential). The rules are encoded for ย.10 only; the figures below use ย.10 rules for illustration."). `SiteContext` gains an optional `category`; the G2 row's "actual" uses the label too. Rule values are unchanged.
- **Move button** (`ZoneMove` in `ui/Panel.tsx`, under the verdict strip): *Move to a ย.10 plot nearby* when the zone isn't ย.10 or the plot crosses a boundary; *Move into the mapped area* (with "3D buildings and roads are mapped around Thong Lo and Ekkamai only.") when it is in ย.10 but outside the `osm-meta.json` bbox. Hidden until the zoning and the bbox have loaded.
  - It runs `placeInZone(plot, zoning, 'ย.10', bbox)` and places the result through `placeImported`: one work-history step, frontage and road width back to estimates, camera fit to the new plot. The ring is rounded to 1e-8° (~1 mm) first, because terra-draw refuses coordinates with more than 9 decimals.
  - After the move a green note says how far it went and "Its frontage and road width are estimated again: check them." It shows only while the plot is still that ring (so it goes with the next edit or an undo).
  - null → "This plot is too large to fit inside a ย.10 area here. [Use the default plot]" (the same action as *Reset to default plot*).
  - **Deviation:** the step label is "Move plot into ย.10" for the zone case, as specified, and "Move plot into the mapped area" for the mapped-area case (the move is the same function; the label says what the user clicked).
- **"Show ย.10 areas"** (View section): two MapLibre layers on one `zoning` source holding the whole zoning file, filtered to `zone == 'ย.10'`: a fill (accent #ff8a00, opacity 0.08) and a dashed accent outline, added first so they sit under the buildings and overlays. No labels. While the plot is outside ย.10 (other zone or crossing a boundary) the layer is on by itself; unticking it there holds only until the plot is back inside, which then shows the user's own choice again. The map legend gets a row "ย.10 areas (2013 plan, unofficial digitisation)" while the layer is shown.
- **Test hooks:** `MapApi.layerShown(id)`; `__gm.zoneAreas()` → `{ shown, fill, line }`.
- **Tests:** `engine/breakit.test.ts` checks the headline wording. `scripts/library.mjs` P: the default plot shifted into ย.9 (with `placeInZone`) shows the zone in words in the badge, zone section and headline, the layer and legend row are on; *Move to a ย.10 plot nearby* gives a ย.10 plot with no crossing as one step "Move plot into ย.10", assessed again with the note, layer back off; Cmd+Z puts it back in ย.9; the checkbox turns the layer off while outside; a ย.10 plot 1.3 km east of the extract offers *Move into the mapped area* and ends inside the bbox in ย.10.

## Second break-it pass (2026-12-05, fresh-eyes tester on the live site)

A tester who hadn't seen the code attacked the live site. Fixed, each with the tester's repro as a test (`geo/breakit2.test.ts`, `design/format.test.ts`, `share.test.ts`, `scripts/breakit.mjs` rows 26–29):
- **Small plots got the wrong zone.** `centroid()` ran the shoelace sum on raw lng/lat (100.x, 13.x), and the terms cancelled: a 2,000 m² plot's centre was off by 2.9 m, a 121 m² plot's by tens of metres, a tiny triangle's by kilometres. A 121 m² plot inside ย.10 showed "ย.9 · NOT ASSESSED"; a 402 m² ย.9 plot was assessed as ย.10. It now works relative to the first vertex (as `plotHashOf` already did). Golden values unchanged.
- **A 750 kB design file froze the tab for minutes, and again on every load** (saved designs are re-validated at start). 200 bands × 120 points went through the pairwise band-overlap test (O(bands² × points²), 64 s). Now: at most 60 bands per file (real designs use 2–20), and a bounding-box test before the exact one. The attack file is refused in 10 ms; 60 bands of 120 points validate in about 40 ms.
- **An import made before the map finished loading reverted to the start plot** after 6–7 s (the map's `load` handler placed `initialPlot`). It now places the plot as it is at that moment.
- **Design parameters in a link weren't clamped:** `dp=0.01,…` gave a 20-storey, 1 m building that PASSED. They are now clamped to the panel's slider ranges (unit size: the editor's 20–500 m²).
- **Malformed GeoJSON threw** (null features, string coordinates, `null`), and the import box kept the previous file's message. It now returns a readable error.
- **Corners that aren't numbers were dropped silently** (a 4-corner plot became a triangle); a note now says so. KML holes are reported like GeoJSON's.
- **A design file's own plot skipped plot validation** (it could be in Chiang Mai, 0 m², or self-touching). It now goes through `validatePlot`; if it fails, the design is checked on the current plot and the message says why.
- **A drawn or edited plot had no area limits** (a 1 m² triangle ran the whole panel). The same 20 m²–1 km² limits as an import now apply.
- **A pinched ("hourglass") plot was accepted:** `isSelfIntersecting` only caught proper crossings. It now also catches a corner touching another edge (scale-free tolerance), after dropping repeated corners (which the fuzz test uses).
- **"GFA ≤ 8 × 2,000 m² = 16,001 m²":** the plot was 2,000.1 m². Products now show the plot area to 0.1 m² when it isn't whole.
- **Names over 120 characters** are cut on import (rename already did this).
- Not changed: `w=0x10` reads as 16 (harmless). What held up is listed in the tester's report: bad links, a 5 MB GeoJSON, corrupted localStorage, the editor and rotate under stress, CSV sums.

## Layout and wording pass (2026-12-05)

Presentation only: no engine number, rule, verdict or checklist logic changed.

- **Phones (≤ 820 px):** the panel header is no longer sticky (it took about 195 px of a 333 px panel), and its building-type hint is a little smaller. MapLibre's attribution, which is compact on maps ≤ 640 px but starts open and wraps to three lines, is folded to its (i) button once the map is idle (`MapView.tsx`, one line).
- **Toast:** as wide as its text, up to `min(100%, 560px)` of a region inset 12 px each side; centred over the map on desktop (the region stops at `--ob-panel-w`) and raised to 56 px so it clears the attribution and the scale bar; at the bottom, full width at most, on phones.
- **Map labels** (`ThreeLayer.ts` `Labels.place`, `.scene-label`): at most 220 px wide and wrapping; slid inside the map (4 px margin) instead of cut off at the edge; they also keep clear of the gallery button, the zoom buttons and the legend (their rects are re-read every 30 frames). The overlap hiding is unchanged. With designs shown, the sky plane and envelope labels keep only their title line. Verdict text on the map is `mapHeadline()` (tested): the first sentence without its trailing rule citation and without the design's own name, cut to "<first clause>: see the checklist" past 72 characters. The panel keeps the full headline.
- **Tour bar on phones:** smaller padding and caption; while it is on, the panel gets 130 px of bottom padding so the cards can be scrolled clear of it (`body:has(.tour-bar)`).
- **Words:** the verdict strip shows the design name, never "A"/"B". One verdict vocabulary, `VERDICT_WORDS` in `design/library.ts` (PASS / CONDITIONAL / FAIL / NOT POSSIBLE HERE), used by the panel, the library list, the gallery and the compare table (the list had COND. and N/A). Library rows: "7 storeys · 22 m · 9,638 m² · FAR 4.8 · 160 units" (rooms for hotels). Tab title "What can I build here? · Bangkok".
- **Developer text removed:** "Engine x ms per rebuild"; "Re-run scripts/fetch-osm.mjs with a wider bbox" (now: the plot is outside the area where 3D buildings and roads are mapped; enter the road width by hand); "Point-in-polygon of the plot centroid…" (now: zone read at the plot's centre, from an unofficial digitisation of the 2013 plan).
- **Precision:** FAR to 1 decimal in summaries (strip, map labels, library, gallery, compare, tour caption); 2 decimals stay in the selected card's FAR row, the checklist and the editor totals (where 7.96 against 8.0 matters). Card height "slab 14.5 m · top 15.7 m". Rule guide C1 "slab 23.0 m"; the C1 rule value reads "slab height ≥ 23 m".
- **Outside ย.10** the building-type hint says the type rules are encoded for ย.10 only, instead of "Allowed at any size in ย.10…".
- **Legend** raised to 42 px from the bottom so it clears the attribution at 1280×720.
- **Rule codes in sentences:** plain words first, the code as a chip or in brackets: the road-width tier ("Road under 10 m: build at least 6 m from the road centreline (B1). No high-rise (H1)."), the regime cards (floor area cap, open space required, largest footprint), "binding C2" → "size set by C2", "Using the zone at the centroid (G4)" → "The zone at the plot's centre is used [G4]".
- **Test scripts updated for changed display text:** `nowebgl.mjs` finds the high-rise strip card by its name ("Tower on podium") instead of "B"; `breakit.mjs` 03 matches the new outside-data wording.

## Performance pass (2026-12-05)

From the perf audit (M2, Chrome CPU throttled 4×): a corner drag ran at 15–43 fps, and the road-width slider and building-type select took 92–162 ms from input to a painted frame. No result changes: every number, design, checklist and verdict is the same.

**What changed**
- **Map overlays** (`map/MapView.tsx`):
  - `plot`, `plot-edges` and `ground` are written at most once per frame, and only when their GeoJSON differs from what was last sent.
  - Those sources get `maxzoom: 17, tolerance: 0, buffer: 16`. A z17 tile unit is about 3.6 cm here, under a pixel up to z22. Tolerance 0 keeps every vertex. The buffer keeps the 12 px lines whole at tile edges.
    - Screenshots at z17, z19 and z21 match the old ones. At z23 the plot's frontage line sits about 1 px off terra-draw's outline.
    - A lower maxzoom (14–15) would round vertices to 15–29 cm. That is up to 7–15 cm, or 2–4 px, off at z21.
  - The hidden-buildings filter is sent only when the list of ids changes. Before, it was re-sent on every move with the same list, and each send re-laid out every building tile.
  - Release also listens to `pointercancel`.
- **Designs A and B are built once per (site, design parameters)** (`engine/designs.ts`). They are memoised per site object, keyed by the parameter values. The library's presets `A`, `B` and `mistake-over-far` reuse the app's builds. A meshless request returns the meshed result with `mesh: null`: the mesh is the only field `withMesh` changes.
- **The Z4 "smaller footprint" fix is lazy** (`engine/check.ts`). `openSpace.fixFootprint` is a getter: its 32-step bisection runs the first time the inspector or the CSV export reads it, from a copy of the footprint outline.
- **G1 and H4 per-plate subtractions are memoised by plate value** (`perPlateValue`, `engine/check.ts`). Design B builds a separate but equal plate array for every storey. The union inputs (`plates()`) and the band grouping are unchanged.
- **The heavy recompute follows the input after it is painted** (`useAfterPaint.ts`, used in `App.tsx`).
  - The plot, frontage, W, options and design parameters feed the site through a value that changes at most once per frame, in a task after the frame that shows the input. This covers the site, designs, library, `mineChecked` and the 3D view.
  - The slider, the number and the select move at once. When the input stops, everything is computed from the latest values, as before.
  - `controls.read()` returns the lagged site, about one frame behind.
- **The presets' background re-check waits while a pointer is held on the map**: the effect skips, and a running sliced run pauses (`runPresetsSliced(..., paused)`). It starts on release. A release after a pan, with no change, doesn't re-run it.
- **Site context:** `ctx` is a new object only when the zone answer changes. Before, every corner move made a new zone check, which re-judged both designs and rebuilt their 3D massing even though the designs hadn't changed.
- **`buildMassing`** keeps its last result per design, for the same sky and palette (`map/massing.ts`).

**Measured** with the audit's `perf.mjs` (rate 4, CDP 9381, `vite preview` on 5195, the build with the `__gm` / `__map` hook). Before and after runs alternated, because the machine was heavily loaded (load average 50–170 from other work). Medians are pooled over all runs: 8 before, 3 after.

| at CPU rate 4 | before | after |
|---|---|---|
| corner drag: fps | 32.9 | 31.2 |
| corner drag: p95 frame | 117 ms | 100 ms |
| corner drag: input ack (CDP move → handled), median | 67 ms | 45 ms |
| road-width slider, discrete steps: input → painted frame, median | 201 ms | 38 ms |
| road-width slider: until quiet, median | 215 ms | 148 ms |
| slider sweep 4 → 40 → 4 at 60 Hz: fps / p95 frame | 15.6 / 250 ms | 16.8 / 167 ms |
| building-type change: input → painted frame, median | 202 ms | 68 ms |
| building-type change: until quiet, median | 218 ms | 160 ms |

**One 80-step corner drag** (the audit's `count.mjs`):

| | before | after |
|---|---|---|
| `setData` per source (plot / plot-edges / ground) | 111 / 111 / 111 | 28 / 28 / 28 |
| tile `data` events, those three sources | 4,928 | 840 |
| building filters set | 162 | 3 |
| `triggerRepaint` | 8,086 | 3,295 |

`breakit.mjs` 09-rapid-w-sweep (120 road widths, one per frame, SwiftShader), base and this branch back to back: 98.6 s → 72.8 s.

**What the profile shows now:**
- During a drag the main thread is idle 57% of the sampled time. App code is under 6% (`ThreeLayer.render` 5%). Frame rate is now limited by drawing (MapLibre + three) and by terra-draw's own two sources, which are re-tiled on every move (1,122 data events each). So drag fps barely moved: the work that was removed was not what held the frames back on this loaded machine.
- After a slider step, what remains is one designB build (7.6%), meshes (5.4%), the 3D massing (5.4%) and the presets' re-check (11.6%, after a 150 ms pause, in 8 ms slices).

**Not done:**
- **(e), a cheaper designB storey loop.** Every storey needs its own plate, and `evaluateDesign` unions the plates.
  - Reusing one plate for the storeys the sky plane doesn't cut would hand the union fewer, shared inputs. Clipper's output vertex order, and so the last bits of areas, could then differ.
  - Bisecting on height still needs every storey's plate.
  - Neither can be shown bit-identical without a broader proof, so the loop is unchanged. After this pass, designB runs once per change instead of twice.
- **terra-draw's sources** (`td-point`, `td-polygon`): their options belong to the adapter.

**Tests:** `engine/perf-equivalence.test.ts` checks that the old and new paths give the same results:
- the old path (eager Z4 fix, per-array plate memo) and the new one give identical JSON for A, B and all 20 presets, on 34 plots (default at five widths, every building type, other design parameters, seeded fuzz plots);
- a memoised design (meshed, meshless, either order, other parameters) equals a fresh build.
