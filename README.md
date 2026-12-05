# What can I build here? (Bangkok, zone ย.10)

A browser tool for a Bangkok development plot. Draw or import the plot, pick the building type and the road it faces, and it shows:

- the rules that apply to that plot (FAR, open space, setbacks, sky plane, access, parking, EIA);
- the allowed 3D envelope;
- two concept designs, each with a pass/fail checklist;
- all of it among the real surrounding buildings, updating live as you edit.

**Live:** https://aharshit123456.github.io/what-can-i-build-bangkok/

Scope: one zone done properly, **ย.10** (very-high-density residential) of the **Bangkok Comprehensive Plan B.E. 2556 (2013)**, which is in force. Plots in other zones are detected and marked "not assessed".

## Features

- **Plot input:**
  - draw and edit on the map;
  - paste corner coordinates (lat/lng, or UTM 47N on WGS 84 or Indian 1975);
  - drop a GeoJSON or KML file.
- **Building type:** condominium, rental apartment, condo over ground-floor retail, hotel, office or retail.
- **Rules engine:** two regimes, because Thai building control changes sharply at 23 m and 10,000 m².
  - LOW (low-rise) and HIGH (high-rise) envelopes;
  - the 2:1 sky plane from the far side of the governing road;
  - road and boundary setbacks;
  - open space and planting;
  - the high-rise access gate;
  - parking and the plan's use gates.
- **Designs: a library of 20 starters, checked on your plot.**
  - Low-rise blocks (slab, terraced, courtyard, twin bars, L, over shops), high-rise options (tower on podium, point and slab towers, terraced, tallest, most floor area, mid-rise, retail podium) and 4 common mistakes, each built for the plot loaded and checked against every rule.
  - The best passing low-rise and high-rise designs are pinned; if no tower can pass, the card says why.
  - A visual gallery shows every design as a picture on the plot, to the same scale, with its verdict; filter by passing, low-rise, high-rise or common mistakes.
  - Select any design to see it in 3D with its checklist; compare two side by side (only the differing checks are listed).
  - Each design comes with a checklist; the rule that binds and the reason for any failure are shown in words. An infeasible design is never shown as compliant.
- **Bring your own design:** every design downloads as a `.bkk-design.json` file (bands of identical floors, lng/lat). Import one (Import → Design, or drop it on the map) and it is checked like the starters and kept under *My designs* for that plot.
- **Guided editor:** *Edit a copy* on any design (or *Draw your own*) opens it as bands of floors.
  - Four steps: start from a starter, a design of yours, a blank or a file; shape the bands; units and parking; check.
  - Drag a band's corners on the map; set floors, floor height and use; fit a band to the envelope, inset it, copy the outline from below, add, reorder or delete bands.
  - Every rule is re-checked live. A failing row offers a fix with its numbers (clip to the envelope, remove top floors, trim back to the sky plane, shrink to leave room for planting, size the parking) and *Apply* makes it one undo step. Undo/redo with Cmd/Ctrl+Z.
  - **Rotate (R):** select a band, or the whole building (A), and press R: move the mouse to turn it about its centre, type an angle, hold Shift for 15° steps; Enter or a click confirms, Esc cancels. The panel also has *Rotate by …°* and ±90° buttons. Every rotation is one undo step and the checklist re-runs live.
  - *Save to My designs* keeps it with the plot; the browser warns before leaving with unsaved changes.
- **Rule guide:** every rule code in the app (Z4, B2, H4, G1, OQ R18…) is a chip. Hover or focus it for a one-line card with this plot's value; click it to open the guide at that entry.
  - The guide has three tabs: *Concepts* (what each rule is about, with schematic diagrams), *Laws* (the instruments, their clauses and status; the draft 4th revision is shown as not in force) and *A–Z* (every code, alias and open question).
  - The panel header shows the coverage: Bangkok · Comprehensive Plan 2556 · ย.10, researched from primary texts. Other zones say "not covered".
- **Undo/redo** (↶ ↷ in the panel header, Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z): dragging, adding or deleting a corner, drawing a new plot, reset, import, road width, frontage, building type and design parameters. One drag is one step; typing a value is one step. Inside the editor the same keys undo design edits.
- **Plots outside ย.10:** the zone is named in plain words (for example "ย.9 · high-density residential") and the result is NOT ASSESSED. *Move to a ย.10 plot nearby* moves the plot, same shape, to the nearest spot fully inside ย.10 and the mapped area (one undo step); *Move into the mapped area* does the same for a ย.10 plot outside the 3D data. *Show ย.10 areas* (on by itself while the plot is outside) draws where ย.10 is.
- **A bin for deleted designs:** deleting one of *My designs* moves it to the bin; the message offers Undo, and the bin (under the design list) restores it or deletes it for good. Designs are kept in the bin for 30 days.
- **Estimated road widths are flagged where they matter:** when a tower's feasibility rests on an estimated road width (it fails H1 on it, or passes only if it is right), a line under the design cards says so and *Enter the road width* takes you to a field for the measured right-of-way.
- **Without WebGL** the map area says so and the panel still works (rules, numbers, checklists, links); if the graphics card resets the 3D view, a *Reload the view* button brings it back from the URL.
- **Designs for an earlier plot shape:** after a plot edit, designs saved for its old shape are listed at the end of *My designs*: check one on the new shape, or open its plot again (one undo step).
- **Share and export:**
  - the URL always encodes the current plot and settings;
  - your own designs are not in the link (they live in your browser): *Copy link* says so and offers the design file;
  - GLB export of the 3D shapes;
  - CSV export of every number and checklist row.

