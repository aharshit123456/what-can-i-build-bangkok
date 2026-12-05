# 06: Use cases and edge cases

Written 2026-12-05 from the code, `app/NOTES.md`, the break-it scenarios (`scripts/breakit.mjs` 01–25, `scripts/library.mjs`), the fuzz tests and `research/OPEN-QUESTIONS.md`. It covers what is built, including the uncommitted editor, undo and bin work. Items marked *planned* exist only in a spec.

Status key:
- ✅ handled and tested
- ⚠️ handled in part, or depends on an estimate or a legal reading
- ❌ gap, not handled
- 🔜 planned (specced, not built)

---

## Part 1: Use cases

### Who uses it

| Who | What they want to know | Typical session |
|---|---|---|
| **Landowner or developer** | "What can I build on this plot, and is a tower possible?" | Load or draw the plot. Read the zone, the road, the regime and the floor area. Look at the best passing low-rise and high-rise designs |
| **Architect or designer** | "Does my scheme comply, and what do I change if it doesn't?" | Import a design or start from a preset. Edit it in the editor, apply fixes, save |
| **Investor or broker** | "How much floor area and how many units, and what are the risks?" | Change the building type and road width; compare designs; export the CSV |
| **Learner** (student, new staff, the reviewer) | "What do these Thai rules mean?" | The tour, the rule chips and the rule guide |
| **The client's agent** | "Check this scheme automatically" | 🔜 CLI and skill (design-library spec §7); not built |

### Jobs and how the app does them

| # | Use case | Path in the app | Answers | Status |
|---|---|---|---|---|
| U1 | **Quick feasibility** of one plot | Default plot, or draw / paste / import a plot. The panel shows the zone, the road and the regime; the map shows the envelope; the cards show the best passing designs | Zone, permitted FAR and floor area, LOW vs HIGH regime, the binding rule | ✅ |
| U2 | **Plot from a survey or Google Earth** | Paste coordinates (lat/lng, UTM 47N on WGS 84 or Indian 1975) or drop a GeoJSON or KML file | Same as U1, from real data | ✅ |
| U3 | **Is a tower possible?** | The high-rise card: pass, or the reason it can't (e.g. "road 6 m < 10 m required, H1") | The access gate, the 23 m / 10,000 m² thresholds, the sky plane | ✅ |
| U4 | **What if the road is wider** (measured, or a planned widening) | Type a road width; choose another frontage edge | How the result depends on W (H1 at 10 m, the sky plane, B1) | ✅ (widening lines themselves ⚠️, R16) |
| U5 | **Compare building types** | Building type: condo, apartment, mixed, hotel, office, retail | Use gates (Z6), parking, open space, EIA | ✅ (hotel and retail readings ⚠️, R20–R22) |
| U6 | **Browse a range of options** | 20 starters: ranking, gallery, filters (passing, low-rise, high-rise, common mistakes) | What works on this plot and why the rest fail | ✅ |
| U7 | **Compare two designs** | Compare: side by side, only the differing checks | Trade-offs: FAR vs storeys vs open space | ✅ |
| U8 | **Check an existing scheme** | Import a `.bkk-design.json`; it goes into *My designs* | Pass/fail per rule for the client's own design | ✅ JSON; 🔜 DXF (spec §6.2, not built) |
| U9 | **Design or fix a scheme** | Guided editor: start from a preset, a blank or an import; bands; deterministic fixes; undo; save | A compliant variant, with each change explained | ✅ (rotate 🔜) |
| U10 | **Recover from mistakes** | Cmd+Z / ↶ for the plot and settings, and for editor changes; deleted designs go to the bin | Nothing is lost by accident | ✅ (uncommitted) |
| U11 | **Understand a rule** | Hover a code chip, or open the guide (Concepts, Laws, A–Z) | What the rule means, this plot's value, the source clause, open questions | ✅ |
| U12 | **Share or hand off** | Copy link; GLB (SketchUp, Blender); CSV (Excel, consultant) | A reproducible result; massing for design software; numbers for a report | ✅ (links to *My designs* ❌, see E-S3) |
| U13 | **First visit** | The onboarding tour | How to read the screen | ✅ |
| U14 | **Look on a phone** | Responsive layout | A quick look on site or in a meeting | ✅ (editing on a phone ⚠️) |

### What it does not do (by design)

- Permit review, or any legal sign-off. The app says it is a concept-stage learning tool.
- Zones other than ย.10. They are detected and marked "not assessed" or "not covered".
- Cost, saleable area, unit layouts, structure, MEP, interiors.
- Design versions and editor drafts (cut by the user on 2026-12-05).

---

## Part 2: Edge cases

Each row says what happens today. Rule codes are the app's own (see the guide). The open questions R1–R27 are in `research/OPEN-QUESTIONS.md`.

### A. Plot geometry

