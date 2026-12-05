# Design library, guided editor, design import and agent workflow: design

Date: 2026-12-05 · Status: for handover to the coding agent · App: `app/` (live at https://aharshit123456.github.io/what-can-i-build-bangkok/)
Hard deadline: **2026-12-06 23:55 UTC.** Work in the priority order of §9 and stop at a cut line rather than ship something half-done.

## Goal

Today the app makes exactly two designs (A: low-rise block, B: tower on podium). On the default plot, B fails at every road width. That leaves the brief's "at least two designs **that fit**" unmet, and a developer can't find the biggest scheme that passes.

Turn the app from "two generated designs" into "**check any design against this plot**", with four ways to get a design in:

1. **Starter library:** about 20 preset designs, generated for whatever plot is loaded, ranked with passing designs first. They cover a range of cases, some passing and some failing.
2. **Guided editor:** the client builds their own scheme step by step (footprints and stacked floor bands) and sees it checked live.
3. **Import previous work:** a design file (JSON), or a DXF that follows a simple layer convention.
4. **The client's own agent with our tool:** the client's AI agent (Claude Code or similar) reads their DWG, DXF or PDF drawings and writes design files. It checks them with our engine in Node, makes variants, and hands the best ones to the app.

All four produce the same **design file** and go through the same **checker**. Everything still runs in the browser; the agent part is a CLI and skill in the repo, and the app has no backend.

## Non-goals

- No new zones and no rule changes. The rule values in `rules/y10.ts` and `rules/uses.ts` stay exactly as they are.
- No DWG, PDF, IFC or SKP parsing in the browser. The agent workflow covers those.
- No random or optimising generator. Presets are a fixed, documented list.
- No unit layouts or interiors. A design is massing only: floor outlines, heights and uses.

## Before you start

- The working tree has **uncommitted onboarding work** (`src/onboarding/`, plus edits to `App.tsx`, `MapView.tsx`, `ThreeLayer.ts`, `Panel.tsx` and `ImportExport.tsx`; spec in `docs/superpowers/specs/2026-12-05-onboarding-design.md`). Don't discard it. Finish or stabilise it, commit it, and only then start this work.
- **Every push to `main` deploys.** Work on a branch and merge to `main` only when tests pass and the work has had a real-browser check.
- Read `app/NOTES.md` (deviations, the Z4 inspector, break-it), `research/OPEN-QUESTIONS.md` (rule readings) and `src/engine/designs.ts` before changing the engine.

---

## 1. The design file: `bkk-design` v1

This is the single interchange format used by presets, the editor, imports, the agent and exports. It is JSON, validated with a hand-written validator (no new dependency) that returns readable errors.

```jsonc
{
  "format": "bkk-design",
  "version": 1,
  "name": "Twin bars, 7 storeys",
  "source": "preset:L-twin-bars",        // preset:<id> | editor | import:json | import:dxf | agent:<free text>
  "crs": "EPSG:4326",                     // EPSG:4326 (lng,lat) | EPSG:32647 (UTM 47N WGS 84) | EPSG:24047 (UTM 47N Indian 1975) | local
  "anchor": null,                         // required iff crs = local: { "lng": 100.58, "lat": 13.73, "rotationDeg": 0 }  (+x of the drawing → rotated ccw from east)
  "plot": null,                           // optional ring in the same crs; if present, the import offers to load it as the plot
  "use": "condo",                         // optional BuildingUse; default = the app's current building type
  "unitSize": 45,                         // optional, m² gross per unit/room; default = current slider value
  "basementParking": "auto",              // "auto" (sized to the requirement, as design A does today) | number of stalls | 0
  "bands": [
    { "name": "Podium", "outline": [[x, y], ...], "holes": [], "z0": 0, "floors": 4, "floorHeight": 3.0, "use": "parking" },
    { "name": "Tower",  "outline": [[x, y], ...], "holes": [], "z0": 12, "floors": 18, "floorHeight": 3.1, "use": "residential" }
  ],
  "notes": "free text, shown in the card"
}
```

- A **band** is a stack of identical floors: one outline (plus optional holes for courtyards), extruded `floors × floorHeight` from `z0`. Floor plans can vary by band: a stepped building is several bands.
- `use` is `residential | parking | retail`, the same as `Floor.use`. Here "residential" means the building's main use (office floor area for an office, rooms for a hotel), as in the engine today.
- **Validation:** `format` and `version` must match; at least one band; every outline must be a simple ring with ≥ 3 distinct points and no self-intersection (reuse the `validatePlot` logic from `geo/importPlot.ts`); `z0 ≥ 0`; `1 ≤ floors ≤ 150`; `2.4 ≤ floorHeight ≤ 8`; at most 200 floors in total; at most 120 vertices per outline. Bands may not overlap in 3D: the same z range with intersecting outlines is an error that names both bands. A gap between bands (a void or stilts) is allowed.
- **Conversion:** `design/convert.ts` turns any `crs` into the app's local metre frame (`LocalFrame`, origin 13.7242, 100.5785), using `geo/utm.ts` for UTM. Inverse functions write files back out in EPSG:4326, which is the default for export.
- **Export:** the app writes a `.bkk-design.json` for the selected design, in EPSG:4326 with the plot included.

Files: `app/src/design/format.ts` (types and validator), `app/src/design/convert.ts`, and tests for both.

## 2. One checker for any design: `checkDesign`

### 2.1 Refactor (the step everything else depends on)

Today, `designA` and `designB` in `engine/designs.ts` each **generate floors and build their own checklist**. Several rows are true only because of how each generator works. Examples: H4 is hard-coded "all floors ⊆ inset(P, 6)"; side distances are measured but containment within the plot is never checked; coverage is `floors[0].area`.

Split this into:

- `evaluateDesign(site, spec: DesignInput): DesignResult` (new, `engine/check.ts`). It takes floors that were already placed (`Floor[]` in local metres, plus `use`, `unitSize`, `basementParking`) and computes **every** row from the geometry. It makes no assumptions about where the floors came from.
- `designA` and `designB` only generate floors, then call `evaluateDesign`. They keep their current binding-rule notes; `evaluateDesign` accepts an optional `{ bindingRule, bindingNote }` from the generator.

**Regression gate (do this first):** before refactoring, add a golden test that serialises the full checklists (id, status, actual, limit), the stats and the areas of A and B for: the default plot at W = 6, 10, 12, 20; each of the six building types at W = 12; and the existing fuzz seeds (`FUZZ_N=30`). After the refactor, A and B must match exactly, **except** rows the refactor makes stricter, which must be listed in the test with the reason. A changed result has to be explained, not silently re-golden'd.

### 2.2 Regime

The regime comes from the design itself: **HIGH if slab height ≥ 23 m or total floor area (including parking and auto basement) ≥ 10,000 m²; otherwise LOW** (C1/C2). The rows that apply follow from it. A design no longer "chooses" its regime. Show the regime and the reason on the card.

### 2.3 Rows `evaluateDesign` must compute from geometry

These are the existing rows (`commonRows`, `skyRows`, `b8Row`, H1, C1/C2, B6, Z5/Z6, B7, O1/O2), generalised. Rows that are new or changed:

| Row | Rule | How |
|---|---|---|
| **P0** (new) | Every floor lies inside the plot | Area of (floor − plot) ≤ 0.01 m² for every floor; otherwise fail, naming the band and the area outside |
| B1 / L1–L3 (LOW) | Road setback and 3 m side distances | Same maths as today, run over every floor of every band |
| H3 (HIGH) | 6 m from every boundary | Same as today |
| **H4** (changed) | Fire road: 6 m ring unroofed | **Computed:** union of all floors (projected) ⊆ inset(P, 6), with tolerance 0.01 m². Any floor in the ring fails and names its band. Paved area for Z4 = (plot ∩ footprint ⊕ 6 m) − footprint, as today |
| **Coverage** (changed) | Used by Z3, B3, Z4 and FAR | Footprint = **union of all floors projected onto the ground** (overhangs count). Log this as a new open question (R25) in `research/OPEN-QUESTIONS.md`: the regulation may mean only the ground floor; projected is the conservative reading |
| B2 | Sky plane including parapet | Same formula, every floor |
| H1 | High-rise access gate | Applies when the regime is HIGH (frontage ≥ 12 m, road ≥ 10 m; ≥ 18 m if total > 30,000 m²) |
| B6 | Parking | Provided = floor(parking-band area / 30) + basement stalls. `"auto"` = basement sized to the requirement, shown as an "assumed provided" info row (as A today), with that area added to total floor area (and to FAR when R2 is on). A number is used as given; 0 means none |
| Z6 / Z5 | Use gate | As today, from the main-use area and the retail area |
| B7 | EIA | As today |
| B8 | Front open space | As today, on the union of the floors |
| H2 | 12 m access corridor | Still drawn only, not checked (unchanged; mention it on the card) |

`DesignResult.id` becomes `string`. The ids `'A'` and `'B'` stay valid and are kept for the presets that reproduce today's designs (§3). Update `Verdict.id` and the onboarding `DesignView` types to match. The B-specific branch in `designVerdict` (`d.id === 'B' && !site.high.allowed`) becomes "regime HIGH and `!site.high.allowed`".

`openSpaceBreakdown` (the Z4 inspector) works for any design. Its "shrink the footprint" fix shrinks the ground footprint, as it does today for B.

### 2.4 Performance

`evaluateDesign` without the mesh should take ≤ 5 ms for a 40-floor design on a laptop. Build the mesh lazily, only for designs that are being drawn.

## 3. Starter library: 20 presets

`app/src/design/presets.ts` exports `PRESETS: Preset[]`. Each preset has `{ id, name, family: 'low' | 'high' | 'lesson', intent: string, build(site, params) → DesignSpec | { notApplicable: string } }`. Presets are **deterministic**: same plot, same output. Each one is checked with `evaluateDesign`. Where a preset needs a shape, build it from what the engine already exposes: `site.low.designBase`, `site.high.designBase`, the sky plane, `shrinkTo`, `rearPart`, offsets and half-planes (move these helpers to `engine/shapes.ts` and export them).

| # | id | Family | Intent (the line shown on the card) |
|---|---|---|---|
| 1 | `A` (alias `L-slab`) | low | Today's design A, unchanged: the largest low-rise block under 23 m and 10,000 m² |
| 2 | `L-terraced` | low | Low-rise that steps back floor by floor to follow the sky plane instead of being trimmed by it |
| 3 | `L-courtyard` | low | Perimeter block around a planted courtyard (the hole = the largest inset that keeps plates ≥ 9 m deep); more planted ground for Z4 |
| 4 | `L-twin-bars` | low | Two parallel bars along the frontage with a planted gap |
| 5 | `L-shape` | low | L-shaped block hugging the rear and one side, leaving an open corner at the front |
| 6 | `L-retail-base` | low | Ground-floor retail plus residential above (shown for every use; Z6 decides) |
| 7 | `B` (alias `H-podium-tower`) | high | Today's design B, unchanged: podium of parking filling inset(P, 6), tower at the rear. Kept as is, because it shows the Z4 problem |
| 8 | `H-podium-tower-z4` | high | Same as B, with the podium shrunk to the inspector's largest footprint that passes Z4 (`largestFootprintForPlanting`) and the missing stalls moved to a basement |
| 9 | `H-point-tower` | high | Slim tower with no podium, all parking in the basement; maximum planted ground |
| 10 | `H-slab-tower` | high | Long, thin tower parallel to the frontage (depth ≤ 15 m), basement parking |
| 11 | `H-terraced-tower` | high | Tower in three steps that follow the sky plane, for a road-facing plot |
| 12 | `H-max-height` | high | The tallest tower for the GFA cap (smallest viable plate, 400 m²) |
| 13 | `H-max-gfa` | high | The largest GFA that passes: podium and tower sized by bisection on the GFA cap, re-checked with `evaluateDesign` (bisect only on plate area and floor count, not geometry search) |
| 14 | `H-midrise` | high | About 8–10 storeys, just over 23 m: the cheapest structure in the HIGH regime |
| 15 | `H-front-tower` | high | Tower at the front of the plot instead of the rear, to show the sky-plane cost |
| 16 | `H-retail-podium` | high | Retail on the podium ground floor, parking above, tower on top |
| 17 | `X-no-setback` | lesson | The whole plot extruded to FAR, ignoring setbacks. **Fails** P0, B1, H3/H4 and others: shows why the envelope exists |
| 18 | `X-tower-narrow-soi` | lesson | Tower on the current road even if it's below 10 m. **Fails** H1 when W < 10 (otherwise it passes and the card says the lesson doesn't apply) |
| 19 | `X-podium-over-fire-lane` | lesson | Podium built out to the 3 m side line. **Fails** H4 and shows the planting gain it was chasing |
| 20 | `X-over-far` | lesson | Design A plus floors until it exceeds the FAR cap. **Fails** Z1 |

