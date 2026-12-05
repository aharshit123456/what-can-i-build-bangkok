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
- **Share and export:**
  - the URL always encodes the current plot and settings;
  - GLB export of the 3D shapes;
  - CSV export of every number and checklist row.

## Repository

| Path | What |
|---|---|
| `app/` | Vite + React + TypeScript. MapLibre GL (OpenFreeMap basemap), three.js custom layer, manifold-3d (WASM CSG) for the envelope geometry, terra-draw for editing |
| `app/src/engine/` | The rules engine: envelopes, designs, verdicts. Pure functions, unit- and fuzz-tested |
| `app/src/design/` | The design file format (`bkk-design` v1), the 20 starter presets, the library ranking and *My designs* |
| `app/src/rules/` | Rule values with their legal sources (`y10.ts`) and building-type differences (`uses.ts`) |
| `research/` | Rules spec (`00-rules-spec.md`), research notes, the ย.10 deep dive, building types, and the open-questions log (`OPEN-QUESTIONS.md`) |
| `docs/` | Primary legal texts (Gazette PDFs, ministerial regulations, Bangkok bylaw 2544, EIA notifications) and targeted Thai–English translations of ambiguous clauses |
| `screenshots/` | Views of the app, plus the break-it scenario screenshots |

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
