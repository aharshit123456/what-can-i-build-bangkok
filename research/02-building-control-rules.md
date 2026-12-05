# 02 — Thai building-control rules that shape a Bangkok condo envelope

Research date: 2026-12-05. Scope: rules from the Building Control Act B.E. 2522 (พ.ร.บ.ควบคุมอาคาร), its Ministerial Regulations (กฎกระทรวง, "MR"), and Bangkok bylaws (ข้อบัญญัติกรุงเทพมหานคร), as they apply to a condominium / residential building in Bangkok. FAR and OSR from the Bangkok Comprehensive Plan are in `01-bangkok-comprehensive-plan.md`. This file covers only the GFA counting rules and the interaction with them.

**How I verified this.** I read the clause text for every numeric rule below in a consolidated copy of the instrument (marked **[text read]**). Royal Gazette references (เล่ม/ตอน/date) are given so the official copies can be pulled. `ratchakitcha.soc.go.th` returned HTTP 403 to automated fetches, and `dpt.go.th` / `info.dpt.go.th` timed out, so the copies I read come from:

- the Association of Siamese Architects (ASA, `download.asa.or.th`), which hosts consolidated texts with amendment footnotes;
- yotathai.com (consolidated MR 55);
- the BMA web portal (the official BMA copy of bylaw 2544 is listed, but it served an HTML challenge to my client);
- scanned Royal Gazette pages inside the ASA PDFs, which I read visually.

Rules that rest only on secondary sources are marked **[secondary]**. Open questions are marked **⚠**.

---

## 0. Summary table (for the implementer)

| # | Rule | Applies when | Measured from | Geometry |
|---|---|---|---|---|
| 1 | High-rise (อาคารสูง) classification | occupiable building with H ≥ 23.00 m | construction ground level → roof-deck slab (gable/hip roof: → top of top-storey wall) | flag; switches on rules 3–6 |
| 2 | Extra-large building (อาคารขนาดใหญ่พิเศษ, "ELB") | ≥ 10,000 m² total floor area, or any one floor ≥ 10,000 m², in one building | sum of floor areas | flag; switches on rules 3–6 |
| 3 | Frontage / access road | HR or ELB | plot boundary on public road; road right-of-way (เขตทาง) | pass/fail gate, plus a 12 m-wide clear corridor polygon |
| 4 | 6 m fire road around the building | HR or ELB | building's outer edge | clear ring polygon (no cover) |
| 5 | 6 m from neighbours' land and from public roads, above **and below** ground | HR or ELB | outermost part of the building (balconies and basements included; foundations excluded) | inset of **every** plot edge by 6 m, for all levels |
| 6 | FAR ≤ 10:1 (Building Control); OSR ≥ 30% of plot | HR or ELB residential | plot area | area caps |
| 7 | Road setback by road width | all condo-type buildings | road centreline (W < 10 m) or road boundary (W ≥ 10 m) | inset of road-facing edges |
| 8 | Sky plane: H ≤ 2 × horizontal distance to the far side of the nearest public road | every building | road level; perpendicular to the far road boundary | sloped half-space at 2:1 rising from the far road edge |
| 9 | Waterway setback 3 / 6 / 12 m | sites next to a public watercourse | boundary of the watercourse | inset of water-facing edges |
| 10 | Openings and walls near boundaries (2 m / 3 m; 1 m / 2 m all round) | buildings < 23 m | wall or balcony edge | stepped inset of edges, by height band |
| 11 | Building-to-building spacing on one plot | several buildings < 23 m | wall or balcony faces | minimum gap between footprints |
| 12 | Area height caps (Rattanakosin, palaces, Chao Phraya banks, road strips, Suvarnabhumi, aviation) | site inside a mapped zone | usually nearest road or kerb level → highest point | horizontal cap planes or no-build zones (GIS layers) |
| 13 | Parking quantity | condo (units ≥ 60 m²) and/or large building | unit count; floor area | number of stalls → GFA consumed |
| 14 | EIA | ≥ 80 units or ≥ 4,000 m² usable area | unit count and usable area | process flag (no geometry) |

---

## 1. Definitions and classification (Building Control Act MRs + Bangkok bylaw 2544)

### 1.1 High-rise building, อาคารสูง (MR 33 ข้อ 1; Bangkok bylaw 2544 ข้อ 5(110)) [text read]
- "อาคารที่บุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้โดยมีความสูงตั้งแต่ 23.00 เมตรขึ้นไป". The rule applies to an occupiable building of **23.00 m or more**.
- **Height measurement for this definition:** "วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า สำหรับอาคารทรงจั่วหรือปั้นหยาให้วัดจากระดับพื้นดินที่ก่อสร้างถึงยอดผนังของชั้นสูงสุด". Measure from **ground level at the site** to the **roof-deck floor slab**. For a gable or hip roof, measure to the **top of the wall of the highest storey**. Parapets, lift overruns and rooftop structures above the roof slab do **not** count for classification.
- Sources:
  - MR 33 consolidated text (ASA): https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf. Royal Gazette เล่ม 109 ตอนที่ 11, 17 Feb 2535. Amended by MR 50 (เล่ม 114 ตอนที่ 67ก, 11 Nov 2540) and MR 69 (เล่ม 138 ตอนที่ 38ก, 4 Jun 2564).
  - Bangkok bylaw 2544 consolidated text (ASA): https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf. Royal Gazette เล่ม 118 ตอนพิเศษ 75 ง, 3 Aug 2544. Official BMA copy: https://webportal.bangkok.go.th/public/user_files_editor/75/basic_info/Laws/03_Yota/Legis_Building_2544.pdf

### 1.2 Extra-large building, อาคารขนาดใหญ่พิเศษ (MR 33 ข้อ 1; bylaw ข้อ 5(102)) [text read]
- The definition covers a building used for residence or for one or more kinds of business with "พื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป". The threshold is **≥ 10,000 m²** of total floor area, or of any single floor, **in the same building**. It is assessed per building, not per project.
- An ELB below 23 m still triggers all the MR 33 rules in §2.

### 1.3 Large building, อาคารขนาดใหญ่ (MR 55 ข้อ 1; bylaw ข้อ 5(101)) [text read]
- A building is "large" if either:
  - total floor area in one building is **> 2,000 m²** (MR 55 also counts any single floor > 2,000 m²); or
  - height is **≥ 15 m** and total floor area is **> 1,000 m²** (up to 2,000 m²).
- Height for this definition is measured from ground to the roof-deck slab, or for a gable roof to the top of the top-storey wall.
- Being a large building triggers the road-setback list (§4) and the 1 space per 120 m² parking rule (§8).
- Sources:
  - MR 55 consolidated (yotathai): https://www.yotathai.com/yotanews/rule55-buildinglaw. PDF: https://data.yotathai.org/legacy/uploads/2/8/0/3/28039899/%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B5%E0%B9%88_55_%E0%B8%9E%E0%B8%A3%E0%B8%9A.%E0%B8%84%E0%B8%A7%E0%B8%9A%E0%B8%84%E0%B8%B8%E0%B8%A1%E0%B8%AD%E0%B8%B2%E0%B8%84%E0%B8%B2%E0%B8%A3_update.pdf
  - MR 55 Royal Gazette reference: เล่ม 117 ตอนที่ 75 ก, 7 Aug 2543.
  - Krisdika copy of MR 55: http://app-thca.krisdika.go.th/Naturesig/CheckSig?whichLaw=law2&folderName=%a404&lawPath=%a404-2b-2543-a002

