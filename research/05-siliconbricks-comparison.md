# 05: Silicon Bricks: requirements sheet and comparison with our app

Scraped 2026-12-05 from siliconbricks.co. Pages read: `/`, `/llms.txt`, `/lifecycle/concept`, `/lifecycle/design`, `/bim`, `/floorsense`.
Not read (linked only): `/lifecycle/sell|build|run`, `/walkthroughs`, `/commercial`, `/navigation`, the industry pages, `/work/west-bengal-residences`, the blog.
Silicon Bricks doesn't publish pricing, testimonials, accuracy figures or its tech stack.

## 1. What Silicon Bricks is

"The AI team for your building project": AI agents plus engineers who check every result. The service covers the whole life of a building, from the plot through concept, design, sales and construction to operations.
- **Buyers:** developers, landowners, architects, QS teams, contractors, and mall and hotel operators.
- **Regions:** India, Thailand, the UAE, and the rest of APAC and EMEA.
- **Delivery:** a service ("first result in days"), delivered as a link to a private portal. It is not self-serve software.

The service closest to our assignment is the **Concept study**. Its example is a hotel over retail on Ratchadamri Road, Bangkok.

## 2. Requirements sheet (as stated on the site)

| ID | Stage | Requirement | Input | Output | Source |
|---|---|---|---|---|---|
| SB-C1 | Concept | Accept a plot boundary | Survey, site plan or coordinates | Plot | /lifecycle/concept |
| SB-C2 | Concept | Take the applicable zoning or master plan | Supplied by the client | Rule set | /lifecycle/concept |
| SB-C3 | Concept | Take a use mix | Homes, shops, offices or a mix | Programme | /lifecycle/concept |
| SB-C4 | Concept | Work out the permitted size | C1 to C3 | Permitted envelope and area | homepage |
| SB-C5 | Concept | Produce 2–3 concepts in 3D | C1 to C4 | 3D options | /lifecycle/concept |
| SB-C6 | Concept | Run a bye-law check per concept (FSI, setbacks, height) | Concepts | Check per option | /lifecycle/concept |
| SB-C7 | Concept | Give built-up and saleable area per concept | Concepts | Area figures | /lifecycle/concept |
| SB-C8 | Concept | Give a first cost range per concept | Concepts and rates | Budget range | /lifecycle/concept |
| SB-C9 | Concept | Hand the concept model on to design without redrawing | — | Seed model | /lifecycle/concept |
| SB-D1 | Design | Build a BIM model from a 2D drawing set (PDF, DWG, scans), with no survey | Drawings | BIM model | /bim |
| SB-D2 | Design | Do a full bye-law check that cites each clause and pins each finding to the sheet and the model location | Drawings and bye-laws | Findings report (e.g. 62 sheets, 164 rules, 34 findings) | homepage, /lifecycle/design |
| SB-D3 | Design | Produce quantity take-off and a BOQ | Model | Quantity schedule | /bim |
| SB-D4 | Design | Give cost per floor and per option, with a range; a design change re-costs the same day | Model and rates (theirs or published local ones) | Cost model | /bim |
| SB-D5 | Design | Show priced design options live (facade, colour) | Model | Price per option | homepage |
| SB-D6 | Design | Keep every version, with its price, in a private project portal | — | Portal (phone and laptop) | /lifecycle/design |
| SB-A1 | Architects | Produce presentation renders and a deck | Drawings, material board | Images, deck | homepage |
| SB-A2 | Architects | Convert between drawings and models (PDF/DWG ↔ SKP/IFC/GLB) | Files | CAD sheets, models, quantities | homepage |
| SB-S1 | Sell | Produce a launch film and stills | Drawings, finishes | Film, stills | homepage |
| SB-S2 | Sell | Give buyers a 3D walkthrough to pick tower, floor and flat, with balcony views and sun at any hour | Plans, unit list | One shareable link | homepage, llms.txt |
| SB-S3 | Sell | Give tenants and advertisers a 3D leasing view | Drawings, photos | Units and screens marked in 3D | homepage |
| SB-B1 | Build | Track progress against the model and programme from phone photos or 360° video | Model, programme, photos | Month-by-month build and spend | homepage, llms.txt |
| SB-R1 | Run | FloorSense: footfall, queues, safety alerts and plain-language search over existing CCTV, with no face recognition, running on one on-site server | Camera feeds, plans | Live floor map, counts, alerts | /floorsense |
| SB-R2 | Run | Wayfinding screen and AI concierge (connects to the hotel PMS) | Tenant list, plans | Lobby screen and phone app | homepage, llms.txt |
| SB-R3 | Run | Running-cost view (energy, maintenance, replacements) | Bills, equipment list | One screen | homepage |
| SB-X1 | Cross-cutting | An engineer signs off every AI result | — | — | homepage |
| SB-X2 | Cross-cutting | Integrations with SAP, Oracle, Farvision, P6, MS Project, Salesforce, LeadSquared, Yardi, MRI and OPERA | — | — | llms.txt only (unconfirmed) |
| SB-X3 | Cross-cutting | Read and write AutoCAD, Revit/IFC, SketchUp, Blender, GLB and Excel files | — | — | homepage |