Rules:
- "Lesson" presets are always labelled **"Common mistake"** with a striped chip, and they are never ranked above a real design.
- A preset that can't be built here (for example, HIGH presets where `high.designBase` is empty) returns `notApplicable` with a reason. Show it greyed out in the list, not hidden.
- Presets use the current building type and unit size, and default floor heights from `DEFAULT_DESIGN_PARAMS`. The existing design-parameter sliders still drive A and B.

**Ranking** in the list: real designs before lessons; then pass, then conditional, then fail, then not applicable; then counted GFA, descending. The top passing LOW design and the top passing HIGH design are **pinned** as the two headline cards where A and B are today. If no HIGH design passes, the second pinned card is the best LOW alternative, with a note explaining why no tower passes (from H1/Z4). This is what meets "at least two designs that fit" wherever two exist.

**Performance:** compute all 20 checks (without meshes) after edits **debounced to 150 ms**, and not during a vertex drag. Budget: ≤ 150 ms for all 20 on a laptop. If it's over budget, move preset evaluation into a Web Worker (manifold runs in workers). Meshes are built only for the selected design and the compare design.

## 4. UI: library panel, compare, my designs

- **Panel section "Designs"** replaces the current two cards:
  - the two pinned cards (above), then a collapsible **library list** of 20 rows: name, family chip, verdict chip, storeys, height, GFA, FAR, units, and the first failing rule;
  - filters: All / Passing / Failing / Mistakes.
