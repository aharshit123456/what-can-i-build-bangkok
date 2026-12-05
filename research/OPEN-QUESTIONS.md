# Open questions, assumptions and decisions

The single place to track every doubt in the regulations, data and design. Each entry says why it matters to the tool, what we assume until it's resolved, and its status. Raise an issue here before encoding any rule.

**Scope:** 2013 Bangkok Comprehensive Plan (B.E. 2556), zone **ย.10**, building type: condominium (อาคารอยู่อาศัยรวม).
Source files: [01](01-bangkok-comprehensive-plan.md) zoning plan · [02](02-building-control-rules.md) building control · [03](03-site-data-and-stack.md) site data and stack.

Status key: 🔴 open, matters for ย.10 · 🟡 open, edge case or outside ย.10 · 🟢 resolved · ⚪ parked (out of scope)

---

## A. Regulations: open

| ID | Question | Why it matters to the tool | Working assumption | Status | Ref |
|---|---|---|---|---|---|
| R1 | Is the 30% open space in building control **30% of the plot** (bylaw ข้อ 52, MR 33 ข้อ 6) or **30% of the largest floor** (MR 55 ข้อ 33)? | Caps the footprint. This is the main constraint on the podium. | **30% of the plot** (the stricter rule, specific to Bangkok). Show it as its own checklist line. | 🟢 check both: bylaw ข้อ 52(1) and MR 33 ข้อ 6(1) = 30% of the plot (verified); MR 55 ข้อ 33 largest floor (⏳ transcription); take the max. **Moot for the envelope:** a floor can't exceed the plot, so 30% of the plot is always at least as strict. "max(plan, BC)" is an interpretation of ข้อ ๑๗(๒) ("must not be lower than"), not a literal phrase | 02 §1.6, §14.2. Plan ข้อ 17(2) (p. 37) says the plan's OSR "must not be below the building-control minimum open space", so **max(plan, building control)** is confirmed. Only the base (plot vs floor) remains open. |
| R2 | Does **parking or basement area count toward FAR**? | Podium parking is a large share of floor area. If it counts, the usable floor area drops sharply. | **Counts.** Only *extra* public parking near stations is exempt. | 🔴 | 02 §9, §14.8 |
| R3 | How are **mechanical floors / roof plant** counted for floor area? | Affects the floor-area total and the height cap. | Plant on the roof doesn't count toward floor area but does count toward height. Mechanical floors count. | 🟡 | 02 §14.8 |
| R4 | Does a **condo count as a "public building" (อาคารสาธารณะ)** for FAR bonuses? | Decides whether the open-space and park-and-ride bonuses can apply. | **No.** Condos get only the affordable-housing, rainwater-retention and green-building bonuses (capped at +20% total → FAR 9.6). | 🟢 resolved: bylaw ข้อ 5(109) public-building list has no residential use; condo gets ข้อ ๕๒/๕๕/๕๖ only | 01 §2.1, §6.8 |
| R5 | **Height datum:** measured from site ground or road level, up to the roof slab or the highest point? Several definitions exist. | The 23 m high-rise threshold and the sky plane use different datums, so a design "just under 23 m" depends on this. | High-rise test: ground → roof slab. Sky plane: road level → highest point. Show both heights. | 🟢 H_slab vs H_top confirmed; MR 55 rooftop-structure exception ⏳ | 02 §1.4, §14.4 |
| R6 | **Sky plane: which road?** For deep plots, plots with two frontages, or access via a private road. Corner and parallel-road relief exists only in MR 55. | The user picks "the road it faces". We need a rule for a plot that touches several roads. | User picks one frontage edge as the governing road. Corner relief is out of scope for v1, and the UI says so. | 🟢 one road for the whole building (nearest public road, ข้อ 49); reliefs as flags; auto-select + override | 02 §7, §14.10 |
| R7 | **Fire road (6 m, unroofed) around a high-rise:** can a podium or overhang sit over it? What clear height does the 12 m access corridor need? | Decides whether a tower-on-podium design can extend the podium into the 6 m band. | **No.** The 6 m band is kept clear at every level for high-rises. | 🟢 v1: ring fully unroofed, corridor clear; 5 m clear height belongs to bylaw 52(6), not MR 33 | 02 §2.2, §14.5 |
| R8 | **Parking ratio:** does "1 space per unit" cover units under 60 m²? Does the 120 m²-per-space base exclude parking area? | Sets the number of parking spaces, and so podium size and floor area (see R2). | Use the larger of (1 per unit ≥ 60 m²) and (1 per 120 m² of floor area excluding parking). | 🟡 two scenarios exposed; units default narrow (practice + ข้อ 84 "any part"); **area basis default switched to total floor area** (literal text); the translation agent notes the literal 84(3) says all units. Swing of about 166 spaces on 10,000 m² | 02 §8, §14.7 |
| R9 | **Distance between two high-rises on one plot:** 6 m or 12 m? | Only matters for designs with two towers. | Avoid it: v1 designs have one tower. | ⚪ | 02 §10.4 |
| R10 | **Road-frontage strips:** do any of the Bangkok bylaws banning tall buildings within 15 m of arterial roads cover Sukhumvit or our test sois? | Could quietly invalidate a test plot on Sukhumvit Road. | Not checked. Prefer test plots on sois, away from Sukhumvit Road. | 🔴 | 02 §6.4 |
| R11 | **Airport (aviation) height surfaces** for Suvarnabhumi and Don Mueang at our test points. | A hidden height cap if it applies. | Thong Lo, Ekkamai and Ari are outside the known zones. Show "no overlay found" rather than "no overlay". | 🟡 | 02 §6.5–6.6, §14.9 |
| R12 | Canal setback for a high-rise: 3 or 6 m (MR 55) vs 6 m from others' land (MR 33). Canal reserve widths aren't available as data. | Only if the test plot backs onto a khlong (canal). | Use the larger value (6 m) for high-rises. Canal edge chosen manually. | 🟡 | 02 §5, §14.6 |
| R13 | Interaction between the MR 33 FAR 10 cap and the plan's FAR + bonus. | Doesn't bind in ย.10 (max 9.6 < 10). Matters if we add พ.5. | n/a for ย.10 | ⚪ | 02 §14.3 |
| R14 | Bangkok's **12 m-deep front open space** when a building sits more than 20 m back from the road (bylaw ข้อ 52(6)/53): what exactly triggers it, and what geometry does it require? | Could change the envelope for deep plots. | To be read in detail before encoding. | 🟢 logic validated (ข้อ 52(6)/53); a connected region, not a blanket strip; test podium + tower | 02 §3 |
| R15 | **Subdivision rule:** in ย.10, FAR and OSR are added up across all plots split from a parcel that's already been built on. | The tool can't know a plot's history. | Assume a fresh parcel. Note it as a limitation. | 🟡 | 01 §4 |
| R16 | **Planned road widening lines** (plan ข้อ ๓๖, last paragraph): if the frontage road is a planned widening of an existing road (ถนนสาย ก/ข ที่เป็นถนนเดิมขยาย), building lines and every building-control distance are measured from the **future** right-of-way. Are any sois at our test sites on that list? | Moves every setback and the sky plane towards the plot. | Not on the list (unchecked). The UI offers "planned widening: +X m". | 🔴 **Scope unclear:** the sentence sits inside the road test for exception-gated uses, so it may not reach a pure condo. "Building lines and distances" matches the chapter titles containing the sky plane, so if it applies, the sky plane is included | 04 §4 |
| R17 | Condos and the plan's ข้อ ๓๖ road test: a pure condo in ย.10 isn't a gated use, so ข้อ ๓๖ doesn't apply. Only MR 33's high-rise access rule does. Confirm nobody applies ข้อ ๓๖ to condos in practice. | Avoids applying the wrong road test. | Pure condo → MR 33 only. | 🟡 | 04 §4 |
| R18 | **Planted-area base** (plan ข้อ ๑๗(๒)): "≥ 50% ของพื้นที่ว่าง": 50% of the open space *provided*, or of the *required* minimum? And the HIGH fire road is paved (MR 33 ข้อ 3 traffic surface), so it can't count as permeable. | Decides where the landscape must go; competes with the fire ring. | **Recommend switching the default to the *required* open space.** The app shows that the literal "provided" reading makes almost every tower on a small plot fail: the 6 m paved fire ring is most of the open space, so the planting would have to roughly equal the ring's area. A reading that makes the zone's purpose (high-density towers) impossible is unlikely to be the one officials apply. Also check whether **permeable grass-block pavers** on the fire lane count. They're common in practice; unverified. | 🟢 decided 2026-12-05: default = **required** open space (user agreed). Design B at W = 12 still fails Z4 by 278 m² (only 31 m² permeable; the 6 m fire ring is 905 m² of paving). The inspector shows the fixes: grass pavers (unverified) or a podium about 201 m² smaller | translations/plan-2556-y10.md |
| R19 | **LOW side offsets:** MR 55 ข้อ 50 keys on whole-building height (3 m at every level for 9–23 m); bylaw ข้อ 54 is ambiguous (per storey or per building). | Stepped vs uniform envelope for design A. | **Uniform 3 m** (the stricter reading). | 🟢 | translations/MR55.md ข้อ 50 |