## 3. Comparison with our app

Our app covers **only SB-C1 to SB-C7**, and only for **one zone (Y10) in Bangkok**. That is by design for the assignment. On that slice it is more explicit and better grounded in sources than the site shows.

### Overlap: Concept study

| SB req | Silicon Bricks | Our app | Verdict |
|---|---|---|---|
| C1 plot | Client sends a survey, site plan or coordinates; their team digitises it | User draws or edits the polygon live on the map (terra-draw) | **Ours is self-serve and instant**; theirs accepts more input formats |
| C2 zoning | Client supplies the zoning or master plan | Zone looked up from the BE 2556 Bangkok zoning GeoJSON by point-in-polygon; a plot that crosses a zone boundary is flagged | **Ours looks it up automatically**, but for Y10 only |
| C3 use mix | Homes, shops, offices or a mix | Residential building type (condo), with a unit-size slider | Theirs covers more uses |
| C4 permitted size | "Permitted size" | Exact 3D envelope built with manifold-3d CSG. It covers per-edge setbacks, the sky plane from the governing road (B2), and the LOW and HIGH regimes, with FAR and OSR caps | **Ours goes deeper and is easier to inspect** (geometry is shown, not just numbers) |
| C5 options in 3D | 2–3 concepts | 2 designs (A: low-rise slab; B: podium and tower) shown among real OSM buildings and roads | Comparable; they offer one more option |
| C6 rule check | FSI, setbacks, height | Pass / conditional / fail checklist per design: FAR, OSR, coverage, setbacks, sky plane, high-rise access (H1, H2, H4), parking (B6), open space Z4, the B8 road-facing face, EIA thresholds. Each rule has a plain-language explanation | **Ours checks more rules and shows its reasoning**; theirs is reviewed by an engineer |
| C7 areas | Built-up and saleable | GFA, FAR as counted, storeys, units, parking stalls and area | Equal or better |
| C8 cost | First cost range | **None** | Gap |
| C9 hand-off to design | Concept seeds the BIM model | **None** (no export) | Gap |

### What we have that they don't show
- **Self-serve and live.** Every change to the plot, road width or slider rebuilds the envelope in about 1 ms, with no reload. Their service takes days.
- **Real surrounding context.** 2,382 OSM buildings and 699 roads, with estimated heights shown by tint.
- **Every rule traced to its source.** Each rule is tied to MR 33, 55 and 61, the Bylaw 2544 and the Plan 2556 Y10 text, with translations in `docs/translations/`. Known spec discrepancies are written down (NOTES.md D1–D4).
- **Automatic frontage and road-width estimate** from OSM, which the user can override.
- **Tests.** 55 Vitest tests, including a worked example and an L-shaped plot with a reflex corner.

### Gaps if we wanted to match their Concept study
1. **Cost range per design (SB-C8).** Rate per m² by use × GFA, plus basement and parking, with a low–high band. This is cheap to add.
2. **A third option (SB-C5)**, e.g. a mid-rise or courtyard scheme.
3. **Mixed use (SB-C3).** Retail podium plus residential; the rules change by use.
4. **Saleable versus gross area (SB-C7).** An efficiency factor for net sellable area.
5. **Export (SB-C9).** GLB or IFC of the massing, and a PDF report of the checklist.
6. **More zones.** Other Bangkok zones (and the draft 4th revision) only need extra rule tables, because the engine is driven by those tables.
7. **Shareable link.** Our URL parameters (`?cam=&sel=`) already cover part of this; the plot and settings would also need to go into the URL.