- **Selecting** a row shows it in 3D (same massing renderer: `map/massing.ts` with `buildMassing`) and opens its checklist (the same component and order as today).
- **Compare:** shift-click (or a "compare" button) a second row. Both are drawn (selected solid, compare as a ghost outline), and a two-column diff shows only the rows that differ.
- **"Edit a copy"** on any card opens the guided editor (§5) seeded with that design.
- **"My designs":** edited and imported designs appear in their own group at the top of the list, are ranked with everything else, and persist in `localStorage` (key `bkk-designs-v1`, scoped by a rounded plot hash so they don't attach to a different plot). Each one can be renamed, deleted, or downloaded as `.bkk-design.json`.
- **Share URL:** `sel=` accepts any preset id (A and B keep working). A user design goes in the link as `design=` (deflate + base64url, via `CompressionStream`, which needs no dependency) only if it encodes to ≤ 1,500 chars; otherwise the link carries the plot only, and a note says "download the design file to share it".
- **CSV/GLB export** work for the selected design (and include the compare design, if any). The CSV gains a `design_id` column and `source`.
- **Onboarding:** the tour and guide keep selecting `A` and `B` (the aliases still exist). Add one guide step after the designs step: "Browse 20 starters, or build your own." Don't restructure the tour.

## 5. Guided editor

A focused editing mode (panel takes over, map stays live) with **four steps**. Every change re-runs `evaluateDesign` immediately: one design is about 5 ms, so there is no debounce while editing values. During a polygon drag, re-check on drag end plus at most every 100 ms.

1. **Start from:** a preset (dropdown, default = the selected card), "Blank" (one band = the LOW design base, 1 floor) or "Import" (§6).
2. **Shape the bands.** Bands are listed bottom-up as cards: name, use, z0 (auto-stacked on the band below unless unlocked), floors, floor height. Selecting a band puts its outline into a **second terra-draw instance** on the map (reuse the plot editor's setup; different colour; the plot itself stays locked while the editor is open). Buttons per band:
   - **Fit to envelope** (intersect with the regime's design base);
   - **Inset by…** (m);
   - **Copy outline from band below**;
   - **Add band above**; delete; move up and down.
   - Invalid geometry (self-intersection) is rejected with the same messages as plot import.
3. **Units and parking.** Unit size, `basementParking` (auto / number / none), building type (inherits the app's).
4. **Check.** The live checklist, failing rows first. Each failing row offers a **fix** where there is a deterministic one, shown before it's applied ("Apply" changes the design, and Undo is one click):

   | Failing | Suggested fix |
   |---|---|
   | P0 / B1 / L1–L3 / H3 / H4 | "Clip band X to the envelope", i.e. intersect it with the regime's design base |
   | B2 | "Trim band X to the sky plane": remove top floors until the margin ≥ 0, or cut each floor by the sky-plane half-plane, whichever keeps more area (show both numbers) |
   | Z1/Z2 FAR, C2, H1 30,000 m² | "Remove N top floors to fit the cap" |
   | Z4 | The inspector's footprint fix (§2.3), applied to the ground band |
   | B6 | "Set basement parking to auto (+N stalls)" |
   | Z6 | "Remove N floors of <use> to stay under the gate" |
   | H1 (road < 10 m / frontage < 12 m) | No automatic fix: explain it and suggest a LOW preset |

   Header: running totals (GFA, FAR, storeys, height, units, stalls) and the regime with its reason.

**Undo/redo:** an in-memory stack of design specs (cap 50), Ctrl/Cmd+Z and Shift+Z.
**Exit:** "Save to My designs" or "Discard". Leaving the page with unsaved changes asks the browser's beforeunload question.

Files: `app/src/editor/` (`Editor.tsx`, `BandList.tsx`, `fixes.ts` (pure, tested), `editorState.ts`).

## 6. Import previous work

The existing "Import a surveyed boundary" section becomes **"Import"**, with two tabs: **Plot** (unchanged) and **Design**.

### 6.1 JSON
Drop or pick a `.bkk-design.json` (or `.json` with `"format": "bkk-design"`) → validate (§1) → convert → if it has a `plot`, offer "Also load this plot" (on by default; this replaces the current plot) → add to My designs → select it. Errors list each problem with its band name and point index.

### 6.2 DXF (lazy-loaded `dxf-parser`, MIT; only LWPOLYLINE and POLYLINE entities are read)

**Layer convention** (documented in the panel and in `agent/README.md`):
- `PLOT`: one closed polyline, the site boundary (optional, but needed for alignment when the file isn't georeferenced).
- `BAND <z0> <floors>x<floorHeight> <use> [name]`: closed polylines for each band, for example `BAND 0 4x3.0 parking Podium` or `BAND 12 18x3.1 residential Tower`. Several closed polylines on one layer = one band with several parts. A polyline fully inside another on the same layer is a hole.
- Units: `$INSUNITS` (4 = mm, 5 = cm, 6 = m). If it's missing, guess metres, then use mm if the PLOT/BAND extents are > 5,000 units, and **say which was assumed**.
- **Placement:**
  - (a) If the coordinates fall in UTM 47N ranges (E 600,000–720,000, N 1,480,000–1,560,000), treat them as EPSG:32647 by default; a datum dropdown offers EPSG:24047.
  - (b) Otherwise, if there's a `PLOT` layer, align it to the current plot: try every vertex correspondence and both windings, fit a rigid transform (2D Kabsch, no scaling), and accept the best one if RMS < 1.0 m and the vertex counts match. Report the RMS.
  - (c) Otherwise, show the design at the plot centroid with **rotation and offset handles** (a numeric rotation field plus a drag-to-move mode), and require "Confirm placement".
- Anything else in the DXF (text, dimensions, blocks, open polylines) is ignored, with a count in the message ("ignored 312 entities on 14 layers").

Fixtures: `app/src/design/fixtures/` holds a small georeferenced DXF, a local-coordinates DXF with PLOT, and a DXF without PLOT. They are hand-written ASCII DXF and also serve as the examples in `agent/`.

## 7. Agent workflow: the client's agent plus our tool

The client uses their own agent (Claude Code or any agent that can run a shell). We ship:

### 7.1 CLI: `app/cli/bkk.ts` (run with `npx tsx cli/bkk.ts …` or `npm run bkk -- …`)
It uses the **same engine modules** as the app (manifold-3d WASM already runs in Node under Vitest). It has no browser dependencies, and it loads zoning and roads from `public/data/`.

```
bkk site    --plot plot.geojson|--plot-coords "lat,lng;…" [--edge N] [--road-width W] [--use condo] [--opt fb20,pbreq,…]
            → JSON: zone (and whether it's supported), frontage edge chosen + candidates, W (estimated or given), both envelopes' limits, computed rules
bkk presets --plot … [same site flags] [--out dir/]
            → writes 20 .bkk-design.json files + summary.json (id, verdict, GFA, FAR, storeys, failing rules)
bkk check   design.json [--plot … if the design has none] [same site flags] [--format json|md]
            → verdict + full checklist + fixes available; exit code 0 pass, 1 conditional, 2 fail, 3 invalid input
bkk fix     design.json --rule B2|H4|… [--out fixed.json]
            → applies the deterministic fix from §5 (same `fixes.ts`) and re-checks
bkk link    design.json [site flags] → prints the app URL (share link with plot, settings and design if ≤ 1,500 chars)
```
The output is stable JSON (documented in `agent/README.md`), so an agent can loop over it: write → check → fix → vary → check.

### 7.2 Skill: `agent/SKILL.md` (+ `agent/README.md`)
This is for a Claude Code skill, and is just as readable by any agent. It covers:
- **Inputs:**
  - DWG: convert with `dwg2dxf` (LibreDWG) or ODA File Converter if installed; otherwise ask the user to export DXF;
  - DXF: inspect the layers, and map floor-plan polylines to `BAND` layers, or write JSON directly;
  - PDF or image drawing sets: read the plans visually, take dimensions from the dimension strings, the scale bar or the title-block scale, and **state every measurement it assumed**;
  - plot coordinates from the survey or the title deed (chanote) in UTM 47N.
- **Procedure:**
  1. `bkk site` to learn the limits.
  2. Translate the client's scheme into `bkk-design` (one band per distinct floor plate).
  3. `bkk check`.
  4. Report what fails and why, in the client's terms.
  5. Propose 2–5 variants that fix it (using `bkk fix` and its own edits).
  6. `bkk check` each variant.
  7. Summarise them in a table (GFA, FAR, storeys, verdict, what changed).
  8. Hand over the files and `bkk link` URLs for the client to open in the app.
- **Guardrails:**
  - never change rule values or options to make a design pass; the options in the open questions (`--opt`) can be compared but must be named;
  - always say that this is a concept-stage check, not a permit review;
  - keep every assumption about the drawings in the report.
- **A worked example**, run for real and committed: `agent/examples/01-dxf-tower/` (input DXF fixture → design JSON → check output → 3 variants → summary.md).

### 7.3 MCP server: optional, P2
`agent/mcp/server.ts` (stdio), with tools `site_rules`, `list_presets`, `check_design` and `fix_design` that are thin wrappers over the same functions as the CLI. Build it only if P0 and P1 are done.

## 8. Error handling, edge cases and tests

**Never fatal:** a malformed design, DXF or URL `design=` shows a message and leaves the current state as it was (the same pattern as plot import and `share.ts`). A preset that throws is caught per preset and shown as "error: <message>" in the list; it must not break the other 19. The existing React error boundary stays.

**Tests (Vitest), at minimum:**
- Golden A/B regression (§2.1).
- `evaluateDesign`: a floor outside the plot → P0 fail; a band in the 6 m ring → H4 fail; an overhang raises coverage; a floor breaking the sky plane → B2 fail with the right margin; regime switches at 23 m and at 10,000 m²; basement `auto`/number/0 → B6 and FAR.
- Format: the validator rejects each invalid case with the expected message; round trip local ↔ EPSG:4326 ↔ UTM within 1 cm.
- Presets: on the default plot at W = 6, 10, 12 and 20, and for each building type: none throws; every built preset passes P0 (except lesson 17); each lesson fails the rule it is meant to fail (or says why it doesn't apply); **at least two real presets pass at W = 12, and at least one at W = 6.** Fuzz: run all presets over `FUZZ_N` plots, checking only that none throws and the geometry is valid.
- Fixes: each fix makes its rule pass, or reports that it can't, and never makes a previously passing row fail (or else it says so in its preview).
- DXF: the three fixtures import with the expected bands, units and placement (RMS reported).
- CLI: `bkk presets`/`check`/`fix`/`link` run on a fixture, with snapshots of the JSON shape and the exit codes.
- `scripts/breakit.mjs` gets new scenarios: library list visible; select a lesson preset; compare two designs; import a broken design file; editor drag a band outside the plot → P0 fail → apply the fix → pass; a share link with `design=`.

## 9. Priorities and cut lines

| Priority | Item | Rough size | Done when |
|---|---|---|---|
| **P0** | §2 refactor and `evaluateDesign` with the golden test | 4–5 h | A/B golden matches, new row tests pass |
| **P0** | §1 format, validator and convert | 1–2 h | tests pass |
| **P0** | §3 presets 1–20 and ranking with pinned cards | 4–6 h | preset tests pass; two pinned designs pass at W = 12 on the default plot |
| **P0** | §4 library panel, select, CSV/GLB for the selected design | 3 h | breakit scenarios pass |
| **P0** | §6.1 JSON import and design export | 1 h | round trip in the app |
| **P1** | §5 guided editor with fixes | 6–8 h | the editor breakit scenario passes |
| **P1** | §7.1 CLI and §7.2 skill with the worked example | 3–4 h | the example committed with real output |
| **P1** | §6.2 DXF import | 3 h | the fixtures pass |
| **P1** | §4 compare, My designs persistence, `design=` in the URL | 2 h | |
| **P2** | §7.3 MCP server; Web Worker for presets; IFC import | — | only if time allows |

**Cut line 1** (must be live before the deadline): all P0 items, merged and deployed, with a real-browser check.
**Cut line 2:** plus the editor and the CLI and skill. If the editor isn't solid by **2026-12-06 12:00 UTC**, ship without it and keep it on a branch. A broken editor is worse than none, because reviewers will try to break it.
Leave at least **3 hours before the deadline** for a real-laptop pass (real GPU, real mouse) and for fixes. Stop feature work then.

## 10. Documentation to update

- `app/NOTES.md`: a new section covering the refactor, the stricter rows (P0, H4 computed, projected coverage), the preset list and any deviations.
- `research/OPEN-QUESTIONS.md`: R25 (coverage: projected vs ground floor) and anything else the refactor uncovers.
- `README.md` (root): features (library, editor, import, agent workflow) and a link to `agent/README.md`.
- Don't write or edit the candidate's one-pager or submission doc.