## B. Sources and verification

| ID | Question | Status |
|---|---|---|
| S1 | ✅ ย.10 FAR 8:1 and OSR 4% (+50% planted) checked against the Gazette scan by text extraction (p. 37 of docs/01-plan-2013). Royal Gazette (ratchakitcha) returned HTTP 403 and dpt.go.th timed out. Every rule came from ASA, yotathai or BMA consolidated copies. **Spot-check the key numbers by hand against the Gazette PDFs** (ย.10 FAR/OSR, MR 33 ข้อ 2–6, bylaw ข้อ 49–50). | 🔴 |
| S2 | The zoning GeoJSON (Kanesuan/KNS.MAP, 498 polygons) is unofficial and non-commercial. Is it acceptable for the assignment? Its polygon counts per zone match the Gazette. | 🟡 using it with credit |
| S3 | The official BMA map service (3d-cpd.bangkok.go.th) blocks non-Thai connections. Could we try from another network or a Thai VPN to cross-check boundaries? | 🟡 |
| S4 | Plan law: does the 2019 Town Planning Act have its own transitional section, or does s.14 of the 2015 amendment keep the 2013 plan alive? (Earlier, Claude cited the 2019 Act without checking.) | 🟡 |
| S5 | EIA threshold (80 units / 4,000 m²): the base year of the announcement comes from secondary sources. | 🟡 |
| S6 | Post-petition status of the draft 4th revision: any committee outcome after Nov 2026? | ⚪ the tool targets 2013 only, but rules are keyed by plan |