## Repository

| Path | What |
|---|---|
| `app/` | Vite + React + TypeScript. MapLibre GL (OpenFreeMap basemap), three.js custom layer, manifold-3d (WASM CSG) for the envelope geometry, terra-draw for editing |
| `app/src/engine/` | The rules engine: envelopes, designs, verdicts. Pure functions, unit- and fuzz-tested |
| `app/src/design/` | The design file format (`bkk-design` v1), the 20 starter presets, the library ranking and *My designs* |
| `app/src/rules/` | Rule values the engine reads today (`y10.ts`) and building-type differences (`uses.ts`) |
| `app/src/regulation/`, `app/src/jurisdictions/` | Rules as data: concepts, legal instruments, rule instances and open questions; the Bangkok profile |
| `app/src/guide/`, `app/src/ui/RuleGuide.tsx` | The rule guide: search, A–Z, laws and concepts, rule chips |
| `research/` | Rules spec (`00-rules-spec.md`), research notes, the ย.10 deep dive, building types, and the open-questions log (`OPEN-QUESTIONS.md`) |
| `docs/` | Primary legal texts (Gazette PDFs, ministerial regulations, Bangkok bylaw 2544, EIA notifications) and targeted Thai–English translations of ambiguous clauses |
| `screenshots/` | Views of the app, plus the break-it scenario screenshots |

## Architecture: rules as data

```
concepts (what a rule is about, true in any city: "sky plane", "floor area ratio")
  → instruments (versioned legal documents: MR 33, MR 55, Bylaw 2544, Plan 2556, draft 4th revision)
    → rule instances (one clause applied to one concept: code, value, sources, confidence, open questions)
      → jurisdiction profile (national → city → plan zone → overlays; th.bangkok today)
        → engine (reads the active rule set)
```

Today the registries drive the guide and every code shown in the UI; the engine still reads `rules/y10.ts`. The next step moves the engine onto the resolved rule set, so a fictional test jurisdiction can run the whole engine with different laws and no engine change. Coverage is claimed only where it has been researched.

| Phase | Scope | Mostly data or code? |
|---|---|---|
| 1 | All 2013 Bangkok zones: FAR/OSR per zone, a use-permission matrix per zone, plots that cross zones | Mostly data; one new evaluator |
| 2 | Plan versioning: preview the draft 4th revision (not in force); zone codes scoped by plan | Data and an instrument picker |
| 3 | Bangkok overlays: airport surfaces, Rattanakosin and river height limits, arterial frontage strips, planned road widening, canals | Geometry data and small evaluators |
| 4 | Other Thai localities (provincial and town plans), after checking where each national rule applies | Data and per-locality instruments |
| 5 | India: Mumbai (DCPR 2034) and Bengaluru (RMP 2015), with new floor-area components and evaluators. Nothing about their law has been verified yet | Code and data |

## Limits

- **One zone:** the rules are encoded for ย.10 only. A plot in another zone is named in words, marked *not assessed*, and offered a move into a ย.10 area.
- **One simple plot:** plots with holes, and several parcels combined, aren't supported.
- **Mapped area:** 3D buildings and roads cover Thong Lo and Ekkamai only.
- **Road widths are estimates** from OpenStreetMap unless you type a measured right-of-way. A dual carriageway (two one-way ways, like Sukhumvit) counts as one road across both; the median width comes from the centreline spacing.
- **Corner plots:** the wider road governs automatically only when the plot's side on the narrower road is ≤ 60 m (MR 55 ข้อ 46 limits the building's length along it); otherwise the nearest road. Parallel-road relief (ข้อ 45) is not applied.
- **Your own designs live in your browser:** share links carry the plot and settings, not your designs (send the design file).

## Run locally

```sh
cd app
npm install
npm run dev     # http://localhost:5173
npm test        # unit, regression and fuzz tests (FUZZ_N=150 for a longer run)
```

## Data and sources

- **Rules:** Bangkok Comprehensive Plan Ministerial Regulation B.E. 2556; Ministerial Regulations 7, 33, 55 and 61; Bangkok Building Control Bylaw B.E. 2544; MNRE EIA notifications B.E. 2566 / 2568.
  - Every encoded value carries its clause in `app/src/rules/`.
  - Readings we had to choose are logged in `research/OPEN-QUESTIONS.md`.
- **Zoning polygons:** Kanesuan / KNS.MAP digitisation of the 2013 plan. This is unofficial and for non-commercial use.
- **Buildings and roads:** © OpenStreetMap contributors (ODbL), as a static extract around Thong Lo / Ekkamai.
  - Building heights are estimated when untagged; the legend shows how sure each one is.
  - Road widths are estimated unless you enter one.
- **Basemap:** OpenFreeMap / OpenMapTiles.

This is a concept-stage learning tool, not a permit review.