### Out of scope (their wider lifecycle)
SB-D1 to D6 (drawings to BIM, take-off, BOQ), SB-A* (CAD and render services), SB-S* (sales and leasing walkthroughs), SB-B1 (progress tracking), SB-R* (CCTV analytics, wayfinding, operations) and SB-X2 (enterprise integrations). These are separate products, and several depend on human engineers.

## 4. Takeaway

Silicon Bricks sells a broad, human-checked service, and a concept study is its way in. Our app is a narrow, automated concept-study engine. It is stronger on rule depth, transparency and speed for one zone. It has no cost, no export, and covers one use and one zone. The quickest ways to close the gap on their concept study are **cost ranges** and a **report export**.

---

## 5. Against the actual assignment brief (General Machines "Generalist Assignment" PDF)

The brief says Silicon Bricks is the partner and that the problem is "a project they're working on right now". Their concept study (SB-C1 to C9 above) is the product this assignment stands in for.

### §3 What to build

| Brief requirement | Status | Evidence / gap |
|---|---|---|
| Input: plot | ✅ | terra-draw polygon on the map |
| Input: location or zone | ✅ | Zone from the BE 2556 GeoJSON by point-in-polygon; a boundary crossing is flagged |
| Input: the road it faces | ✅ | Frontage edge picked automatically from OSM (alt-click to change); W estimated from OSM, with manual override |
| Input: **building type** (e.g. a condo) | ⚠️ **Fixed to condo** | `PROFILE.building = 'condo'`; there is no type selector. The brief's "Live" line names changing the building type explicitly |
| Output: rules that apply (FAR, OSR, setbacks, height) | ✅ | Rules panel with values, sources and explanations (`explain.ts`) |
| Output: the space the building may fill | ✅ | 3D envelopes for the LOW and HIGH regimes plus the sky plane (manifold-3d) |
| Output: ≥ 2 designs, each with a pass/fail checklist | ✅ | A (slab) and B (podium and tower), each with a verdict and checklist (`verdict.ts`) |
| Scope: one zone, done properly | ✅ | Y10, with sources in `docs/translations/` |
| Any plot shape | ✅ | Concave plots handled exactly (tested with an L-shaped plot and a reflex corner) |
| Accurate: follows the real outline, each rule visibly changes it, floor areas add up | ✅ mostly | Per-edge setbacks and the sky plane are visible; area tests pass. Known open items: NOTES D1–D4 and the B9 corner chamfer (listed, not checked) |
| Real site: actual buildings and roads in 3D | ✅ | 2,382 OSM buildings and 699 roads. Only 8 buildings have a tagged height and 125 have levels; the rest are estimated |
| Live: change plot, road or type, no reload | ⚠️ | Plot and road are live. **Type isn't, because there's only one** |
| Finished: smooth on a normal laptop, client-ready | ⚠️ Unverified | NOTES: "Real-GPU rendering and frame rate … not profiled"; "terra-draw vertex dragging … with real mouse input" not verified. The panel subtitle says "v0.1 learning tool", which doesn't read as client-ready |

### §5 What to submit

| Part | Status |
|---|---|
| 1. Live link (public) | ❌ Not deployed yet (`dist/` builds, 5.3 MB) |
| 2. Repo | ❌ `app/.git` has **no commits** and no remote |
| 3. One-pager (4 headings) | ⏳ The candidate writes it; the brief's heading 3 asks for stack, allowed-space method, site data and smoothness |
| 4. Transcripts (2–3 raw first sessions plus a "what did the AI miss" note) | ⏳ Export the research and planning sessions |
| 5. Setup (6 answers) | ⏳ |
| 6. Best project | ⏳ |
| 7. About you | ⏳ |
| Doc and all links viewable signed out | ⏳ The server checks this |

### Priority before the deadline (2026-12-06 23:55 UTC)
1. Commit, push to a public repo, and deploy `dist/` (Vercel, Netlify or GitHub Pages); then check the live link signed out.
2. A **building-type selector** (at least condo vs another Y10-permitted type such as an office or hotel, with its own parking, unit and EIA rules). This is the one gap the brief names explicitly.
3. A real-browser pass: drag vertices, move the sliders, check frame rate on a laptop, fix anything that breaks ("we will try to break it").
4. Polish for a client: remove "v0.1 learning tool"; an empty or invalid plot and an off-zone plot should fail gracefully.
5. Nice to have, from the Silicon Bricks comparison: a cost range per design, and exports.