## C. Product and design questions

| ID | Question | Status |
|---|---|---|
| P1 | **Compare zones (user idea):** run the same plot under ย.10 vs ย.9 vs พ.3 vs the draft ย.15, side by side. This needs rule profiles stored as data, keyed by plan and zone. v1 has ย.10 only, but the architecture must allow this. | 🔴 design for it |
| P2 | **Trade-offs within one zone (user idea):** height vs footprint, low-rise (< 23 m) vs high-rise, using bonuses or not, unit mix → units / parking / EIA. Which 3–5 controls give the most insight? | 🔴 |
| P3 | Which rule is **binding** for each design (e.g. at FAR 8 the plan's OSR of 4% gives 32% of the plot as open space, stricter than building control's 30%). Show "binding constraint" in the checklist? | 🔴 proposed yes |
| P4 | Realistic rendering: done in the browser with three.js (shadows, ambient occlusion, Bangkok sun position) vs server rendering vs a diffusion "render this concept" add-on. | 🟡 lean towards three.js first, diffusion as a stretch |
| P5 | Road width input: OSM `width` → lanes×3.25+4 → class default (primary 30 / secondary 20 / tertiary 12 / soi 6), always **labelled estimated**, with a slider that snaps to the 10/18/20 m thresholds. `width` is on ≤ 6% of roads and is the paved width, not the right-of-way. | 🟢 decided |
| P7 | Default heights for surrounding buildings: only 32–53% of OSM buildings have height or levels, and towers such as Empire Tower have none. Fallback chain + a hand-made table of local towers + click to edit. How much manual tagging around the test sites? | 🔴 |
| P8 | Google Photorealistic 3D Tiles: coverage of Bangkok unconfirmed (the coverage map showed none), needs a credit card, and its terms forbid mixing with a non-Google map. | ⚪ not used; maybe a separate Cesium preview later |
| P9 | Overpass is unreliable live (about 35% failures, 28–36 s per query) → pre-extract the demo districts at build time. Which districts: Thong Lo / Ekkamai / Phrom Phong / Ari? Should a plot elsewhere get a live fetch, or a message? | 🔴 |
| P6 | What happens when a plot **crosses a zone boundary**? | 🔴 warn and use the zone at the centroid? |