### 1.4 Other height definitions. These differ, so the tool must carry several heights.

| Purpose | Datum | Top point | Source |
|---|---|---|---|
| HR / large-building classification | construction ground level | roof-deck slab (gable: top of top-storey wall) | MR 33 ข้อ 1; MR 55 ข้อ 1 |
| Generic "building height" in Bangkok | **road level** | **highest part of the building** | bylaw ข้อ 5(7): "ส่วนสูงของอาคารวัดตามแนวดิ่งจากระดับถนนขึ้นไปถึงส่วนของอาคารที่สูงที่สุด" |
| Sky-plane rule | road level **or** site ground level | highest part (gable: top of top-storey wall) | MR 55 ข้อ 44 วรรคสอง |
| Heritage / zone caps | usually **nearest road level or kerb** | **highest part** (Thai-style roof: top of wall or gable) | each zoning bylaw (§6) |

⚠ **Implementation:** store `H_slab` (roof-deck slab above ground) for classification. Store `H_top` (highest point above road level, including parapets and lift overruns) for the sky plane and area caps. Bangkok sites are flat, but ground and road levels can still differ by 0.5–1.5 m.

### 1.5 Floor area, พื้นที่อาคาร (needed for ELB, FAR and parking) [text read]
- **MR 33 ข้อ 1, as amended by MR 50:**
  - Text: "พื้นที่ของพื้นของอาคารแต่ละชั้นที่บุคคลเข้าอยู่หรือเข้าใช้สอยได้ภายในขอบเขตด้านนอกของคานหรือภายในพื้นนั้น หรือภายในขอบเขตด้านนอกของผนังของอาคาร และหมายความรวมถึงเฉลียงหรือระเบียงด้วย แต่ไม่รวมพื้นดาดฟ้าและบันไดนอกหลังคา".
  - Count every floor that people can occupy or use, measured to the **outer face of beams or walls**.
  - **Balconies and verandas are included.**
  - **Roof decks and stairs outside the roof are excluded.**
- **Bangkok bylaw ข้อ 5(62):** same definition, including verandas and balconies. It has no roof-deck exclusion clause.
- See §9 for how this carries into FAR.

### 1.6 Open space, ที่ว่าง (MR 33; MR 55; bylaw ข้อ 5(36)) [text read]
- Open space is area with no roof and no structure over it. It may be a pond, a swimming pool, a wastewater tank, a refuse point or **open-air parking**.
- It also includes any structure **≤ 1.20 m above ground** with nothing covering it.
- **Geometry:** open space = plot − union(projections of every roofed or covered element above 1.20 m). Covered elements include podiums, canopies, eaves and covered walkways.

---

## 2. High-rise and extra-large building rules (MR 33 as amended by MR 50, B.E. 2540) [text read]

Source: https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf. MR 50 (2540) rewrote ข้อ 2–8. MR 69 (2564) changed only fire and lift clauses. MR 42 (2537) exempts mechanised parking structures from MR 33 (ข้อ 1 ทวิ).

### 2.1 Frontage and access road (ข้อ 2)

| Total floor area of the HR/ELB | Required frontage | Required road |
|---|---|---|
| **≤ 30,000 m²** | one plot side **≥ 12.00 m** long on a public road | right-of-way (เขตทาง) **≥ 10.00 m**, continuous until it joins another public road also ≥ 10.00 m |
| **> 30,000 m²** | one plot side **≥ 12.00 m** | right-of-way **≥ 18.00 m**, continuous to another public road ≥ 18.00 m |

- **Third paragraph:** the land on the road side must be **≥ 12.00 m wide, continuously all the way to the building site**. This land must be **kept clear** so fire trucks can enter and leave easily.
- ⚠ **Conflict with the brief.** The brief's "frontage ≥ 10 m" is the pre-1997 figure. The current text, as amended by MR 50 (2540), says **12 m frontage and a 12 m-wide clear access strip**. The road thresholds are 10 m and 18 m right-of-way, and the 18 m threshold is triggered by **> 30,000 m²**.
- **Geometry and test:**
  - (a) Find plot edges that touch a public road whose right-of-way is ≥ 10 m (or ≥ 18 m). The total contiguous touching length must be ≥ 12 m.
  - (b) The road must connect to the network at that width. This is a GIS check on the road graph.
  - (c) Reserve a 12 m-wide corridor polygon from that frontage to the footprint. Treat it as **no-build at ground level**.
  - ⚠ The text does not say whether upper floors may overhang the corridor. "ต้องว่าง" means the land must be open. Treat the corridor as fully clear, or at least clear to fire-truck height, and flag it.
- Supporting evidence that BMA enforces this: a 2019 BMA council committee report lists 8 HR/ELB projects on roads narrower than 10 m that "ขัดข้อ 2". https://bmc.go.th/wp-content/uploads/2020/06/48_2562.pdf [secondary, search snippet]

### 2.2 Fire road around the building (ข้อ 3)
- Text: "อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องจัดให้มีถนนที่มีผิวการจราจรกว้างไม่น้อยกว่า 6.00 เมตร ที่ปราศจากสิ่งปกคลุมโดยรอบอาคาร เพื่อให้รถดับเพลิงสามารถเข้าออกได้โดยสะดวก".
  - Provide a road with a **traffic surface ≥ 6.00 m wide**, **unroofed**, **all around the building**.
- The fire road **may lie inside** no-build strips along roads or highways created by local bylaws or other laws.
- Where a local bylaw or law fixes a **road-widening line**, the 6 m width is counted from that line.
- **Geometry:** a ring of width 6 m around the footprint, with no overhead cover. Nothing may project over it: no podium, no balcony above the ring, no porte-cochère canopy unless high and open. ⚠ It is not settled whether high cantilevers count as "cover". The conservative reading is that the ring stays fully unroofed.

### 2.3 Distance from boundaries (ข้อ 4)
- Text: "ส่วนที่เป็นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ในระดับเหนือพื้นดินหรือต่ำกว่าระดับพื้นดินต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร ทั้งนี้ ไม่รวมถึงส่วนที่เป็นฐานรากของอาคาร".
  - The **outermost extent** of an HR/ELB must be **≥ 6.00 m** from neighbouring land **and from public roads**.
  - This applies **above or below ground**, so it covers **basements**. Only foundations are exempt.
- **Geometry:** `footprint_all_levels ⊆ inset(plot, 6.0 m)`. The inset applies to every edge: neighbour edges and road edges alike.
  - On road edges, take the larger of this 6 m and the §4 road setback. §4 never exceeds 6 m from the road boundary for roads ≥ 10 m, so for HR/ELB the 6 m usually governs.
  - The 6 m ring from §2.2 normally sits inside this 6 m strip. If the building sits exactly 6 m from the boundary, the strip **is** the fire road. Leave margin for landscape or drainage.