| Case | What happens | Status |
|---|---|---|
| Self-intersecting plot (bow-tie) | Rejected; the last valid plot is kept, with a message. Also from links (break-it 04) | ✅ |
| Fewer than 3 distinct corners; duplicate or collinear points | Import rejects them; drawing cleans them; fuzzed | ✅ |
| More than 120 corners | Rejected (1,000 corners took 1.2 s per rebuild) | ✅ |
| Tiny (< 20 m²) or huge (> 1 km²) | Import rejects them | ✅ |
| Slivers, spikes, stars, L and U shapes, clockwise order | Fuzzed: 2,250 cases, with the geometry re-checked independently | ✅ |
| Very large plot (> ~13,000 m²) | Design A shrinks its plate so it stays under 10,000 m² | ✅ |
| Plot with a hole (easement, a neighbour's enclave) | Not supported: the plot is one ring | ❌ |
| Several parcels together, or a plot split from a built parcel | Not supported. FAR is shared across a split parcel in ย.10 (R15), and the tool can't know a plot's history | ⚠️ R15 |
| Corner dragged into an invalid shape mid-drag | The last valid shape is kept; the map may show the bad shape until the drag ends | ⚠️ |

### B. Location and zone

| Case | What happens | Status |
|---|---|---|
| Plot in another zone (e.g. ย.9) | Fails as "not assessed"; the header says "not covered" (break-it 01, 24) | ✅ |
| Plot across a zone boundary | At best CONDITIONAL; the other zones are listed (break-it 02) | ✅ |
| Plot outside Bangkok | Import rejects it | ✅ |
| Plot outside the OSM extract (Thong Lo / Ekkamai) | No roads or buildings nearby: "no road found", W defaults to 6 m (estimated), result at best CONDITIONAL (break-it 03) | ⚠️ works, but the context is empty |
| Hidden height limits: airport surfaces, Rattanakosin, river, arterial strips | Not modelled. Listed as "none found / unchecked" rows | ⚠️ R10, R11 |
| Unofficial zoning polygons | Kanesuan / KNS.MAP digitisation; boundaries may be off by metres | ⚠️ |

### C. Road and frontage

| Case | What happens | Status |
|---|---|---|
| Road width unknown (no OSM tag) | Estimated from the road class (e.g. residential 6 m), and labelled "estimated" | ⚠️ **High impact:** H1 flips at 10 m, so tower feasibility hinges on an estimate |
| User types a width: negative, huge or text | Clamped or ignored (break-it 06–08) | ✅ |
| Rapid width changes | Debounced; one undo step (break-it 09) | ✅ |
| Corner plot or two frontages | The highest-ranked edge is used; the user can choose another. Which road governs the sky plane is a legal question | ⚠️ R6 |
| Access only via a private road or a soi | Treated as the nearest road | ⚠️ R6 |
| Planned road widening | Not modelled | ⚠️ R16 |
| The governing road changes after a plot edit | A typed width is cleared in the same step, so undo restores both | ✅ |

### D. Rules and regime thresholds

| Case | What happens | Status |
|---|---|---|
| Exactly 23 m, or exactly 10,000 m² | Counts as HIGH (≥ 23 m or ≥ 10,000 m²). Tested: 22.99 m is LOW, 23 m is HIGH; 7 × 3.2 m floors are LOW, 8 are HIGH | ✅ |
| A LOW design pushed over 23 m by tall floor heights | It becomes HIGH and must pass the HIGH rules | ✅ (R27, intent ⚠️) |
| Height datum (ground or road level; roof slab or top) | One definition chosen | ⚠️ R5 |
| Parking counted in FAR or not | One reading chosen; the H1 30,000 m² cap uses total floor area (bug fixed) | ⚠️ R2 |
| Open space as % of the plot or of the floor | One reading chosen | ⚠️ R1 |
| Coverage: ground floor or every floor projected (overhangs) | One reading chosen | ⚠️ R25 |
| Planted area: 50% of the open space provided or the minimum required | One reading chosen | ⚠️ R18 |
| Twin bars: front open space per building or for the whole | One reading chosen | ⚠️ R26 |
| Two towers on one plot (6 or 12 m apart) | Avoided: no design has two towers | ⚠️ R9 |
| EIA (≥ 80 units or ≥ 4,000 m²) | Flagged as a requirement, not a failure | ✅ |
| Gated uses (hotel > 80 rooms, office > 10,000 m², retail > 5,000 m²) | Capped by the generator (Z6 binding), not shown failing. The station distance is a checkbox the user ticks; there is no station data | ⚠️ R23, R24 |

### E. Designs

| Case | What happens | Status |
|---|---|---|
| No tower can pass on this plot | The high-rise card says why (e.g. road < 10 m) | ✅ |
| A preset doesn't apply to this plot | Marked "not applicable" with the reason | ✅ |
| The engine throws for one design | Caught per design: an error card; the rest are unaffected; there is also an error boundary | ✅ |
| Every design fails | The list still shows them all, sorted by status and then by floor area; if no tower passes, one line names the most common failing rule (e.g. "No tower passes here: the sky plane cuts every tower too low (B2)") | ✅ |
| Extreme design parameters (unit size, floor heights) | Clamped (break-it 13) | ✅ |
| Rotate a band or the whole building | 🔜 R key, ±90°, typed angle | 🔜 |

### F. Design import and the editor

| Case | What happens | Status |
|---|---|---|
| Invalid JSON, wrong format or version | Rejected with up to 3 reasons | ✅ |
| Overlapping bands, too many floors, too many vertices | Rejected, naming the bands | ✅ |
| Outline outside the plot | Accepted; G1 fails; the editor offers "Clip to the envelope" | ✅ |
| A file made for another plot | Its plot is loaded (frontage and W estimated again, with a note) | ✅ |
| A file made for another building type | Checked as the current type, with a note | ✅ |
| A DWG or DXF drawing | Not built. DXF is specced (§6.2) | 🔜 |
| A band outline edited into a self-intersection | Rejected with the plot-import message | ✅ |
| Leaving with unsaved editor changes | The browser asks before leaving. Nothing is kept if the user leaves anyway (drafts were cut) | ⚠️ |
| The plot while the editor is open | Locked | ✅ |

### G. Saved designs, the bin, undo

| Case | What happens | Status |
|---|---|---|
| Delete a design | Goes to the bin; toast with Undo for 8 s; Restore from the bin; purged after 30 days | ✅ (uncommitted) |
| Cmd+Z after deleting | Undoes the last plot or setting change, not the delete (by design); the toast and the bin bring it back | ✅ by design |
| One corner drag | One undo step, even on a slow machine (the gesture ends on pointer release) | ✅ |
| Undo of a plot change | The plot goes back on the map without the camera moving | ✅ |
| Browser storage blocked (private mode) or full | Works in memory for the session; saved designs are lost on reload | ⚠️ |
| Corrupt saved data | Bad entries are dropped; never fatal | ✅ |
| **The plot moves slightly (> ~10 m or ~20 m²)** | *My designs* are filed per plot (a hash of the centroid and the area), so designs saved for the old shape disappear from the list. They are still stored, and undo brings them back, but nothing tells the user | ❌ |

### H. Sharing and export

| Case | What happens | Status |
|---|---|---|
| Garbage or bow-tie plot in a link | Rejected with a message; the default plot is used (break-it 04, 05) | ✅ |
| Old link with old preset ids | Aliases resolve them (break-it 25) | ✅ |
| **A link that selects one of *My designs* (`sel=my-3`)** | *My designs* live in the sender's browser only, so the recipient gets "not found". Nothing warns the sender | ❌ |
| GLB and CSV export | GLB: metres, Y-up, origin at the plot. CSV: UTF-8 with a BOM, so Excel shows Thai correctly (break-it 16) | ✅ |

### I. Devices, performance and data

| Case | What happens | Status |
|---|---|---|
| Phone width (390 px) | Responsive grid; the camera padding scales (break-it 12, 14) | ✅ |
| First load with a cold GPU cache | Shader compile stalls of up to a few seconds. Fixed for three.js; MapLibre's own shaders remain | ⚠️ |
| Dragging a plot corner | Indexed zone lookup; one check per frame | ✅ (3a8183e) |
| Starters re-checked after an edit | Checked in slices between frames | ✅ (3a8183e) |
| WebGL unavailable or the context is lost | No handling: the map would be blank, with no message | ❌ |
| Data files fail to load | A load error is shown | ✅ |
| Building heights | About 95% are estimated (from levels or type); the legend shows the confidence | ⚠️ |
| Zoning polygons | Unofficial digitisation | ⚠️ |

---

## Part 3: Gaps worth acting on

Gaps 1–4 are specced in `docs/superpowers/specs/2026-12-05-undo-bin-rotate-design.md` §10 (2026-12-05). Gap 1 is the warning version; the design isn't put into the link.

Ranked by what a reviewer or client is likely to hit, with rough effort.

| # | Gap | Who hits it | Suggested fix | Effort |
|---|---|---|---|---|
| 1 | **A link to one of *My designs* is broken for anyone else** (H) | A client sharing their scheme | When *Copy link* is pressed with a saved design selected, say: "This design is saved only in your browser. The link opens the plot; download the design file (↓) to share the design." Better: put the design in the link when it is small enough | 20 min (warning) / 1–2 h (in the link) |
| 2 | **Saved designs seem to vanish after a small plot edit** (G) | Anyone who saves, then tweaks the plot | Under *My designs*: "2 designs are saved for an earlier shape of this plot. [Show]", matched by distance and not by the exact hash | 1 h |
| 3 | **Tower feasibility hinges on an estimated road width** (C) | Developers (U3) | Already labelled. Make it louder on the high-rise card when W is estimated *and* within 2 m of 10 m: "Measure the road: at 10 m a tower becomes possible" | 20 min |
| 4 | **No WebGL** (I) | Rare: old laptops, locked-down corporate browsers | Detect it at start and show a plain message; the panel still works without 3D | 30 min |
| 5 | Plot with holes, several parcels | Some real sites | Out of scope; mention in the README | — |
| 6 | DXF import, agent CLI | Architects, the client's agent | Specced; post-deadline | — |

Every ⚠️ in rows D and the R-numbered rows is a legal reading the app has chosen and logged. Those don't need code. They need the open-questions log to be visible (it is, through the guide), and the README should say that the conservative reading is used.