## D. Decisions log

| Date (UTC) | Decision | Why |
|---|---|---|
| 2026-12-05 | Target the **2013 plan**, not the draft 4th revision. | The 2013 plan is legally in force. The draft isn't expected until about late 2027. |
| 2026-12-05 | Rules are **keyed by (plan, zone)** and never by zone code alone. | The draft renumbers zones (2013 พ.5 FAR 10 → draft พ.8; draft พ.5 is FAR 7). |
| 2026-12-05 | **Zone ย.10** for v1. Test sites: Thong Lo, Ekkamai, Phrom Phong, Ari. | It matches real condo development, its polygons are large, FAR/OSR are clean and there's no plan cap on condo floor area. |
| 2026-12-05 | Stack: MapLibre + OpenFreeMap, three.js as a 3D map layer, manifold-3d for geometry, terra-draw, static OSM extracts. | free, no keys; 0.2 ms envelope rebuilds; Overpass too unreliable for a live demo (03) |
| 2026-12-05 | The envelope is computed for **each regime** (LOW < 23 m and < 10,000 m², HIGH) rather than as one solid. | The rules jump at the threshold, so a single envelope would be wrong on one side of it. |
| 2026-12-05 | **Finding:** in ย.10 a low-rise building (< 23 m, < 10,000 m²) can reach about FAR 5.6 at most (8 storeys × about 70% coverage), so the full FAR 8 needs a high-rise. Above FAR 7.5 the plan's OSR binds; below it, building control's 30% binds. | Derived from ข้อ ๑๗ + MR 33/bylaw (04 §3, §6) |
| 2026-12-05 | The two designs straddle the **23 m / 10,000 m² threshold:** (A) low-rise just under it, (B) high-rise tower on a podium. | Crossing the threshold switches on 6 m setbacks, a fire road, a 10 m road / 12 m frontage, and 30% open space. This is the defining trade-off in Bangkok condo design. |

## E. Where the AI was wrong or incomplete (for the transcript note)

Record every case where an AI claim was corrected, and how it was caught.