- "เขตที่ดินของผู้อื่น" (others' land): ⚠ a canal reserve or public land (ที่สาธารณะ) is arguably "others' land". Conservatively apply 6 m to canal edges too, which is stricter than MR 55's 3 m for narrow canals (§5).

### 2.4 FAR cap and open space for HR/ELB (ข้อ 5, ข้อ 6)
- **ข้อ 5:** the total floor area of **all buildings on the plot** divided by plot area must be **≤ 10 : 1**. This includes other buildings on the same plot.
- **ข้อ 6(1):** residential HR/ELB must have open space **≥ 30% of the plot area** ("พื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร").
- **ข้อ 6(2):** commercial or other non-residential HR/ELB needs ≥ 10% of the plot. A building that also contains residential use must meet (1).
- "พื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร" means the whole permit plot, which may be several contiguous title deeds (definition added by MR 50).
- ⚠ **Possible conflict with the Comprehensive Plan.** The 2556 plan allows FAR 10 in พ.10 and FAR bonuses of up to +20% (plan ข้อ 51–57). That would reach 12 : 1, above the MR 33 cap of 10 : 1. I found no authoritative statement of which governs. Implement `FAR_max = min(plan FAR incl. bonus, 10)` for HR/ELB and flag it.

### 2.5 Basement constraints (ข้อ 7, ข้อ 8)
- Basement floors may **not** be used as dwellings.
- If floors are 3 or more levels below the road in front, or 7 m or more below it, the building needs lifts and pressurised fire stairs (≤ 60 m apart).
- **Geometry:** residential GFA may not be placed below grade.

---

## 3. Bangkok "front open space" and frontage-proximity rules (bylaw 2544 ข้อ 52(6), ข้อ 53) [text read]

These are Bangkok-specific and easy to miss.

- **ข้อ 52(6):** applies to commercial buildings, factories, warehouses, public buildings, and **buildings above 2 storeys or above 8 m**. It does not apply to residential buildings of ≤ 3 storeys that are not on a public way. A covered building that is **not on a public way (ทางสาธารณะ)** must have **front open space ≥ 6 m wide**, or **≥ 12 m wide if the building is above 3 storeys**.
  - That open space must be continuous for at least **1/6 of the building's external perimeter**. It may include side open space joined to the front.
  - It must connect via an **internal road ≥ 6 m wide** to a public way.
  - Where the road passes under the building, the **clear height must be ≥ 5 m**.
  - This open space may be shared with other buildings.
- **ข้อ 53:** a building on a public way that is exempt from 52(6) must satisfy both:
  - its side facing the public way is **longer than 1/8 of its external perimeter**; and
  - that side is **no more than 20 m** from the public way.
- **Geometry and test:**
  - Compute the building perimeter P.
  - If the road-facing façade is within 20 m of the road boundary and its length is > P/8, the building counts as "on the public way", and that is sufficient.
  - Otherwise the tool needs a clear zone ≥ 12 m deep along a façade run of length ≥ P/6, linked by a ≥ 6 m drive to the road.
  - For a tower set back far into a deep plot, this can remove a 12 m band from the buildable area.
- ⚠ The interplay between these clauses and MR 33's 6 m ring is not spelled out. Treat them as additive constraints.

---

## 4. Setbacks from public roads (Bangkok bylaw 2544 ข้อ 50 ≈ MR 55 ข้อ 41) [text read]

**Bylaw ข้อ 50 วรรคหนึ่ง (all buildings):** next to a public road **narrower than 6 m**, set the building line back **≥ 3 m from the road centreline**. No part of the building may project into this setback, except boundary fences or walls ≤ 2 m high.

**Bylaw ข้อ 50 วรรคสอง** applies to:
- buildings above 2 storeys or above 8 m;
- large buildings;
- shophouses, commercial and public buildings, warehouses and signs.

It does **not** apply to residential buildings of ≤ 3 storeys or ≤ 10 m **and** ≤ 1,000 m². **A condo is always covered.** Setbacks for covered buildings:

| Public road width W (right-of-way) | Minimum setback | Measured from | Offset from the near road boundary |
|---|---|---|---|
| W < 10 m | 6 m | road **centreline** | `6 − W/2` (e.g. W = 6 → 3 m; W = 8 → 2 m) |
| 10 m ≤ W ≤ 20 m | W/10 | road **boundary** (เขตถนน) | `W/10` (1.0–2.0 m) |
| W > 20 m | 2 m | road **boundary** | `2 m` |

- MR 55 ข้อ 41 has the same table. Its trigger list is the same, but without the residential exemption and the fence exception.
- **Width definition:** the bylaw defines "เขตทาง" as the full width between the land boundaries on both sides, including carriageway, footpaths, verges and ditches (ข้อ 5(4)).
- ⚠ The setback clauses say "ความกว้างของถนนสาธารณะ" (public road width) rather than "เขตทาง". Practice treats them as the right-of-way.
- **Geometry:** offset each road-facing plot edge inward by the table value.
  - For HR/ELB, take `max(table, 6 m)` (§2.3), which equals 6 m.
  - The setback applies to every storey: it is a vertical prism.
  - If the road has a gazetted widening line, or a Comprehensive Plan planned road (ถนนโครงการ) crosses the plot, measure from the widening line. ⚠ That data comes from `01-bangkok-comprehensive-plan.md` and BMA road-widening maps.
- **Corner truncation (bylaw ข้อ 51):** at corners of public roads 3–8 m wide meeting at an angle < 135°, fences must be chamfered with a cut ≥ 4 m long at equal angles to both roads. No fence or building part may project into the cut.
  - **Geometry:** remove a triangle at the corner.
  - MR 55 ข้อ 5 applies the same rule to roads ≥ 3 m.

---

## 5. Setbacks from canals and waterways (MR 55 ข้อ 42) [text read]

The Bangkok bylaw 2544 has **no** separate waterway-setback clause (I searched the full text), so MR 55 governs.

| Water body | Setback from its boundary (เขตแหล่งน้ำ) |
|---|---|
| Public watercourse (river, canal, ditch, คู คลอง ลำราง ลำกระโดง) **< 10 m wide** | **≥ 3 m** |
| Public watercourse **≥ 10 m wide** | **≥ 6 m** |
| Large public water body (บึง, lake, sea) | **≥ 12 m** |

- **Exempt from the setback:** bridges, dams, fences, drains, piers, signs, docks and slipways, and **open space used as parking**.
- MR 55 ข้อ 43: buildings under ข้อ 41 or 42 must keep the underside of canopies or projections **≥ 3.25 m** above the pavement. Decorative projections ≤ 50 cm are ignored.
- **Geometry:** offset each water-facing edge by the table value. Use the canal **reserve boundary** (เขตคลอง), not the water line. ⚠ The canal width is that of the gazetted reserve, which needs a BMA Drainage & Sewerage Dept dataset.
- For HR/ELB, apply `max(this, 6 m)` (§2.3) ⚠.
- **Chao Phraya River:** much stricter band rules apply under a separate bylaw (§6.3).

---

## 6. Height limits that override (area bylaws and regulations)

These are site-specific GIS layers. ASA keeps an index of all Bangkok "prohibition-area" bylaws (ข้อบัญญัติ กำหนดบริเวณห้ามก่อสร้างฯ), with PDFs: https://asa.or.th/bb-zonings/

Unless stated otherwise, height is measured from **the nearest road level or kerb** to the **highest point of the building**. For Thai-style or gable roofs, it is measured to the top of the wall or gable of the highest storey.

### 6.1 Rattanakosin and surrounds [text read from scanned Gazette pages]

| Instrument | Zone | Height cap | Other effects |
|---|---|---|---|
| Inner Rattanakosin, 2528 (Gazette เล่ม 102 ตอนที่ 64, 23 May 2528); http://download.asa.or.th/03media/04law/cba/bb/bb28-02.pdf | Zone 1 | ≤ existing building height and **≤ 16 m** | only religious and government buildings permitted |
| | Zones 2–4 | **> 16 m banned** (ข้อ 5(13)) | listed uses banned |
| Outer Rattanakosin, 2530 (Gazette เล่ม 104 ตอนที่ 56, 26 Mar 2530); http://download.asa.or.th/03media/04law/cba/bb/bb30.pdf | Zones 1–9 | **> 16 m banned** | |
| | Zone 10 | buildings over 16 m allowed but **≤ 37 m** | |
| Continuous outer-Rattanakosin area, 2542 (Phra Nakhon, Pom Prap, Samphanthawong; amended 2565); http://download.asa.or.th/03media/04law/cba/bb/bb42-upd(02).pdf and http://download.asa.or.th/03media/04law/cba/bb/bb65(02).pdf | Zone 1 | **≤ 20 m** | |
| | Zone 2 | **≤ 37 m** | the 2565 amendment exempts state buildings |
| | Zone 3 (within 50 m of listed temples) | **≤ 16 m** | |
| Thonburi side opposite Rattanakosin, 2535 (amended 2563); http://download.asa.or.th/03media/04law/cba/bb/bb35-07r.pdf and http://download.asa.or.th/03media/04law/cba/bb/bb63(02).pdf | Zones 1–2 | **≤ 16 m** | **condos (อาคารชุด) and dormitories banned** |
| | Zones 3–5 | **> 16 m banned** | |
| Around Wat Arun, 2539 | tiers | **16 / 24 / 40 / 70 m** | |

- The Wat Arun tiers are described in Council of State memo 546/2546: https://comment.ocs.go.th/main/download/dlf/pdf/%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B9%80%E0%B8%AA%E0%B8%A3%E0%B9%87%E0%B8%88%E0%B8%97%E0%B8%B5%E0%B9%88%20546-2546 and the PDF is http://download.asa.or.th/03media/04law/cba/bb/bb39.pdf (scan, not read).
- ⚠ For the outer-Rattanakosin 2530 zone 10, my reading of the scanned clause is "อาคารที่สูงเกิน 16 เมตร แต่ต้องสูงไม่เกิน 37 เมตร". Verify against the Gazette.

### 6.2 Palaces, parks and landmarks [text read unless noted]
- **Around Chitralada Palace**, 2526, amended 2538 and 2565: http://download.asa.or.th/03media/04law/cba/bb/bb26-upd(03).pdf
  - Zone 1: only detached houses, schools, clinics and religious buildings, **≤ 12 m**.
  - Zone 2: residential condos are allowed, **≤ 20 m**.
- **Around Rama 8 Bridge**, 2547: http://download.asa.or.th/03media/04law/cba/bb/bb47.pdf
  - Zone 1: **> 16 m banned**.
  - Zone 2: **> 40 m banned**.
  - Zone 3: **> 70 m banned**.
- **Also in the index but not read:** Suan Luang R.9, Benjakitti Park, Queen Sirikit Centre / Thailand Cultural Centre, Victory Monument, Thawi Watthana Palace and others: https://asa.or.th/bb-zonings/

### 6.3 Chao Phraya River, both banks (bylaw 2542, 12 Mar 2542) [text read from scan]
Source: http://download.asa.or.th/03media/04law/cba/bb/bb42-03.pdf. The bylaw covers land within **45 m of the riverbank** in the listed districts.

| Band from the riverbank | What is allowed |
|---|---|
| 0–3 m | only dams, tunnels, bridges, piers, drains, fences, sluices and gates |
| 3–15 m | buildings **≤ 8 m**, not row or shop houses; ≥ 2 m from boundaries or ≥ 4 m between buildings |
| 15–45 m | buildings **≤ 16 m** |

- **Geometry:** offset bands from the bank line, each with a height cap.

### 6.4 Road-frontage prohibition strips (dozens of Bangkok bylaws) [text read for two]
- Many arterial roads carry a **15 m strip from the road boundary** in which certain building types and heights are banned. Index: https://asa.or.th/bb-zonings/ (section "ริมถนน…").
- **Ratchaphruek Road, 2547:** http://download.asa.or.th/03media/04law/cba/bb/bb47-06.pdf. Within 15 m of the road boundary on both sides, the following are banned:
  - residential buildings other than detached houses, so **condos are banned**;
  - buildings **> 15 m** high;
  - buildings **> 2,000 m²**;
  - buildings closer than 4 m to another building or 2 m to the boundary.
- **Ratchadaphisek, Asok–Vibhavadi section, 2528:** large buildings, hotels, shophouses etc. are banned within **15 m** of the road boundary. Source: Council of State memo 546/2546 (link above).
- MR 33 ข้อ 3 expressly allows the HR fire road to lie inside such strips.
- **Geometry:** a no-build strip, or a height-cap strip, along the named road.

### 6.5 Suvarnabhumi Airport
- **Noise and land-use MR, 2547:** กฎกระทรวงกำหนดบริเวณห้ามก่อสร้างฯ เขตลาดกระบัง เขตประเวศ … บางพลี พ.ศ. 2547.
  - **Zone 1:** buildings **> 12 m banned**.
  - **Zone 3:** buildings **> 23 m banned**.
  - ⚠ Zone 2 content not verified.
  - Source: ASA news on the BMA 2563 bylaw, https://asa.or.th/laws/news20200623/ [secondary].
  - The BMA 2563 bylaw only carves out two hospital and district-office sites: http://download.asa.or.th/03media/04law/cba/bb/bb63-02.pdf (Gazette เล่ม 137 ตอนพิเศษ 144 ง, 18 Jun 2563) [text read].
- **Aviation safety zone:** Ministry of Transport notice 2551 declares the areas around Suvarnabhumi in Lat Krabang, Prawet, Min Buri, Nong Chok, Khlong Sam Wa and Saphan Sung (plus Samut Prakan) an aviation safety zone under Air Navigation Act s.58. Royal Gazette เล่ม 125 ตอนพิเศษ 26 ง, 6 Feb 2551: https://ratchakitcha.soc.go.th/documents/240118.pdf [text read].
- **Air Navigation Act s.59:** inside a safety zone, building or altering a structure (or planting trees) needs **written permission** from the competent officer (now CAAT), who may set conditions. s.60 allows removal orders. Source: [secondary] https://www.gotoknow.org/posts/668011
- **Obstacle limitation surfaces:** CAAT Regulation No. 37 on aerodrome standards (Annex 14 Vol I) defines the OLS geometry. https://www.airports.go.th/backend/uploads/files/2466212c532a3f15a08023bd81798e52.pdf [text read: header and definitions only]
- **Geometry:** inside the safety zone, cap the height by the OLS surface at the site (inner horizontal, conical, approach or transitional), measured above aerodrome elevation. This needs a CAAT / AOT height clearance. ⚠ The tool should only flag "needs CAAT/AOT height clearance" unless it implements the OLS.
- ⚠ One thesis quotes a 45 m limit for a condo near Suvarnabhumi, but that is site-specific [secondary]: http://ethesisarchive.library.tu.ac.th/thesis/2018/TU_2018_6002034137_9379_9733.pdf

### 6.6 Don Mueang Airport
- ⚠ **Not verified.** I did not find the s.58 safety-zone notice for Don Mueang. CAAT's list shows an older navaid safety zone at "ดอนเมือง (เขาอีโต เขต ทอ.)" (Gazette เล่ม 72 ตอนที่ 45, 21 Jun 2498).
- Treat Don Mueang the same way as Suvarnabhumi: flag sites within the OLS footprint (roughly 15 km for the conical surface; up to 15 km along the approach surfaces) as needing CAAT clearance.
- Source: https://www.caat.or.th/wp-content/uploads/2016/04/รายชื่อสถานที่ตั้งเครื่องอำนวยความสะดวกในการเดินอากาศและการประกาศเขตปลอดภัยในการเดิ.pdf [secondary, search snippet]

### 6.7 Other area bans worth a GIS layer
- **Eastern flood-protection area**, 2525 and 2544: http://download.asa.or.th/03media/04law/cba/bb/bb25-02r.pdf [text read]. Only detached houses, small commercial-residential buildings (≤ 15 m, ≤ 100 m² commercial), schools and clinics (≤ 23 m), and farm buildings are permitted. **Condos are effectively banned.**
- **Agricultural areas** in Phasi Charoen, Taling Chan, Bang Khun Thian and Thung Khru: same index (not read).

---

## 7. Sky plane: height vs road width (Bangkok bylaw ข้อ 49; MR 55 ข้อ 44–46) [text read]

**Bylaw ข้อ 49 วรรคหนึ่ง** (same as MR 55 ข้อ 44): "ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกิน 2 เท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวถนนด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด". The height of the building at any point must not exceed **2 × the horizontal distance** measured perpendicularly from that point to the **far boundary line of the nearest public road**.

**Formula:**
- W = right-of-way width of the nearest public road.
- d = horizontal perpendicular distance from the point to the **near** road boundary.
- Then `H(point) ≤ 2 · (W + d)`.
- Equivalently, the envelope lies below a plane that starts at **road level on the far road boundary** and rises at **2 : 1** (≈ 63.4°) towards the site.
- Example: W = 10 m and a 6 m setback give H ≤ 32 m at the front façade. The face may then rise 2 m for every extra metre of setback.

**Datum:** height is measured vertically from road level, or from the ground at the site, to the **highest part** (MR 55 ข้อ 44 วรรคสอง). Use `H_top` (§1.4).

**Special cases:**
- **Wide road nearby (bylaw ข้อ 49 วรรคสอง, Bangkok only):** if the building is on, or ≤ 100 m from, a public road **≥ 80 m wide**, and has an access ≥ 12 m wide to that road, use the **widest road** as the basis.
- **Two parallel unequal roads (MR 55 ข้อ 45):** applies when the roads are ≤ 60 m apart and the building's width along the wider road is ≤ 60 m. Use the distance to the far side of the **wider** road.
- **Corner of two unequal roads (MR 55 ข้อ 46):** use the **wider** road. The building's length along the **narrower** road must be **≤ 60 m** (≤ 15 m for shophouses).
- ⚠ The Bangkok bylaw does not restate ข้อ 45–46. Practice applies MR 55 for these cases.

**Geometry:**
- For each candidate road r, build a half-space `z ≤ 2·dist(p, farEdge_r)`.
- Choose the road per the rules above: nearest road, with the corner or parallel-road relief.
- Intersect the half-space with the other constraints. Evaluate at every vertex of the massing, using its highest point.
- ⚠ **Ambiguities:**
  - "the nearest public road" for points of a large building nearer to different roads. Conservative choice: use the binding one at each point, unless the corner or parallel-road relief applies.
  - Plots reached only by a **private** road. The rule refers to public roads, so the nearest public road may be far away, which makes the rule permissive. However, the HR frontage gate (§2.1) requires a public road anyway.

---

## 8. Parking (Bangkok bylaw 2544 หมวด 9; MR 7 as amended by MR 41, MR 64) [text read]

### 8.1 Which buildings need parking (bylaw ข้อ 83)
- Item (3): "อาคารอยู่อาศัยรวมหรืออาคารชุด ที่มีพื้นที่ห้องชุดแต่ละห้องชุดตั้งแต่ 60 ตารางเมตรขึ้นไป". Condos with units of **≥ 60 m²** need parking.
- Item (16): **large buildings** need parking regardless of unit size.

### 8.2 How many spaces (bylaw ข้อ 84–85)
- **ข้อ 84(3):** condo or apartment, **1 space per unit**.
- **ข้อ 84(16):** large building, **1 space per 120 m² of building floor area**, **or** the sum of the per-use requirements, **whichever is greater**.
- **ข้อ 85:** compute by use and by building type and take the larger total. **Round fractions up** for each use.
- **Implementation:**
  - `N_condo = count(units with area ≥ 60 m²)`. ⚠ The text says "1 คันต่อ 1 ห้องชุด". Practice applies it to the ≥ 60 m² units, because ข้อ 83(3) is the trigger. Smaller units are captured by the 120 m² rule.
  - If the building is "large": `N = max(ceil(GFA/120), N_condo + other uses)`.
  - Most Bangkok condos are large buildings, so the **1 per 120 m²** rule usually governs.
  - ⚠ Whether the 120 m² base includes the parking area itself is not defined in the text; practice varies. Flag it, and default to **GFA excluding parking**, which is the less conservative choice.
- **MR 7** (ASA consolidated: https://download.asa.or.th/03media/04law/cba/mr/mr17-07-upd64.pdf) gives the same numbers for the old Bangkok municipal area (ข้อ 3(1)): condos 1 per family for units ≥ 60 m²; large building max(sum by use, 1/120 m²). It applies outside Bangkok's bylaw as the national fallback.

### 8.3 Stall and aisle dimensions (ข้อ 86, 88)

| Stall angle to aisle | Stall size | Aisle width |
|---|---|---|
| perpendicular (> 60°) | 2.40 × 5.00 m | ≥ 6.00 m |
| angled, 30°–60° | 2.40 × 5.50 m | ≥ 5.50 m |
| parallel or < 30° | 2.40 × 6.00 m | ≥ 3.50 m |

- Driveway entrance: **≥ 6.00 m** two-way, **≥ 3.50 m** one-way.
- **Rule of thumb, not law:** allow about 25–35 m² of floor area per car including aisles and ramps.

### 8.4 Site access rules (geometry and pass/fail)
- **ข้อ 89:** the entrance centreline may not sit in an intersection and must be **≥ 20 m** from where the kerb of a public intersection starts to curve.
- **ข้อ 90:** if there are **≥ 15 spaces**, the entrance must connect to a public road **≥ 6 m wide** that continues to a wider road.
- **ข้อ 91:** the entrance must be **≥ 50 m** from the foot of a bridge ramp (with exceptions).

### 8.5 Parking-related FAR bonus and reductions
- The 2556 Comprehensive Plan ข้อ 54 grants a FAR bonus for **extra public parking** within 500 m of listed rail stations.
- That bonus applies to **public buildings** (อาคารสาธารณะ) only. Its maximum is +20%, at ≤ 30 m² of floor area per extra space.
- The **extra spaces are exempt from FAR and OSR calculations**.
- ⚠ Reports of parking reductions near rail stations in the draft new Comprehensive Plan [secondary: https://www.prachachat.net/hilight-prachachat/news-335775] are **not** enacted law as far as I could verify. No amendment to MR 7 or bylaw ข้อ 84 was found.

---

## 9. How floor area is counted for FAR in Bangkok

**What the text says:**
- **2556 Comprehensive Plan ข้อ 4:**
  - FAR = "อัตราส่วนพื้นที่อาคารรวมทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร", i.e. total floor area of all floors of all buildings divided by the land used as the building site.
  - OSR = open space free of cover **÷ total floor area** of all buildings.
  - Source: Royal Gazette เล่ม 130 ตอนที่ 41 ก, 16 May 2556 [text read from a copy of the Gazette PDF].
- The plan does **not** define "พื้นที่อาคาร", so the building-control definition applies by default (§1.5):
  - All floors that people can occupy or use, measured to the outer face of beams or walls.
  - **Balconies and verandas included.**
  - Roof deck and stairs above the roof excluded (MR 33).

**Inferences for each area type:**

| Area type | Status | Basis |
|---|---|---|
| Parking floors, including basement parking | **counted** ⚠ | Plan ข้อ 54 exempts the *additional* public parking from FAR "พื้นที่จอดรถยนต์ที่เพิ่มขึ้นให้ได้รับการยกเว้นไม่ต้องนำมาพิจารณาอัตราส่วนพื้นที่อาคารรวม…". The exemption would be pointless if parking were excluded generally. Common practice in Bangkok also counts parking. |
| Basements | **counted** | The definition does not exclude below-ground floors, and MR 33 ข้อ 4 treats basements as part of the building. |
| Balconies | **counted** | expressly included |
| Roof deck (open) | **not counted** | MR 33 definition |
| Stair or lift overrun above roof | **not counted** | MR 33 definition |
| Mechanical or plant floors, M&E rooms, refuse rooms, water tanks inside the building | ⚠ **no explicit exclusion** | "Spaces people enter or use" is open to interpretation. The conservative choice is to count them. |
| Bonus-exempt areas under the 2556 plan | **not counted** | extra public parking near stations (ข้อ 54) only |

- **Draft new Comprehensive Plan (4th revision):** the FAR-bonus list changes (riverside public space, transit interchange, pedestrian space, link roads, daycare). No source I found changes the floor-area definition. Source: https://plan4bangkok.com/about/ [secondary]. ⚠ Check the final text if it has been promulgated (see `01-bangkok-comprehensive-plan.md`).
- **OSR interaction:**
  - Building-control OSR is 30% of the **plot** for residential (bylaw ข้อ 52(1); MR 33 ข้อ 6).
  - The plan's OSR is a percentage of **total floor area**.
  - Both apply, so `max_coverage = plot − max(0.30·plot, OSR_plan·GFA)`.
- ⚠ **Conflict:** MR 55 ข้อ 33(1) states the 30% as "30 ใน 100 ส่วนของพื้นที่ชั้นใดชั้นหนึ่งที่มากที่สุดของอาคาร", i.e. 30% of the **largest floor plate**, not of the plot. Bangkok bylaw ข้อ 52(1) and MR 33 ข้อ 6(1) use the **plot**. A Bangkok condo that is an HR or ELB is governed by MR 33 and the bylaw, both on the plot basis. Use the plot basis and also check MR 55, since for big floor plates MR 55 can bind.

---

## 10. Distances to side and rear boundaries and between buildings, for buildings < 23 m [text read]

These matter only if the tool also models low-rise condos (< 23 m and < 10,000 m²). Otherwise §2.3's 6 m governs.

### 10.1 MR 55 ข้อ 50 (walls and balconies with openings)

| Building height H | Minimum distance from the land boundary |
|---|---|
| H ≤ 9 m | 2 m |
| 9 m < H < 23 m | 3 m |

- A wall closer than this must be ≥ 0.5 m from the boundary and **solid** (no openings).
- A wall may be built **on the boundary** only if the building is ≤ 15 m high **and** the neighbour gives **written consent**.
- Roof decks on such sides need a 1.80 m solid parapet.

### 10.2 Bangkok bylaw ข้อ 54 (openings next to private land)

| Part of the building | Minimum distance from the boundary |
|---|---|
| openings, doors, windows, vents or balcony edges **at storey 2 or below, or ≤ 9 m** | ≥ 2 m |
| the same **at storey 3 and above, or > 9 m** | ≥ 3 m |

- This is per storey, so it produces a **stepped** envelope.

### 10.3 Bangkok bylaw ข้อ 55 (open space all around)

| Building height | Open space required all around the building |
|---|---|
| ≤ 15 m (houses ≤ 300 m² exempt) | ≥ 1 m |
| > 15 m | ≥ 2 m |

- This open space may not be shared with another building's open space, except that of an HR or ELB.
- In Bangkok, a 15–23 m condo therefore needs **≥ 2 m even for blank walls** and **3 m for walls with openings**.
- **Geometry:** inset non-road edges by 2/3 m, stepping by height band.

### 10.4 Building-to-building on the same plot (MR 55 ข้อ 48, replaced by MR 61 B.E. 2550)
Source for MR 61 (Gazette เล่ม 124 ตอนที่ 17 ก, 26 Mar 2550): https://data.yotathai.org/legacy/uploads/2/8/0/3/28039899/%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B5%E0%B9%88_61_%E0%B9%81%E0%B8%81%E0%B9%89%E0%B8%82%E0%B9%89%E0%B8%AD_48_%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87_55.pdf

Wall with openings (or balcony) facing another wall with openings (or balcony):

| This building | Other building | Minimum gap |
|---|---|---|
| ≤ 9 m | ≤ 9 m | 4 m |
| ≤ 9 m | 9 m < H < 23 m | 5 m |
| 9 m < H < 23 m | 9 m < H < 23 m | 6 m |

Solid wall facing a wall with openings (or balcony):

| This building (solid wall) | Other building (openings) | Minimum gap |
|---|---|---|
| ≤ 15 m | ≤ 9 m | 2 m |
| ≤ 15 m | 9 m < H < 23 m | 3 m |
| 15 m < H < 23 m | ≤ 9 m | 2.5 m |
| 15 m < H < 23 m | 9 m < H < 23 m | 3.5 m |

- Two solid walls, both on buildings 15–23 m high: **1 m**.
- ⚠ **High-rise towers on one plot:** MR 55 ข้อ 48 does not cover them. MR 33 requires a 6 m fire road around **each** HR/ELB, so the minimum practical gap is **≥ 6 m** (a shared lane). Some reviewers may require each building to have its own ring, which means 12 m. Unverified.

---

## 11. EIA trigger (environmental, not building control) [text read: ASA summary table]

- **Instrument:** MNRE announcement "กำหนดโครงการ กิจการ หรือการดำเนินการ ซึ่งต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม…".
  - Dated 20 Dec 2566 [secondary: ONEP draft-amendment page https://www.onep.go.th/?p=82848].
  - Amended by **No. 2 (2568)**, Gazette เล่ม 142 ตอนพิเศษ 260 ง, 31 Jul 2568, in force 1 Aug 2568. The amendment changed only items 20 and 27 [secondary]: https://asa.or.th/laws/news20250801/
- **Item 31 (condo):** "อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป".
  - Threshold: **≥ 80 units OR ≥ 4,000 m² usable area**.
  - The EIA is submitted **at the building-permit stage**, or at the notification stage under s.39 ทวิ.
  - Source: https://download.asa.or.th/03media/04law/eqa/eia-sum.pdf
- **Item 27:** an HR (≥ 23 m) or ELB (≥ 10,000 m²) needs an EIA if it is:
  - **beside a river listed in Annex 2** (the Chao Phraya is listed), the sea, Songkhla Lake or a beach, or in or next to a national or historical park; or
  - used for retail/wholesale or private offices of ≥ 10,000 m² (the 2568 amendment adds 27.4 for mixed retail and office).
- **Geometry:** none. Expose it as a flag: almost any condo above about 4,000 m² of usable area triggers an EIA (time and cost, plus EIA-committee conditions that may tighten the massing).

---

## 12. Building Control Act and how the instruments interact

- **Building Control Act B.E. 2522:**
  - s.8 empowers MRs on form, open space, building lines and distances.
  - s.9 and s.10 empower local bylaws.
  - s.13 allows temporary Ministry of Interior prohibition notices (quoted in Council of State memo 546/2546, link in §6.1).
- **Bangkok bylaw 2544:** its preamble says it was enacted under ss.9–10 because the MRs "มีรายละเอียดบางประการไม่ครอบคลุมกับสภาพข้อเท็จจริงในพื้นที่กรุงเทพมหานคร", i.e. some MR details did not fit conditions in Bangkok.
- ⚠ **Practical rule for the tool:** MR 33, MR 55 and bylaw 2544 all apply in Bangkok. Evaluate every rule and take the **most restrictive** result. The obvious overlaps are:
  - road setbacks (identical);
  - sky plane (identical, plus the Bangkok 80 m-road relief);
  - OSR basis (plot vs largest floor);
  - side setbacks (floor-based vs height-based).
- **Pending change:** the Cabinet approved in principle a draft MR amending MR 33 on fire safety. Reports mention new definitions and compartmentation. ⚠ Status as of Dec 2026 is unknown, and nothing reported touches the envelope rules (ข้อ 2–6) [secondary]: https://www.infoquest.co.th/?p=326233

---

## 13. Algorithm sketch: from rules to a 3D envelope

```
inputs: plot polygon P (with each edge tagged: road[W, public?, centreline], water[width, type], neighbour),
        road graph, zone layers (heritage caps, road strips, airport), plan FAR/OSR (+bonus)

1. classify (iterate, because class depends on the result):
     HR  = H_slab ≥ 23.00
     ELB = max single-building GFA ≥ 10,000 (or any floor ≥ 10,000)
     LARGE = GFA > 2,000 or (H ≥ 15 and GFA > 1,000)
2. gates (fail → envelope empty or capped below 23 m / 10,000 m²):
     HR|ELB: frontage ≥ 12 m on public road ROW ≥ 10 m (≥ 18 m if GFA > 30,000), connected at that width
     parking ≥ 15 cars: access road ≥ 6 m
     zone bans (condo banned in zone?) → no residential
3. footprint polygon F (applies to all storeys):
     road edges:  offset = max(table §4, 6 if HR|ELB), measured from centreline/boundary/widening line
     water edges: offset = max(3|6|12 per §5, 6 if HR|ELB ⚠)
     neighbour edges: 6 if HR|ELB, else per height band 2/3 m (stepped) and ≥ 2 m all round if H > 15
     subtract: 12 m-wide fire-access corridor (HR|ELB), corner chamfer, Chao Phraya 0–3 m band,
               road-strip no-build zones, front-open-space zone (§3) if not "on the public way"
     basements: same inset as HR|ELB (6 m), no dwelling below grade
4. vertical constraints (min over all):
     sky plane per road: z ≤ 2·dist(p, far road edge) (+ corner/parallel/80 m-road reliefs)
     zone caps: Rattanakosin 16/20/37, Chitralada 12/20, Rama 8 16/40/70, Wat Arun 16–70,
                Chao Phraya bands 8/16, road strips 15, Suvarnabhumi 12/23, aviation OLS (flag)
5. area constraints:
     coverage ≤ plot − max(0.30·plot, OSR_plan·GFA)   (roofed projections > 1.2 m count as cover)
     GFA ≤ plot · min(FAR_plan(+bonus ≤ 20%), 10 if HR|ELB)   (parking + balconies + basements counted)
     6 m fire road ring around F must be unroofed and lie within the site
6. parking: N = max(ceil(GFA_excl_parking/120), #units ≥ 60 m²); parking GFA ≈ N·(25–35 m²) counts toward FAR
7. flags: EIA (≥ 80 units or ≥ 4,000 m²), CAAT height clearance, HR/ELB-specific systems
```

---

## 14. Flags: uncertain or conflicting points

1. **Frontage is 12 m, not 10 m** (MR 33 ข้อ 2 as amended by MR 50). The 10 m / 18 m figures are **road right-of-way** thresholds. The 18 m road is required when **GFA > 30,000 m²**.
2. **OSR base conflict:**
   - MR 55 ข้อ 33: 30% of the **largest floor**.
   - Bylaw ข้อ 52 and MR 33 ข้อ 6: 30% of the **plot**.
   - Separately, the Comprehensive Plan's OSR is a percentage of **GFA**.
3. **FAR 10 cap (MR 33 ข้อ 5) vs plan FAR + 20% bonus** in พ.10. Which prevails is unverified.
4. **Height datums differ:** ground vs road level, and roof slab vs highest point.
5. **Fire road:**
   - It must be unroofed.
   - Its relation to overhangs and podiums is unclear.
   - The 12 m access corridor's clear-height requirement is undefined.
6. **Canal setback for HR:** 3/6 m (MR 55) vs 6 m "others' land" (MR 33). Canal reserve widths need BMA data.
7. **Parking:**
   - whether "1 per unit" covers units under 60 m²;
   - whether the 120 m² base excludes parking area.
8. **GFA:**
   - Parking and basements are counted (inference plus practice).
   - Treatment of mechanical floors is undefined.
   - The new Comprehensive Plan may change definitions.
9. **Airports:**
   - Suvarnabhumi zone 2 content is not verified.
   - The Don Mueang safety-zone notice was not found.
   - Aviation OLS heights need CAAT/AOT data per site.
10. **Sky-plane road choice** for large or deep plots and private-road access. The corner and parallel-road reliefs are in MR 55 only.
11. **Outer Rattanakosin zone 10 (37 m)** was read from a scanned page. Verify.
12. **EIA base announcement year** (2566) comes from secondary sources. The item 31 threshold (80 units / 4,000 m²) was read from the ASA summary table.
13. **Primary-portal access:** ratchakitcha.soc.go.th (HTTP 403) and dpt.go.th (timeouts) could not be fetched automatically. The texts were read from ASA, yotathai and BMA-hosted consolidated copies that cite the Gazette. Re-verify against the Gazette before relying on them in production.

---

## Sources (all URLs)

**Primary or consolidated legal texts**
- MR 33 (2535), consolidated through MR 50 (2540) and MR 69 (2564), ASA: https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf
- MR 55 (2543), consolidated with MR 58 and MR 61, yotathai: https://www.yotathai.com/yotanews/rule55-buildinglaw
  - PDF: https://data.yotathai.org/legacy/uploads/2/8/0/3/28039899/%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B5%E0%B9%88_55_%E0%B8%9E%E0%B8%A3%E0%B8%9A.%E0%B8%84%E0%B8%A7%E0%B8%9A%E0%B8%84%E0%B8%B8%E0%B8%A1%E0%B8%AD%E0%B8%B2%E0%B8%84%E0%B8%B2%E0%B8%A3_update.pdf
  - Krisdika: http://app-thca.krisdika.go.th/Naturesig/CheckSig?whichLaw=law2&folderName=%a404&lawPath=%a404-2b-2543-a002
- MR 61 (2550), replacing MR 55 ข้อ 48: https://data.yotathai.org/legacy/uploads/2/8/0/3/28039899/%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B5%E0%B9%88_61_%E0%B9%81%E0%B8%81%E0%B9%89%E0%B8%82%E0%B9%89%E0%B8%AD_48_%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87_55.pdf
- MR 7 (2517), parking, consolidated through MR 41 and MR 64: https://download.asa.or.th/03media/04law/cba/mr/mr17-07-upd64.pdf
- Bangkok bylaw on building control 2544:
  - ASA: https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf
  - BMA: https://webportal.bangkok.go.th/public/user_files_editor/75/basic_info/Laws/03_Yota/Legis_Building_2544.pdf
- Bangkok prohibition-area bylaws (index): https://asa.or.th/bb-zonings/
  - Inner Rattanakosin 2528: http://download.asa.or.th/03media/04law/cba/bb/bb28-02.pdf
  - Outer Rattanakosin 2530: http://download.asa.or.th/03media/04law/cba/bb/bb30.pdf
  - Continuous outer area 2542: http://download.asa.or.th/03media/04law/cba/bb/bb42-upd(02).pdf
  - Continuous outer area, 2565 amendment: http://download.asa.or.th/03media/04law/cba/bb/bb65(02).pdf
  - Thonburi opposite Rattanakosin 2535: http://download.asa.or.th/03media/04law/cba/bb/bb35-07r.pdf
  - Thonburi opposite Rattanakosin, 2563 amendment: http://download.asa.or.th/03media/04law/cba/bb/bb63(02).pdf
  - Chao Phraya both banks 2542: http://download.asa.or.th/03media/04law/cba/bb/bb42-03.pdf
  - Chitralada 2526 (amended 2565): http://download.asa.or.th/03media/04law/cba/bb/bb26-upd(03).pdf
  - Rama 8 Bridge 2547: http://download.asa.or.th/03media/04law/cba/bb/bb47.pdf
  - Ratchaphruek Road 2547: http://download.asa.or.th/03media/04law/cba/bb/bb47-06.pdf
  - Suvarnabhumi surroundings 2563: http://download.asa.or.th/03media/04law/cba/bb/bb63-02.pdf
  - Eastern flood-protection area 2525: http://download.asa.or.th/03media/04law/cba/bb/bb25-02r.pdf
- Ministry of Transport notice declaring the Suvarnabhumi aviation safety zone, 2551 (Royal Gazette): https://ratchakitcha.soc.go.th/documents/240118.pdf
- CAAT Regulation No. 37, aerodrome standards / OLS: https://www.airports.go.th/backend/uploads/files/2466212c532a3f15a08023bd81798e52.pdf
- EIA thresholds table (ASA): https://download.asa.or.th/03media/04law/eqa/eia-sum.pdf
- EIA amendment No. 2 (2568), ASA news: https://asa.or.th/laws/news20250801/
- Bangkok Comprehensive Plan MR 2556: Royal Gazette เล่ม 130 ตอนที่ 41 ก, 16 May 2556 (definitions ข้อ 4; FAR bonuses ข้อ 51–57)
- Council of State memo 546/2546 (Bangkok prohibition bylaws: Wat Arun tiers, Ratchadaphisek strip): https://comment.ocs.go.th/main/download/dlf/pdf/%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B9%80%E0%B8%AA%E0%B8%A3%E0%B9%87%E0%B8%88%E0%B8%97%E0%B8%B5%E0%B9%88%20546-2546

**Secondary or supporting**
- Bangkok bylaw ข้อ 55 discussed in a Chulalongkorn journal article (Sarasatr 3/2567): https://so05.tci-thaijo.org/index.php/sarasatr/article/view/272771
- BMA council committee report on HR/ELB road-width violations: https://bmc.go.th/wp-content/uploads/2020/06/48_2562.pdf
- ASA news on the Suvarnabhumi 2563 bylaw and the MR 2547 zones: https://asa.or.th/laws/news20200623/
- Air Navigation Act ss.58–60 summary: https://www.gotoknow.org/posts/668011
- Thesis quoting a 45 m limit near Suvarnabhumi: http://ethesisarchive.library.tu.ac.th/thesis/2018/TU_2018_6002034137_9379_9733.pdf
- Draft new Bangkok plan (FAR bonus list): https://plan4bangkok.com/about/
- Parking reductions near stations (draft, older report): https://www.prachachat.net/hilight-prachachat/news-335775
- EIA thresholds explainer: https://www.too-architects.com/th/ideas/eia-and-buildings-required-to-prepare-an-environmental-impact-assessment-report
- ONEP 2566 announcement and draft amendment page: https://www.onep.go.th/?p=82848
- Cabinet approval of a draft MR 33 fire-safety amendment: https://www.infoquest.co.th/?p=326233
