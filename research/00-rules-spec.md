# 00 — Rules spec: condo in zone ย.10, Bangkok (2013 plan)

The single source of truth the code implements. Every rule has a value, the condition it applies under, how it becomes geometry, a source, a confidence level and a link to the open question it depends on ([OPEN-QUESTIONS.md](OPEN-QUESTIONS.md)).
Full citations: [01](01-bangkok-comprehensive-plan.md) (plan) · [02](02-building-control-rules.md) (building control) · [03](03-site-data-and-stack.md) (data and stack).

Confidence: **T** = read from the legal text (a consolidated copy) · **S** = secondary source · **A** = our assumption

---

## 1. Inputs

| Input | Type | Source |
|---|---|---|
| Plot polygon `P` | any simple polygon (concave allowed), in metres (local ENU projection) | drawn by the user (terra-draw) |
| Zone | (plan, zone), e.g. (`2013`, `ย.10`) | point-in-polygon of `P`'s centroid against the 2013 zoning GeoJSON. Warn if `P` crosses a zone boundary (P6) |
| Frontage edge(s) | the subset of `P`'s edges that face a public road | auto-picked from the nearest OSM road; the user can change it |
| Road right-of-way `W` | metres, boundary to boundary (เขตทาง) | estimated from OSM (`width`, else lanes×3.25+4, else road class), **labelled "estimated"**; slider to override |
| Other edge tags | `neighbour` (default) / `water(width)` | default neighbour; the user can tag an edge as a canal |
| Building type | `condo` (v1). Later: office, hotel, mixed | dropdown |
| Design parameters | floor-to-floor height, podium floors, tower footprint, unit size, bonus toggles | per design (§5) |

## 2. Classification (the two regimes)