| # | Claim | Correction | How caught |
|---|---|---|---|
| 1 | Claude (from memory): high-rise frontage ≥ **10 m** | **12 m** frontage on a road ≥ 10 m wide (18 m above 30,000 m²): MR 33 ข้อ 2 as amended by MR 50 | Research agent read the regulation text |
| 2 | LAD law firm's English summary: draft CBD FAR 10–12, brown zones up to FAR 10 | The official draft table: CBD is พ.8 with FAR 10, and brown zones top out at FAR 8 | Cross-checked against the BMA's official exhibition documents |
| 3 | The Nation: "Por 5 … up to 10×" and "Por 5 … 7×" | Both are correct but refer to different plans (2013 vs draft). | Noticed the same code with different numbers |
| 4 | Claude cited the Town Planning Act **B.E. 2562** as what keeps the 2013 plan alive | The research cites s.14 of the Act (No. 4) **B.E. 2558** (see S4) | Not yet resolved |
| 5 | Secondary summary: floodway "ก.1 FAR 0.5 / OSR 125%" | That's zone อก. in the official draft; ก.1 is FAR 1 / OSR 50% | Cross-checked against the official table |
| 6 | Claude's research prompt said high-rise frontage is "≥ 10 m?". The agent then reported this as "the brief's 10 m". | The figure came from Claude's own prompt, not the General Machines brief. Prompts can seed errors that later look like sources. | Traced the claim back to the prompt text |
| 7 | Assumption that OSM has usable building heights for Bangkok | Only 0.6% of buildings in Sathorn have `height`, and 32% have either tag. Major towers have none. | Agent ran live Overpass counts |
| 8 | Another AI (ChatGPT, via the user) said our H8 front-open-space boolean was "inverted" | Wrong: our logic was right, but a parenthesis made it ambiguous. Reworded. | Checked against bylaw ข้อ 53 Thai text |
| 9 | Claude's 02 §7 suggested taking the binding road separately at each point for the sky plane | The law names one road: the public road nearest *the building* (ข้อ 49). Corrected by the other agent, then confirmed in the text. | Thai text of ข้อ 49 |
| 10 | Spec B6 presented parking as settled (units ≥ 60 m², GFA excluding parking) | Two real ambiguities (ข้อ 83(3) vs 84(3); the 120 m² base). Now exposed as assumptions. | Other agent, confirmed in the text |
| 11 | Spec filed the 12 m front open space (bylaw ข้อ 52(6)) under "HIGH only" | It applies to any building over 2 storeys or 8 m, so the 8-storey LOW design too (now B8) | Translation agent read ข้อ 52(6) |
| 12 | Spec used a stepped 2 m/3 m LOW side offset | MR 55 ข้อ 50 goes by whole-building height → 3 m at every level | MR 55 transcribed from page images |
| 13 | Deep-dive said planted = 50% of the *required* open space | The text says 50% of "พื้นที่ว่าง"; "required" isn't there | Literal translation |
| 14 | Claude's validation called the narrow parking reading "supported" | The literal ข้อ 84(3) says every unit, and 84(16) has no parking exclusion. Narrow rests on context + practice, not text. Area-basis default switched | Translation agent, ข้อ 84 |
| 15 | Deep-dive and 01 said ข้อ ๕๖ is a "TREES green building" bonus | The text says an energy-conservation building certified by the Thai Green Building Foundation. TREES isn't named | Literal translation |
| 16 | Spec §6 worked example: LOW coverage 1,360 m², design A "8 storeys ≈ FAR 5", 67 parking spaces | 1,400 m²; about 5 storeys / 7,000 m² residential once basement parking counts toward the 10,000 m² cap; 84 spaces | The app's unit tests, written from the spec, disagreed with it. The code was right. |

### Added 2026-12-05 (building types, research/05-building-types.md)

| ID | Question | Working assumption | Status |
|---|---|---|---|
| R20 | Hotel open space: 10% (public building, bylaw 52(2)) or 30% (bylaw 5(112) counts temporary residence as residential)? | 10% | 🟡 open |
| R21 | Multi-tenant retail podium: department store (1/20 m², bylaw 5(108) "divided … by owner of the space") or commercial building (1/60 m²)? | 1/20 m² (conservative) | 🟡 open |
| R22 | Hotel parking: bylaw 84(2) room bands vs MR 64's hall + commercial-area rule; which governs? | room bands; 1/120 usually binds anyway | 🟡 open |
| R23 | Z6 station test: must the whole plot, part of it, or the building be within 500 m of the platform edge (ข้อ 37)? | user-confirmed checkbox | 🟡 open |
| R24 | Z6 retail and office thresholds use operating area (พื้นที่ประกอบการ, incl. ancillary and outdoor areas), not floor area | engine uses floor area of that use | 🟡 open |

### Added 2026-12-05 (design library: any design checked from its geometry)

| ID | Question | Working assumption | Status |
|---|---|---|---|
| R25 | Coverage (B3 open space, Z4 planted base): is the building footprint the **ground floor** or the **projection of every floor** (overhangs, cantilevers, upper-floor bridges)? | Projection of all floors: the open ground under an overhang is not counted as open space | 🟡 open |
| R26 | Two buildings on one plot at the same height (twin bars): does B8 (front open space, > 2 storeys) and the storey count apply per building or to the whole outline? | Storeys counted once per level; B8 tested on the union outline | 🟡 open |
| R27 | A design between 23 m and the HIGH thresholds that the designer meant as LOW (for example a tall single storey) — the regime is taken from the design's slab height and total floor area, not from intent | Regime from geometry (C1/C2 as written) | ✅ decided |