| ID | Rule | Value | Conf. | Source |
|---|---|---|---|---|
| C1 | High-rise (HR) | `H_slab ≥ 23.00 m`, measured from ground to the roof-deck slab | T | MR 33 ข้อ 1 |
| C2 | Extra-large building (ELB) | `GFA ≥ 10,000 m²` in one building, or any single floor ≥ 10,000 m² (MR 33. The Bangkok bylaw's definition has no single-floor limb, which makes no difference for condos) | T | MR 33 ข้อ 1 |
| C3 | Large building | `GFA > 2,000 m²`, or (`H ≥ 15 m` and `GFA > 1,000 m²`) | T | MR 55 ข้อ 1 |

The **regime** is `HIGH` if HR or ELB, otherwise `LOW`. Classification depends on the design, so the envelope is computed **once for each regime**, and each design is checked against the regime it falls into.

## 3. Rules

### 3.1 Comprehensive Plan, ย.10

| ID | Rule | Value | Geometry / formula | Conf. | Source | OQ |
|---|---|---|---|---|---|---|
| Z1 | Max FAR | **8 : 1** | `GFA ≤ 8 · A_plot` | T | plan ข้อ 17 | — |
| Z2 | FAR bonus | up to +20% in total (→ 9.6). For condos: affordable housing, rainwater retention (1 m³ per 50 m² → +5%), green building (+5–20%) | `GFA ≤ FAR·(1+bonus)·A_plot`. **Off by default**; toggle | T | plan ข้อ 52, 55–57 | R4 |
| Z3 | Min OSR | open space ≥ **4% of GFA** | `A_open ≥ 0.04 · GFA` | T | plan ข้อ 17 | — |
| Z4 | Planted open space | ≥ **50% of the open space** (พื้นที่ว่าง) must be permeable and planted. **Base ambiguous:** the open space *provided* (literal, the default) vs the *required* open space | `A_planted ≥ 0.5 · A_open_provided` (default) · alt `0.5 · max(0.04·GFA, 0.30·A_plot)`. ⚠ In HIGH, the 6 m fire road (H4) is a paved traffic surface: it counts as open space but not as permeable, so the planting must go elsewhere | T (value) / A (base) | plan ข้อ ๑๗(๒); translations/plan-2556-y10.md | R18 |
| Z5 | Condo size limit | **none in ย.10** | — | T | plan ข้อ 17 | — |
| Z6 | Mixed use (later) | retail 5,000–10,000 m² needs a 12 m road, above 10,000 m² a 16 m road; office above 10,000 m² needs 12 m; hotel above 80 rooms needs 12 m, **or** a site within 500 m of a station | pass/fail gates | T | plan ข้อ 17(8)–(10), 36–37 | ⚪ v2 |

### 3.2 Building control: both regimes

| ID | Rule | Value | Geometry | Conf. | Source | OQ |
|---|---|---|---|---|---|---|
| B1 | Road setback | `W < 10`: 6 m from the **centreline**, i.e. `6 − W/2` from the boundary · `10 ≤ W ≤ 20`: `W/10` from the boundary · `W > 20`: 2 m | inward offset of frontage edges, for every storey | T | bylaw 2544 ข้อ 50; MR 55 ข้อ 41 | — |
| B2 | Sky plane | `H_top(p) ≤ 2 · dist⊥(p, far boundary of the governing road)`. For a straight road this equals `2 · (W + d(p))`. The **governing road is one road for the whole building**: the public road nearest the building (ข้อ 49: *"ถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด"*), not a different road per vertex. Relief: MR 55 ข้อ 45 (parallel roads) and 46 (corner) → the wider road; bylaw ข้อ 49 ¶2 (an 80 m road within 100 m) → flag only in v1 | half-space: a plane at 2:1 rising from the **far** road boundary, at road level. Auto-select the road, let the user override, and show it in the UI | T | bylaw ข้อ 49; MR 55 ข้อ 44–46 | R5, R6 |
| B3 | Building-control open space | ≥ **30% of the plot** | `A_open ≥ 0.30 · A_plot` | T (base disputed) | bylaw ข้อ 52; MR 33 ข้อ 6 | **R1** |
| B4 | Open space definition | unroofed, or a structure ≤ 1.20 m above ground with no cover; open-air parking counts | `A_open = A_plot − area(union of covered projections above 1.2 m)` | T | MR 55; bylaw ข้อ 5(36) | — |
| B5 | Canal setback | under 10 m wide: 3 m · 10 m or wider: 6 m · lake: 12 m | offset of water edges | T | MR 55 ข้อ 42 | R12 |
| B6 | Parking | Large building: `N = max(ceil(areaBasis / 120), N_condo)`, rounded up per use (ข้อ 85). **Two disputed inputs, both exposed as assumptions:** `N_condo` = units ≥ 60 m² (**narrow, the default**: the ข้อ 83(3) trigger plus "any part of a building" in ข้อ 84 and Bangkok market practice. ⚠ The literal text of 84(3) alone says *every* unit) or all units (the literal reading, a toggle). `areaBasis` = **total floor area including parking (the default: the literal text of ข้อ 84(16), "พื้นที่อาคาร", has no exclusion)**. This makes the calculation circular, `N = ceil((A_other + a_car·N)/120)` → `N = ceil(A_other/(120 − a_car))`. The alternative is GFA excluding parking. Stall 2.4×5 m, aisle 6 m; about **30 m² per car** is a planning estimate, **not** a legal test | parking floor area counts toward GFA (R2) | T (ratios) / A (interpretations) | bylaw ข้อ 83–86 | **R2**, **R8** |
| B7 | EIA | ≥ 80 units **or** ≥ 4,000 m² usable area | flag only, no geometry | T/S | MNRE item 31 | S5 |
| B8 | Front open space (Bangkok), **both regimes**: applies to any building > 2 storeys or > 8 m (bylaw ข้อ 52(6)), so design A too | Define `onPublicWay = (length of the building's road-facing side > P/8, where P = the building's outer perimeter) AND (that side ≤ 20 m from the road)`. If `!onPublicWay` and the building has more than 3 storeys → it needs a **12 m-wide** open space. That space is a connected region (connected side space may count), continuous for ≥ P/6, and linked by an internal road ≥ 6 m wide (≥ 5 m clear height if it passes under the building). | Test the **whole building** (podium + tower). A podium on the setback line usually makes `onPublicWay` true. If the tower alone is set back more than 20 m, it fails → validate or carve out a connected 12 m region | T | bylaw ข้อ 52(6), 53 (validated, see other_agent/VALIDATION.md) | R14 |
| B9 | Corner chamfer | on corners of public roads 3–8 m wide meeting at < 135°: no fence or building part inside a cut ≥ 4 m long | remove a triangle at the plot corner | T | bylaw ข้อ 51 | — |

### 3.3 LOW regime only (H_slab < 23 m and GFA < 10,000 m²)

| ID | Rule | Value | Geometry | Conf. | Source |
|---|---|---|---|---|---|
| L1 | Openings near private land | MR 55 ข้อ 50 keys on **whole-building height**: H ≤ 9 m → 2 m, 9 < H < 23 m → **3 m at every level**. Bylaw ข้อ 54 is ambiguous (per storey or per building). The stricter reading applies → **uniform 3 m** for an 8-storey building | inward offset of neighbour edges, **not stepped** | T | MR 55 ข้อ 50; bylaw ข้อ 54; translations/MR55.md |
| L2 | Open space all round | H ≤ 15 m: 1 m · H > 15 m: 2 m (even for blank walls) | minimum offset of neighbour edges | T | bylaw ข้อ 55 |
| L3 | Practical design | assume façades with openings on every side → neighbour offset **3 m uniform** (blank walls could go to 2 m under L2, not modelled) | simplification; stated in the UI | A | — |

### 3.4 HIGH regime only (HR or ELB)

| ID | Rule | Value | Geometry | Conf. | Source | OQ |
|---|---|---|---|---|---|---|
| H1 | Access gate | ≥ **12 m** frontage on a public road with right-of-way ≥ **10 m** (≥ **18 m** if GFA > 30,000 m²), continuous to the network | pass/fail. **Fail → the HIGH envelope is empty** | T | MR 33 ข้อ 2 (amended by MR 50) | — |
| H2 | Access corridor | a strip **12 m wide** from the frontage to the building that "ต้องว่าง" (must be clear). The text gives **no height** and doesn't use the defined term ที่ว่าง | no-build polygon at ground level (conservatively at all levels; **assumption**) | T (width) / A (height) | MR 33 ข้อ 2 ¶3 | R7 |
| H3 | Boundary distance | **6 m from every boundary** (road and neighbours), **above and below ground** | `F ⊆ inset(P, 6)` at all levels, basements included. On road edges `max(B1, 6) = 6` | T | MR 33 ข้อ 4 | — |
| H4 | Fire road + boundary distance | ข้อ 3: a **traffic surface** ≥ 6 m wide, unroofed, all round the building. **No overhang into the 6 m band follows from ข้อ 4** (the outermost part ≥ 6 m from the boundary), not from ข้อ 3 | the ring between `F` and `inset(P,6)` stays unroofed and is paved (see Z4) | T | MR 33 ข้อ 3, 4 | R7 |
| H5 | FAR cap | ≤ 10 : 1 | doesn't bind in ย.10 (max 9.6) | T | MR 33 ข้อ 5 | R13 |
| H6 | Open space | ≥ 30% of the plot (residential) | same as B3 | T | MR 33 ข้อ 6(1) | — |
| H7 | No dwellings below ground | residential floor area only above grade | basements = parking/plant | T | MR 33 ข้อ 7 | — |

### 3.5 Overlays (flag only in v1)

| ID | Rule | v1 behaviour |
|---|---|---|
| O1 | Rattanakosin, palace, Chao Phraya and airport height caps | not present at the ย.10 test sites. The UI says **"No height overlay found (checked: Rattanakosin, Chitralada, Chao Phraya, Suvarnabhumi)"** |
| O2 | Road-frontage strips banning tall buildings within 15 m of arterial roads | **unchecked** (R10). Shown as a caveat; test plots sit on sois |

## 4. Envelope algorithm

```
given P, edges, W, regime ∈ {LOW, HIGH}

1. Footprint region F_regime (a prism):
     LOW : offset frontage edges by B1; neighbour edges by 3 m (uniform, L1)
     HIGH: if H1 fails → ∅
           F = inset(P, 6) on every edge (B1 ≤ 6 always) − H2 access corridor
2. Height caps:
     LOW : z ≤ 23.00 − ε for the slab (H_slab), parapet allowance above
     HIGH: none from classification (other caps only)
3. Sky plane half-space for the governing road (B2): z ≤ 2·(W + d(p))
4. Envelope E_regime = extrude(F) ∩ skyplane ∩ caps          (manifold-3d CSG)
5. Area limits (not geometric, checked per design):
     GFA ≤ 8·A_plot (×1.2 with bonus)               Z1/Z2
     LOW also: GFA < 10,000                           C2
     coverage ≤ A_plot − max(0.30·A_plot, 0.04·GFA)   B3/Z3 → report the binding term
```

Live performance: the prototype in 03 rebuilds the envelope in about 0.2 ms, so it can run on every vertex drag.

## 5. The two concept designs

Both are parametric and placed automatically inside their envelope. The user can then adjust them.

| | **A: Low-rise "8-storey"** | **B: Tower on podium** |
|---|---|---|
| Regime | LOW (H_slab < 23 m, GFA < 10,000 m²) | HIGH |
| Form | a block (or L or U) following `F_LOW`, cut back where the sky plane binds | a parking podium of 3–5 floors within `inset(P,6)` + a tower of about 600–900 m² per floor, pushed **to the rear** of the plot to clear the sky plane |
| Key parameter | floor-to-floor height (2.8–3.0 m) → 7 or 8 storeys fit under 23 m | tower floor plate and floor count |
| Maximises | simplicity, approval speed, no HR systems | GFA up to FAR 8 |
| Typical failure | can't use the full FAR on a large plot (capped at 10,000 m²) | **road < 10 m** (H1); sky plane on narrow roads; 30%/OSR open space |

**Checklist for each design:** every row is pass/fail, shows actual vs limit, and marks which rule is binding. Rows: FAR (Z1/Z2), OSR 4% (Z3), planted open space (Z4), 30% open space (B3/H6), road setback (B1), sky plane (B2, worst point), boundary distances (L1–L2 / H3), regime thresholds (C1/C2), access gate (H1), fire road (H4), front open space (B8), parking provided ≥ required (B6), EIA flag (B7), overlays (O1/O2).

## 6. Worked example (a test fixture: recompute by hand before trusting the code)

A rectangular plot of **40 m (frontage) × 50 m = 2,000 m²**, ย.10, no bonus.

- `GFA_max` = 8 × 2,000 = **16,000 m²**.
- Open space required at full GFA = max(0.30 × 2,000 = 600, 0.04 × 16,000 = **640**) → **the plan's OSR binds**. Coverage ≤ 1,360 m².

**Road right-of-way W = 12 m.**
- **B (HIGH):**
  - H1 passes: 40 ≥ 12 frontage, 12 ≥ 10 road, 16,000 ≤ 30,000.
  - `F` = (40−12) × (50−12) = **28 × 38 = 1,064 m²**.
  - Sky plane at the front face (d = 6): H ≤ 2(12+6) = **36 m**. At the rear face (d = 44): H ≤ **112 m**.
  - A tall tower must therefore step back. A slab at H = 90 m needs d ≥ 33, leaving 33–44 m: **an 11 m-deep, 28 m-wide** floor plate. Tight, so B needs a stepped or wedding-cake massing, or a lower tower with a larger plate.
- **A (LOW):**
  - B1 setback = 12/10 = 1.2 m.
  - Sky plane at d = 1.2: H ≤ 26.4 m ≥ about 24 m (top including parapet) ✓.
  - Neighbour offsets 3 m → `F` ≈ (40−6) × (50−1.2−3) ≈ 1,557 m², limited by coverage to about 1,360 m².
  - 8 storeys × about 1,250 m² ≈ 10,000 m² → **must stay below 10,000 m² (C2)**, so about FAR 5 vs FAR 8 for B.

**Road W = 8 m.**
- **B fails H1** (8 < 10) → the tower is not allowed. This is the "live flip" for the demo.
- **A:** B1 = 6 − 4 = **2 m**. Sky plane at d = 2: H ≤ 2(8+2) = **20 m** → the front of the block is limited to about 6 storeys, or the top floors step back to d ≥ 4 m.

**Parking reality check (R2):**
- A at 10,000 m² total: solving `N = ceil((10,000 − 30N)/120)` gives `N ≈ 67` cars × 30 m² ≈ 2,000 m² of parking.
- If parking counts toward GFA, only about 8,000 m² is sellable.
- This is the single biggest swing assumption. The UI toggle "parking counts toward FAR" defaults to on.


> **Corrections from the app's tests (app/NOTES.md D1–D3), 2026-12-05.** The code is right and the text above was wrong:
> - **D1:** LOW coverage is **1,400 m²**, not 1,360. A LOW building stays under 10,000 m², so 4% is at most 400 m² and the 30% rule (600 m²) binds. 1,360 is correct only for HIGH at 16,000 m².
> - **D2:** C2's 10,000 m² counts **all** floor area, including basement parking. With parking at 1 per 120 m² of total area (B6 default), about 2,520–2,820 m² goes to parking. Design A at W = 12 gives **about 5 storeys of 1,400 m² ≈ 7,000 m² residential**, about FAR 3.5–3.9 sellable, not "8 storeys / FAR 5". To get 8 storeys you shrink the plate to about 900 m².
> - **D3:** under the B6 default (total area), parking for 10,000 m² is ceil(10,000/120) = **84 spaces** (≈ 2,520 m²), not 67.
> - **D4:** design B fails Z4 under the "open space provided" reading, because its open space is almost all the paved 6 m fire ring. See R18.

## 7. Stack and data (decided, from 03)

| Layer | Choice | Why |
|---|---|---|
| Map | MapLibre GL JS + OpenFreeMap Positron (self-hosted Protomaps file as fallback) | free, no key, no card |
| 3D | three.js as a 3D layer inside MapLibre | shares the depth buffer with the real buildings, so hiding behind and in front works correctly |
| Geometry | manifold-3d (WASM CSG) + polygon offsetting | robust concave offsets, sky-plane cuts and the fit check. About 0.2 ms per rebuild |
| Drawing | terra-draw | vertex dragging, self-intersection check |
| Buildings | OSM, **pre-extracted at build time** for the demo districts (Overpass was down about 35% of the time, 28–36 s per query) and shipped as static GeoJSON | reliable demo |
| Building heights | `height` → levels × 3.3 m → a hand-made table of local towers → a default by building type. Estimated heights are shown differently and can be edited by clicking | only about 32–53% of buildings have height data |
| Road width | OSM `width` / lanes / road class → **labelled estimated**, with a slider that snaps to the 10 m / 18 m / 20 m thresholds | `width` is tagged on ≤ 6% of roads |
| Not used | Google Photorealistic 3D Tiles | coverage of Bangkok unconfirmed, needs a credit card, and its terms forbid mixing with a non-Google map |
