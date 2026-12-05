# Bangkok Comprehensive Plan (ผังเมืองรวมกรุงเทพมหานคร): zone rules for a condo-feasibility tool

Research date: 2026-12-05. Citation tags like [S1] link to the numbered sources at the end. Every number in this file has a tag. Where I read a primary document (the Royal Gazette text of the 2013 plan, or the BMA's official 90-day exhibition documents for the 4th revision), the tag points to it. I give a clause number (ข้อ) wherever I could.

---

## TL;DR

* **In force today: the B.E. 2556 (2013) plan**, a Ministerial Regulation (กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556). It was published in the Royal Gazette, Vol. 130 Part 41 Kor, on 16 May 2013 [S1] and has been in force since 16 May 2013 [S2]. Its own five-year term (ข้อ 1) [S1] was overridden by s.14 of the Town Planning Act (No. 4) B.E. 2558 (2015), which keeps such plans in force until a replacement is issued [S3].
* **The 4th revision (ปรับปรุงครั้งที่ 4) is NOT in force.** Bangkok's City Planning Committee approved the draft on 9 Apr 2026 [S7][S14]. It was posted for 90 days of petitions from 10 Aug 2026 to 7 Nov or 9 Nov 2026 (sources differ, see Conflicts) [S4][S5][S6]. It still needs petition review, the planning committee, and the Bangkok Metropolitan Council. It then takes effect as a **BMA Ordinance (ข้อบัญญัติกรุงเทพมหานคร)** once published in the Royal Gazette [S5]. Expected **late 2027** [S5][S6]; one source says around September 2027 [S7]. I found nothing showing that it has been enacted.
* So **a tool must use the 2013 numbers today** and should be **plan-versioned**: the draft renumbers every zone, so "ย.10" or "พ.5" mean different things in the two plans.
* **Recommended zone: 2013 ย.10 (brown, very-high-density residential): FAR 8:1, OSR ≥ 4%** [S1, ข้อ 17]. With the 20% bonus cap, maximum FAR is 9.6 [S1, ข้อ 57]. Neighbourhoods: Phrom Phong, Thong Lo and Ekkamai along Sukhumvit, and Ari (coordinates in §4). If the tool must test condo size gates tied to road width, use **2013 พ.3 (red): FAR 7:1, OSR ≥ 4.5%**. Its gates are 5,000 m² / 10,000 m², with roads of 16 m / 30 m, or 500 m from a station [S1, ข้อ 20].
* **GIS:** the only machine-readable source of the zone polygons I found is a BMA ArcGIS 10.0 MapServer, `http://3d-cpd.bangkok.go.th/ArcGIS/rest/services/DOL/LupDolWms/MapServer/1`. It **reset the connection from my network** (it appears to be geo-blocked). A third-party GeoJSON export of the same layer **responds (HTTP 200, 498 polygons)**, and its per-zone polygon counts match the Gazette exactly. However, it has **no licence**. For the draft plan I found only raster PDF maps.

---

## 1. Which plan is legally in force? (as of 2026-12-05)

### 1.1 The B.E. 2556 (2013) plan: IN FORCE

| Item | Value | Source |
|---|---|---|
| Legal instrument | กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556 (Ministerial Regulation under Town Planning Act B.E. 2518, s.5 and s.26) | [S1] |
| Signed | 9 May 2556 (2013) by the Minister of Interior | [S1] |
| Royal Gazette | Vol. 130, Part 41 Kor, 16 May 2556 (2013), 81 pages | [S1] |
| Erratum | Vol. 130, Part 91 Kor, 9 Oct 2556. It corrects ข้อ 36 so the road-access rule reads "roads of widths per (1)–(4)" | [S1] (appended in the same PDF) |
| In force from | 16 May 2556 (2013). The 2006 (B.E. 2549) plan ended on 15 May 2013 | [S2] |
| Original term | "ให้ใช้บังคับได้มีกำหนดห้าปี" (five years, ข้อ 1) | [S1] |
| Why it is still valid | Town Planning Act (No. 4) B.E. 2558, s.14: comprehensive-plan ministerial regulations in force when that Act took effect "shall continue to be in force until the Ministerial Regulation enforcing a comprehensive plan … is newly issued and comes into force". s.10 replaced the fixed term with a review at most every 5 years | [S3] |
| Status today | Still the operative plan. Development "will continue to follow the 2013 blueprint" until the revision is promulgated | [S9][S12] |

### 1.2 The 4th revision (draft "2569/2570"): NOT in force

| Milestone | Date | Source |
|---|---|---|
| Draft announced by Governor Chadchart | 8 Dec 2023 | [S9] |
| Public hearings by district group (6 groups) | 23–24 Dec 2023; city-wide hearing 6 Jan 2024; 50 district meetings Apr–Aug 2024 | [S4] |
| Petitions in an earlier round | about 15,000 people, mostly asking to cancel planned roads | [S6] |
| Bangkok City Planning Committee (คณะกรรมการผังเมืองจังหวัดกรุงเทพมหานคร) approves draft | 9 Apr 2026 | [S7][S14] |
| 90-day public posting and petitions | 10 Aug 2026 to 7 Nov 2026 [S6], or to 9 Nov 2026 [S4][S5][S8] | |
| Next steps | BMA compiles petitions, then the planning committee, then the Bangkok Metropolitan Council. It becomes binding as a **ข้อบัญญัติกรุงเทพมหานคร** once published in the Royal Gazette | [S5][S8] |
| Expected effective date | "ปลายปี 2570" (late 2027) [S5][S6]; "towards the end of 2027, or around September 2027" [S7]; "mid-2027" [S9] | |
| Governing statute | Town Planning Act B.E. 2562 (2019) | [S4] |

**Not confirmed:** I found no report from after the petition window closed (count of petitions, committee decisions, or a Council vote). I could not open the BMA's own sites (webportal.bangkok.go.th/cpud, bmaplanning.bangkok.go.th): they returned HTTP 403 or reset the connection from my network. The project site plan4bangkok.com is run by the consultant (Chotichinda Consultants) for the BMA's Department of City Planning and Urban Development. It hosts the official 90-day documents and was reachable [S4].

### 1.3 Key changes in the draft (from the official 90-day documents)

1. **Every zone is renumbered** [S4a][S4b]. In the 2013 plan: ย.1–ย.10, พ.1–พ.5, อ.1–อ.3, ก.1–ก.5, ศ.1–ศ.2, ส. In the draft: **ย.1–ย.15** (yellow ย.1–5, orange ย.6–10, brown ย.11–15), **พ.1–พ.8**, อ.1–อ.3, **ก.1–ก.2**, a new **อก.** (rural/agricultural conservation, white with green frame and diagonals), and ส. **The ศ. (heritage) category is dropped.** The Rattanakosin area becomes พ.1/พ.2 plus a separate heritage-conservation map with height limits [S4b, ข้อ 5]. For example, the 2013 CBD zone พ.5 (FAR 10) corresponds to draft **พ.8** (FAR 10). Draft พ.5 is only FAR 7.
2. **New FAR/OSR table**, generally with higher OSR (§2.2) [S4a].
3. **Tiered transit radii**: 500 m, 650 m or 800 m from a mass-transit station, and 800 m from an interchange station (สถานีร่วม). These are measured from the station boundary [S4b, ข้อ 43–44]. The 2013 plan uses a single 500 m radius measured from the platform edge [S1, ข้อ 37]. The draft adds a 250 m radius around public Chao Phraya piers [S4b, ข้อ 45].
4. **Road tiers change** from 10/12/16/30 m to **12/16/20/30 m** [S1, ข้อ 36][S4b, ข้อ 42].
5. **Condo (อาคารอยู่อาศัยรวม) gates are rescaled** with a new 30,000 m² top tier, measured **per building** ("ในหลังเดียวกัน"). The definition explicitly includes condominiums (อาคารชุด) and dormitories [S4b, ข้อ 2, ข้อ 6–34].
6. **The FAR-bonus system is expanded** to 10 public-benefit measures plus a TOD bonus. The combined cap is **25%** when two or more measures are used, against a flat 20% cap in the 2013 plan. There is a parking-reduction incentive, a public-benefit duty on plots up-zoned relative to 2013, and FAR averaging for large projects (§2.4) [S4b, ข้อ 73–95].
7. **Greening rules**: a minimum share of open space must be pervious and planted. For large buildings, green roofs count ×2 and green walls ×3 [S4b, ข้อ 20 (ย.15) and similar clauses].
8. **Planned new roads cut from 148 to 96 lines**. The ช.2 road was shelved [S6][S5][S8].
9. Land in the Eastern Economic Corridor (EEC) zone is carved out of the plan [S4b, ข้อ 1(3)].

---

## 2. Zone rules

### 2.1 In-force 2013 plan: all zones (primary source [S1])

FAR = อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน, the total floor area of all buildings divided by plot area. OSR = อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม, the unroofed open space divided by total floor area, given as a minimum percentage. Both are defined in ข้อ 4 [S1].

The following apply in **every zone**:
- If a used plot is later subdivided, FAR and OSR are computed over all the resulting plots combined.
- OSR may never fall below the open-space minimum of the Building Control law.

In ย.8–ย.10 (and other zones, worded the same way), **at least 50% of the open space must be pervious and planted** [S1, ข้อ 15–17].

"Areas" is the number of numbered polygons listed in ข้อ 7. It is useful for validating GIS data.

| Zone | Colour [S1 ข้อ 7] | Purpose (ข้อ 7, paraphrased) | Areas | FAR [S1] | OSR ≥ [S1] |
|---|---|---|---|---|---|
| ย.1 | Yellow (low-density residential) | Promote suburban residential environment | 4 | 1:1 | 40% |
| ย.2 | Yellow | Allow expansion of good-quality suburban housing | 17 | 1.5:1 | 20% |
| ย.3 | Yellow | Maintain good suburban housing | 70 | 2.5:1 | 12.5% |
| ย.4 | Yellow | Maintain suburban housing within mass-transit service areas | 40 | 3:1 | 10% |
| ย.5 | Orange (medium-density) | Housing expansion next to the inner city | 37 | 4:1 | 7.5% |
| ย.6 | Orange | Housing near the inner city, suburban centres, industrial estates | 48 | 4.5:1 | 6.5% |
| ย.7 | Orange | Housing near the inner city within transit service areas | 30 | 5:1 | 6% |
| ย.8 | Brown (high-density) | Inner-city housing that preserves scenery and nature | 26 | 6:1 | 5% |
| ย.9 | Brown | Inner-city housing within transit service areas | 30 | 7:1 | 4.5% |
| ย.10 | Brown | Inner-city housing next to the CBD and transit | 13 | 8:1 | 4% |
| พ.1 | Red (commercial) | Community commercial centre for suburban daily needs | 21 | 5:1 | 6% |
| พ.2 | Red | Suburban community centre | 5 | 6:1 | 5% |
| พ.3 | Red | City commercial centre | 43 | 7:1 | 4.5% |
| พ.4 | Red | Secondary commercial centre around transit | 5 | 8:1 | 4% |
| พ.5 | Red | Main commercial centre (regional, Southeast Asia) | 7 | 10:1 | 3% |
| อ.1 | Purple (industrial) | Low-pollution manufacturing | 6 | 2:1 | 15% |
| อ.2 | Purple | Manufacturing | 6 | 1.5:1 | 20% |
| อ.3 | เม็ดมะปราง (plum/mauve), warehouse | Regional logistics warehousing | 1 | 1:1 | 40% |
| ก.1 | White with green frame and diagonals (rural/agricultural conservation) | Conserve rural land with drainage limits and flood risk | 16 | 0.5:1 | 100% |
| ก.2 | White with green frame and diagonals | Conserve rural and agricultural land | 13 | 1:1 | 40% |
| ก.3 | White with green frame and diagonals | Conserve rural land; coastal brackish aquaculture | 2 | 0.5:1 | 100% |
| ก.4 | Green (rural and agricultural) | Agriculture and the agricultural economy | 38 | 1:1 | 40% |
| ก.5 | Green | Rural community and service centres | 13 | 1:1 | 40% |
| ศ.1 | Light brown (heritage conservation) | Conserve national heritage; tourism | 6 | 3:1 | 10% |
| ศ.2 | Light brown | Heritage conservation with commerce and tourism | 1 | 4:1 | 7.5% |
| ส. | Blue (government institutions and utilities) | Government, religious, education, utilities | 74 | not set | not set |

The FAR/OSR values come from ข้อ 8–32 of [S1]. ส. is ข้อ 33 and has no FAR/OSR.

#### 2013 FAR bonus provisions (หมวด 3, ข้อ 50–57) [S1]

| Clause | Trigger | Who is eligible | Bonus | Limit on the extra GFA |
|---|---|---|---|---|
| ข้อ 52 | Low-income, below-market or replacement housing for existing residents within the project. Below-market means at least 20% below the project's average price per m². Low-income means monthly income at least 20% below the Bangkok household average. Replacement housing must be within 5 km of the old community | Residential use, any zone | up to **+20%** FAR | extra GFA ≤ **4×** the affordable-housing area |
| ข้อ 53 | Public open space or park on the plot. The building-code open space does not count | **อาคารสาธารณะ (public buildings) in ย.8–ย.10 and พ.2–พ.5 only** | up to **+20%** | extra GFA ≤ **5×** the open space |
| ข้อ 54 | Extra public parking (park-and-ride) within 500 m of these stations only: Thailand Cultural Centre, On Nut, Lat Krabang, Hua Mak, Bang Bamru, Taling Chan, Udom Suk, Bearing | **อาคารสาธารณะ** | up to **+20%** | ≤ **30 m²** per extra parking space. The extra parking area is excluded from FAR and OSR |
| ข้อ 55 | On-site retention (พื้นที่รับน้ำ) of ≥ **1 m³ per 50 m²** of land | Any building | **+5%**, rising pro rata | max **+20%** |
| ข้อ 56 | Energy-conservation building certified by the Thai Green Building Institute (TREES) or another body approved by the Town Planning Board: level 1 / 2 / 3 / 4 | Any building | **+5% / +10% / +15% / +20%** | must also meet the envelope heat-transfer (OTTV/RTTV) standards of the Energy Conservation Act |
| ข้อ 57 | **Combined cap** | | All bonuses together **≤ +20%** | |

*My interpretation, not confirmed in a source:* "อาคารสาธารณะ" in the Building Control Act means buildings for public gatherings, such as hotels, malls, offices and hospitals. **A pure condominium is not normally an อาคารสาธารณะ.** If that is right, a condo can use only the affordable-housing, retention and green-building bonuses (ข้อ 52, 55, 56), not the open-space or park-and-ride ones. A mixed-use podium may change this. Have a Thai lawyer confirm before encoding it.

### 2.2 Draft 4th revision: all zones (for when it takes effect; not law yet)

The source is the official one-page summary table "ตารางสรุปข้อกำหนดการใช้ประโยชน์ที่ดิน", 90-day exhibition version [S4a]. It was cross-checked against the full ข้อกำหนด text [S4b]. Colours and purposes come from ข้อ 5 of [S4b]. The draft defines OSR as unroofed open space divided by **total usable floor area** (พื้นที่ใช้สอยรวม) [S4b, ข้อ 2]. The table itself states that the full text prevails over the summary.

| Zone | Colour | Purpose (ข้อ 5, paraphrased) | FAR | OSR ≥ |
|---|---|---|---|---|
| ย.1 | Yellow | Suburban residential environment (height ≤ 12 m, min lot 100 ตร.ว.) | 1 | 50% |
| ย.2 | Yellow | Expansion of good suburban housing (height ≤ 12 m, min lot 50 ตร.ว.) | 1.5 | 25% |
| ย.3 | Yellow | Promote good suburban housing | 2 | 20% |
| ย.4 | Yellow | Maintain good suburban housing | 2.5 | 15% |
| ย.5 | Yellow | Suburban housing within the transit service area | 3 | 12.5% |
| ย.6 | Orange | Good housing next to the inner city | 3.5 | 10% |
| ย.7 | Orange | Housing expansion next to the inner city | 4 | 9% |
| ย.8 | Orange | Housing near the inner city, suburban centres, industry | 4.5 | 8.5% |
| ย.9 | Orange | Near the inner city, within transit service | 5 | 8% |
| ย.10 | Orange | Maintain housing near the inner city within transit service | 5.5 | 7.5% |
| ย.11 | Brown | Inner city, scenic and natural setting | 6 | 7% |
| ย.12 | Brown | Inner city | 6.5 | 6.5% |
| ย.13 | Brown | Inner city within transit service | 7 | 6% |
| ย.14 | Brown | Maintain inner-city housing within transit service | 7.5 | 5.5% |
| ย.15 | Brown | Inner city next to the CBD and transit | 8 | 5% |
| พ.1 | Red | Commerce and tourism in the heritage area | 3 | 12.5% |
| พ.2 | Red | Commerce and tourism in the heritage area | 4 | 10% |
| พ.3 | Red | Suburban community commercial centre | 5 | 7.5% |
| พ.4 | Red | Suburban centre | 6 | 6.5% |
| พ.5 | Red | City commercial centre | 7 | 5.5% |
| พ.6 | Red | City commercial centre for the creative economy | 7 | 5.5% |
| พ.7 | Red | Secondary commercial centre around transit | 8 | 4.5% |
| พ.8 | Red | Main CBD (regional) | 10 | 3.5% |
| อ.1 | Purple | Low-pollution industry and warehousing | 2 | 20% |
| อ.2 | Purple | Industry and warehousing | 1.5 | 25% |
| อ.3 | เม็ดมะปราง | Regional warehousing | 1 | 50% |
| ก.1 | Green | Agriculture | 1 | 50% |
| ก.2 | Green | Rural community and service centres | 1.5 | 40% |
| อก. | White with green frame and diagonals | Rural conservation in flood-prone areas (height ≤ 12 m, min lot 1,000 ตร.ว.) | 0.5 | 125% |
| ส. | Blue | Government and utilities | not set | not set |

Height limits and minimum lot sizes come from the bottom rows of [S4a]. The secondary summary [S10] reports the same FAR/OSR pairs for every zone it lists, except that it gives ก.1 as "FAR 0.5 / OSR 125%". In the official table that is อก. (see Conflicts).

#### Draft FAR bonus provisions (หมวด 3, ข้อ 73–95) [S4b]

| Clause | Trigger | Bonus | Limit |
|---|---|---|---|
| ข้อ 74 | **TOD bonus**: residential, commercial or office use within **500 m of a station or 800 m of an interchange**, in **ย.1–ย.10 only** | up to **+20%** | none |
| ข้อ 76 | Below-market or replacement housing, on site or within 5 km. Definitions are the same 20% thresholds as 2013 | up to +20% | extra GFA ≤ 4× the housing area |
| ข้อ 77 | **Condo or office** providing a day-care or elderly day-care space | up to +20% | ≤ 8× that space |
| ข้อ 78 | Public open space or park facing a public road: public buildings in **ย.11–ย.15 and พ.4–พ.8** | up to +20% | ≤ 5× the space |
| ข้อ 79 | Public open space on a river, canal or public water body: public buildings | up to +20% | ≤ 8× |
| ข้อ 80 | Public park-and-ride within **200 m** of listed suburban stations (Don Mueang, Saphan Mai, Lak Si, Min Buri, Taling Chan, Bang Wa, Bang Kapi, Hua Mak, On Nut, Bang Na and others) | up to +20% | ≤ 30 m² per extra space |
| ข้อ 81 | Transit-interchange facilities (bus or taxi waiting area, drop-off, motorcycle-taxi stand, bike parking, boat waiting area, police box) within 200 m of a station | up to +20% | ≤ 5× |
| ข้อ 82 | Space for sidewalk improvement | up to +20% | ≤ 8× |
| ข้อ 83 | Public through-road linking two public roads | up to +20% | ≤ 5× |
| ข้อ 84 | Retention of ≥ 1 m³ per 50 m² of land, on top of EIA requirements | +5%, rising pro rata | ≤ +20% |
| ข้อ 85 | Energy-conservation certification, levels 1–4 | +5 / +10 / +15 / +20% | |
| ข้อ 86 | **Two or more of the ข้อ 75 measures** | **combined ≤ +25%** | |
| ข้อ 87 | Bonus floor area is exempt from the FAR and OSR calculation | | |
| ข้อ 89 | Within 500 m of listed CBD stations (Victory Monument, Phaya Thai, Siam, Chit Lom, Asok, Sukhumvit, Silom, Sala Daeng, Chong Nonsi, Saphan Taksin and others): **up to 25% fewer parking spaces**, at 1 space per 3 m² of public-benefit space | | |
| ข้อ 90 | A public building, high-rise or extra-large building on a plot whose **FAR is higher than under the 2013 plan** must provide public-benefit space of at least half the amount the bonus clauses require | (an obligation, not a bonus) | |
| ข้อ 91–93 | FAR averaging inside large projects: > 100 rai in ย.1–5, > 50 rai in ย.6–10, > 20 rai in ย.11–15 and พ.3–8. A sub-area may reach 1.5× the zone FAR if the project total stays at the zone FAR | | |

**Unclear:** the text does not say whether the ข้อ 74 TOD bonus counts toward the 25% combined cap in ข้อ 86.

The Nation describes One Bangkok's draft "Por 8" status as allowing development "up to 12 times the land plot size … including bonuses" [S7]. That equals FAR 10 × 1.2.

---

## 3. In-plan conditions that depend on road width, and condo rules

### 3.1 2013 plan: how "on a road ≥ X m" is tested (ข้อ 36, as corrected by the 2013 erratum) [S1]

An exception that requires a road of a given width applies only if **all** the conditions in that row are met:

| Road right-of-way (เขตทาง) | Plot frontage on that road | The road must run continuously to another public road, with one end ≥ / the other end ≥ | Plot within this distance of the road edge |
|---|---|---|---|
| ≥ 10 m | ≥ 12 m | 10 m / 8 m | 200 m |
| ≥ 12 m | ≥ 12 m | 12 m / 8 m | 200 m |
| ≥ 16 m | ≥ 16 m | 16 m / 12 m | 300 m |
| ≥ 30 m | ≥ 30 m | 30 m / 16 m | 500 m |

The alternative test, "within 500 m of a mass-transit station", is measured **from the platform edge** (แนวเขตชานชาลา) [S1, ข้อ 37]. Planned widenings (road types ก/ข) count at their planned width [S1, ข้อ 36]. Planned road types ก–ช are 12, 16, 20, 30, 40, 50 and 60 m [S1, ข้อ 44].

### 3.2 2013 plan: condominium (อาคารอยู่อาศัยรวม) restrictions by zone [S1]

"GFA" here means พื้นที่อาคารรวม.

| Zone | Rule (clause) |
|---|---|
| ย.1 | Condos prohibited. Only twin and row houses are excepted, in ย.1-1 and ย.1-4 (ข้อ 8 (12)) |
| ย.2 | Prohibited, except GFA ≤ **1,000 m²** on a road ≥ **16 m** (ข้อ 9 (12)(ค)) |
| ย.3 | Above **1,000 m²** prohibited, except **1,000–10,000 m²** on a road ≥ **30 m** or ≤ 500 m from a station (ข้อ 10 (11)) |
| ย.4 | Above **2,000 m²** prohibited, except (a) **2,000–10,000 m²** on a road ≥ **10 m** or ≤ 500 m from a station, or (b) low-income housing by the BMA, the National Housing Authority or CODI (ข้อ 11 (11)). So above 10,000 m² is effectively prohibited |
| ย.5, ย.6 | Above **10,000 m²** prohibited, except on a road ≥ **30 m** or ≤ 500 m from a station, or BMA/NHA/CODI low-income housing (ข้อ 12–13 (11)) |
| ย.7 | Above **10,000 m²** prohibited, except on a road ≥ **30 m** or ≤ 500 m from a station (ข้อ 14 (11)) |
| **ย.8, ย.9, ย.10** | **No plan restriction on condo size or road** (ข้อ 15–17). Only FAR, OSR and the Building Control law apply |
| พ.1 | Above **5,000 m²** prohibited, with no exception (ข้อ 18 (9)) |
| พ.2, **พ.3** | ≤ 5,000 m² allowed. **5,000–10,000 m²**: road ≥ **16 m** or ≤ 500 m from a station. **Above 10,000 m²**: road ≥ **30 m** or ≤ 500 m from a station (ข้อ 19–20 (9)) |
| **พ.4, พ.5** | No plan restriction on condos (ข้อ 21–22) |
| อ.1, อ.2 | Above **2,000 m²** prohibited (ข้อ 23–24 (11)) |
| อ.3 | Above **1,000 m²** prohibited (ข้อ 25 (11)) |
| ก.1–ก.4 | Condos, row houses and shophouses all prohibited (ข้อ 26–29) |
| ก.5 | Prohibited, except ≤ **1,000 m²** within 500 m of a university (ข้อ 30 (9)) |
| ศ.1, ศ.2 | Above **1,000 m²** prohibited (ข้อ 31–32 (11)) |

#### Other 2013 road-gated uses relevant to mixed-use condo towers [S1]

Each of these is allowed only if the road condition **or** "within 500 m of a station" is met.

| Zone | Hotel | Commercial floor area | Office floor area |
|---|---|---|---|
| ย.8 | > 50 rooms: 16 m | 5,000–10,000 m²: 16 m; > 10,000 m²: 30 m | > 1,000 m² needs 12 m (to 2,000), 16 m (to 5,000), 30 m (to 10,000) |
| ย.9 | > 80 rooms: 12 m | 5,000–10,000: 12 m; > 10,000: 16 m | > 10,000: 16 m |
| ย.10 | > 80 rooms: 12 m | 5,000–10,000: 12 m; > 10,000: 16 m | > 10,000: 12 m |
| พ.4 | > 80 rooms: 16 m | > 10,000: 16 m | > 10,000: 16 m |
| พ.5 | > 80 rooms: 12 m | > 10,000: 16 m | > 10,000: 12 m |

The rows above are ข้อ 15 (8),(11),(12); ข้อ 16 (8)–(10); ข้อ 17 (8)–(10); ข้อ 21 (8)–(10); ข้อ 22 (8)–(10).

### 3.3 Draft 4th revision: condo gates (per building, "ในหลังเดียวกัน") [S4a][S4b]

The road-or-transit condition codes come from the summary-table legend [S4a]:

| Code | Road right-of-way ≥ | OR within this distance of a mass-transit station | OR within this distance of an interchange station |
|---|---|---|---|
| 1 | 12 m | 800 m | 800 m |
| 2 | 16 m | 650 m | 800 m |
| 3 | 20 m | 500 m | 800 m |
| 4 | 30 m | 500 m | 800 m |

In ย.8, ย.9, พ.5 and พ.6 there is an extra alternative: a road ≥ 12 m or ≥ 16 m within 250 m of a public Chao Phraya pier.

| Draft zone | ≤ 1,000 | ≤ 2,000 | ≤ 5,000 | ≤ 10,000 | ≤ 30,000 | > 30,000 m² |
|---|---|---|---|---|---|---|
| ย.1 | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ย.2 | code 3 | ✗ | ✗ | ✗ | ✗ | ✗ |
| ย.3 | code 2 | code 3 | ✗ | ✗ | ✗ | ✗ |
| ย.4 | ✓ | code 3 | code 3 | code 4 | ✗ | ✗ |
| ย.5 | ✓ | ✓ | code 3 | code 3 | ✗ | ✗ |
| ย.6–ย.10 | ✓ | ✓ | ✓ | ✓ | code 3 | ✗ |
| ย.11–ย.13 | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| **ย.14–ย.15** | ✓ | ✓ | ✓ | ✓ | ✓ | **✓ (no limit)** |
| พ.1, พ.2 | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| พ.3 | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| พ.4–พ.6 | ✓ | ✓ | ✓ | code 2 | code 3 | ✗ |
| พ.7, พ.8 | ✓ | ✓ | ✓ | ✓ | ✓ | code 3 |
| อ.1, อ.2 | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| อ.3 | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ก.1, อก. | ✗ (dormitories within 1 km of a university, and state low-income housing, excepted) | | | | | |
| ก.2 | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ (above 1,000 m² prohibited, with the same dormitory and low-income exceptions) |

Notes on the draft table:
- ✓ means allowed and ✗ means prohibited, read from [S4a] and checked against ข้อ 6–34 of [S4b].
- **พ.3 and ก.2:** the clause text is truncated in my extraction ("…เกิน" with the number missing). The rows above follow the summary table [S4a]: พ.3 has ✗ from the ≤ 10,000 m² column upward, which implies above 5,000 m² is prohibited; ก.2 has ✗ from ≤ 2,000 m² upward. Re-check against the PDF.

The draft's road-access rule (ข้อ 42) uses these tiers [S4b]:
- 12 m road: 12 m frontage; ends ≥ 12 m / ≥ 8 m; plot within 200 m
- 16 m road: 16 m frontage; ends ≥ 16 m / ≥ 8 m; plot within 200 m
- 20 m road: 20 m frontage; ends ≥ 20 m / ≥ 8 m; plot within 300 m
- 30 m road: 30 m frontage; ends ≥ 30 m / ≥ 12 m; plot within 500 m

### 3.4 Building Control rules outside the plan (flagged, NOT verified)

A real tool also needs rules from the Building Control Act and its ministerial regulations, which are not part of the comprehensive plan. Examples are the 23 m high-rise threshold, road width for high-rise and extra-large buildings, and setbacks or height relative to road width. A search result confirms that a high-rise building (อาคารสูง) is one ≥ 23 m tall under กฎกระทรวงฉบับที่ 33 (2535). An administrative-court case found a building in breach of ข้อ 2 of that regulation because the soi's right-of-way was under 10 m at some points [S15]. The rule I remember is: high-rise or extra-large buildings need ≥ 12 m of frontage on a public road ≥ 10 m wide, and ≥ 18 m wide for the largest buildings. **I did not confirm the exact text.** Verify it against the Royal Gazette before encoding.

---

## 4. Recommended zone for a condo-tower tool

### Primary recommendation: 2013 **ย.10** (brown, ที่อยู่อาศัยหนาแน่นมาก)

**Why:**
- It is the in-force zone that best matches what developers build: high-rise condos along Sukhumvit.
- The polygons are large and contiguous, so test points are not dominated by boundary error.
- It has a clean, fully cited rule set to test:
  - **FAR ≤ 8:1**. With the bonus cap the maximum is **9.6:1** [S1, ข้อ 17, 57]
  - **OSR ≥ 4%** of GFA, with **≥ 50% of the open space pervious and planted** [S1, ข้อ 17]
  - **Bonuses** of 5–20% each, capped at 20% in total: affordable housing (≤ 4× area), retention (1 m³ per 50 m² gives +5%), green building (+5/10/15/20%) [S1, ข้อ 52, 55–57]. The open-space and park-and-ride bonuses apply to public buildings only (§2.1 interpretation note)
  - **Subdivision rule**: FAR and OSR are aggregated over all plots split from a used parcel [S1, ข้อ 17]
  - **Mixed-use gates** (tested by road width or "within 500 m of a station"): commercial area 5,000–10,000 m² needs a 12 m road and above 10,000 m² needs 16 m; office above 10,000 m² needs 12 m; hotel above 80 rooms needs 12 m [S1, ข้อ 17 (8)–(10)]. The road test uses the ข้อ 36 frontage and continuity rule, and the station test is measured from the platform edge (ข้อ 37)
  - **No plan cap on condo GFA** [S1, ข้อ 17]. The binding limits are FAR/OSR and the Building Control rules (§3.4), which is realistic for Sukhumvit sois

**Concrete ย.10 test locations.** Each is a point-in-polygon check against the 2013 GIS export [S13b]. Zones of points 300–400 m away are in brackets.

| Neighbourhood | Approx. lat, lng | 2013 zone at the point | Note |
|---|---|---|---|
| Phrom Phong (Sukhumvit Soi 24 / BTS Phrom Phong) | 13.7305, 100.5697 (north side: 13.7325, 100.5697) | ย.10 | South of about 13.7265 becomes ย.9. The road surface itself returns no zone. In the draft map the area appears as **ย.15-6** (visual read of [S4c]) |
| Thong Lo (BTS Thong Lo, lower Soi 55) | 13.7242, 100.5785 (north: 13.7262, 100.5785) | ย.10 | Upper Thong Lo (about 13.7330, 100.5830) is ย.9. The draft map shows ย.14-6 north of Sukhumvit and ย.15-7 to the south (visual read of [S4c]; uncertain) |
| Ekkamai (BTS Ekkamai, Soi 63) | 13.7196, 100.5852 (north: 13.7216, 100.5852) | ย.10 | South of about 13.7156 becomes ย.9 |
| Ari (Phahonyothin Soi 7, BTS Ari) | 13.7797, 100.5446 | ย.10 | The most robust test: every point within ±400 m stays in ย.10 (polygon #363). I did not read its draft zone |

### Alternative: 2013 **พ.3** (red), if the tool must test condo size gates

Among the zones you suggested (ย.8–ย.10, พ.3–พ.5), พ.3 is the only one where **condo GFA is gated by road width or station distance** [S1, ข้อ 20]:
- **FAR 7:1, OSR ≥ 4.5%**
- Condo ≤ 5,000 m²: allowed
- 5,000–10,000 m²: road ≥ 16 m **or** ≤ 500 m from a station
- Above 10,000 m²: road ≥ 30 m **or** ≤ 500 m from a station

Sample points in the 2013 layer:
- On Nut BTS (13.7056, 100.6010)
- Saphan Khwai BTS (13.7936, 100.5498)
- Udom Suk BTS (13.6767, 100.6093)
- Pinklao (13.7750, 100.4770)

The catch: พ.3 polygons are **narrow corridors along main roads**. Points 300 m away fall into ย.6, ย.7, ย.9 or ย.10. Boundary tolerance therefore matters, because the legally binding map is the gazetted one, not the GIS copy.

**Future-proofing:** in the draft, 2013 ย.10's role (FAR 8) passes to **ย.15** (FAR 8, OSR 5%). ย.15 has no condo size limit [S4a][S4b, ข้อ 20], and it adds the green-area split for large buildings. Keep the rule engine keyed by (plan, zone).

---

## 5. Machine-readable GIS data for the zone polygons

Tested 2026-12-05 from my network (outside Thailand).

| What | URL | Test result |
|---|---|---|
| **Official BMA ArcGIS Server 10.0 MapServer**. Layer 1 is "ผังเมืองรวม 2556" (field `ZONE`). Layer 0 is the transport-project plan | `http://3d-cpd.bangkok.go.th/ArcGIS/rest/services/DOL/LupDolWms/MapServer/1` (query: `/query?where=1=1&outFields=*&outSR=4326&f=json`; ArcGIS 10.0 has no `f=geojson`) | DNS resolves to 203.155.220.225. **Every request (REST JSON over http and https, and the WMS GetCapabilities path `/ArcGIS/services/DOL/LupDolWms/MapServer/WMSServer`) was reset by the server.** Two independent GitHub projects document this service and say it geo-blocks many non-Thai networks [S13a][S13c]. Not confirmed working; it probably needs a Thai network |
| **Third-party GeoJSON export of that layer** (Kanesuan/KNS.MAP, ingested 2026-10-10 by GitHub Actions) | `https://raw.githubusercontent.com/Kanesuan/KNS.MAP/HEAD/public/data/bkk-zoning-current.geojson` | **HTTP 200**, 1,406,327 bytes, FeatureCollection with **498 features**, properties `{zone, category}`, WGS84. Its per-zone polygon counts **match the Gazette's area counts exactly for all 25 zone types** (e.g. ย.3 = 70, ย.10 = 13, พ.5 = 7). **ส. (74 areas), roads, "white" and military land are absent.** **No licence**: the repo documents non-commercial use only and says the BMA states no data licence [S13c] |
| Same layer bundled in another repo | `Danish137/bangkok-zoning-feasibility-3D/public/data/bkk-zoning-2556.geojson` (derived from the export above) | Not separately tested |
| Draft 4th-revision land-use map | Google Drive PDF from plan4bangkok.com, item 4 [S4c] | Downloaded: one A1 raster page (23.9 MB) with no vector or text layer. **No GIS release of the draft found** |
| BMA open-data portals | `data.bangkok.go.th` CKAN API; `webportal.bangkok.go.th/cpud`; `bmaplanning.bangkok.go.th`; `data.go.th` | Reset, 403 or 403. I could not check whether a zoning dataset exists there |
| Commercial API | BumiAtlas MCP, `https://bumiatlas.com/mcp/thailand` (requires sign-in), which claims Bangkok-plan zoning with FAR/OSR | Not tested |

**Legal caveat:** the binding map is the one annexed to the regulation. Treat plots near zone boundaries (say within 10 m) as "verify with the district office". The 2013 plan's ข้อ 58 has applicants file a land-use notice with the district office or the Public Works Department [S1].

---

## 6. Conflicts and unconfirmed items

1. **End of the 90-day window.** Thansettakij says 10 Aug–**7 Nov** 2026 [S6]. ThaiPBS, plan4bangkok and LAD say **9 Nov** [S5][S4][S8]. 10 Aug + 89 days = Sat 7 Nov, and 9 Nov is the following Monday, which likely explains the difference. Wikipedia says the notice period began in **June 2026** [S9], which conflicts with both. A June start was the earlier plan [S16].
2. **Expected effective date**: mid-2027 [S9], about September 2027 [S7], late 2027 [S5][S6][S8].
3. **LAD's English summary contradicts the official table** [S8]. It says Silom/Sathorn is "P.5" with FAR 10–12 and OSR 3–4%, and that areas move to "Y.10–Y.15 … FAR … 7.0–8.0–10.0". In the official draft, the CBD is **พ.8 (FAR 10, OSR 3.5%)** and brown zones top out at **ย.15 (FAR 8)** [S4a]. Treat LAD's numbers as unreliable.
4. **Same zone code, different rules.** The Nation says Ratchadamri is "Por 5 … allows up to 10 times" (true under the 2013 plan) and that Khlong Toei Port is "upgraded to Por 5 … seven times" (the draft) [S7]. Both are right but refer to different plans. Never compare codes across plans.
5. **Secondary area summary** [S10] lists the floodway "ก.1 FAR 0.5 / OSR 125%". In the official draft table that is **อก.**; ก.1 is FAR 1 / OSR 50%.
6. **"Bangkok rolls out first city plan since 2013"** (Bangkok Post, 16 May 2026, per Wikipedia [S9][S12]) sounds like enactment but concerns the draft's progress. The article was paywalled (HTTP 402) and I could not read it.
7. **Road-cut figures.** Thai sources consistently say 148 → 96 planned roads [S6][S5][S8]. One English aggregator gave "1,316 routes to 896" (seen only in a search summary; not verified).
8. **Not confirmed**: the post-petition status (number of petitions, committee outcome); the 2019 Act's own transitional section (I relied on s.14 of the 2015 amendment); the exact Building Control road-width text (§3.4); whether condos count as อาคารสาธารณะ for bonuses; whether the draft TOD bonus counts toward the 25% cap; draft zone labels for my test neighbourhoods (read visually from a raster map).
9. **Gazette access**: `ratchakitcha.soc.go.th/DATA/PDF/2556/A/041/1.PDF`-style URLs returned 403 to me. I used the ASA-hosted copy of the Gazette pages [S1], which carries the Gazette headers (Vol. 130 Part 41 Kor, pp. 1–81) and the BMA as PDF author.

---

## Sources

- **[S1]** Ministerial Regulation, Bangkok Comprehensive Plan B.E. 2556. Royal Gazette Vol. 130 Part 41 Kor (16 May 2013), with the erratum Vol. 130 Part 91 Kor (9 Oct 2013). Gazette copy hosted by the Association of Siamese Architects: https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf
- **[S2]** ASA, "ผังเมืองรวมกรุงเทพมหานคร ฉบับปรับปรุงครั้งที่ 3 คลอดแล้ว" (effective 16 May 2013): https://asa.or.th/laws/news20130517/
- **[S3]** Town Planning Act (No. 4) B.E. 2558 (2015), DPT English translation, s.10 and s.14: https://data.opendevelopmentmekong.net/dataset/50061112-9754-41c6-b10e-e57909270b67/resource/640b3743-17bb-46c1-8c6f-66290895bd3a/download/town_planning_act_no.4_b.e._2558_2015_english.pdf
- **[S4]** PLAN4BANGKOK, official project site for the 4th revision (BMA Dept. of City Planning and Urban Development; consultant-operated). 90-day documents: https://plan4bangkok.com/process/ ; downloads: https://plan4bangkok.com/download/
  - **[S4a]** "ตารางสรุปข้อกำหนดการใช้ประโยชน์ที่ดิน" (90-day version, A3 summary table): https://drive.google.com/file/d/1wCbTfC55N5UGtw7rnmqZboNiXMs7h7Aa/view
  - **[S4b]** "ข้อกำหนดการใช้ประโยชน์ที่ดิน" (full draft regulations, 129 pp.): https://drive.google.com/file/d/1TUHldvRIL8-BdzsExLCSg7rRtSFopKLl/view
  - **[S4c]** "แผนผังกำหนดการใช้ประโยชน์ที่ดินตามที่ได้จำแนกประเภท" (draft land-use map, raster PDF): https://drive.google.com/file/d/1ZlhSwsH3tJOm3q05ID6xnse64AXE7f_3/view
- **[S5]** Thai PBS Policy Watch, 11 Aug 2026 (90-day posting 10 Aug–9 Nov 2026; enactment as a BMA ordinance; late 2027): https://policywatch.thaipbs.or.th/article/agriculture-68
- **[S6]** Thansettakij: 9–10 Aug 2026 (posting 10 Aug–7 Nov 2026; late 2027): https://www.thansettakij.com/real-estate/666034 ; 2 Sep 2026 (11 zones, 148 → 96 roads, about 15,000 earlier petitions): https://www.thansettakij.com/real-estate/667968
- **[S7]** The Nation, 3 Jun 2026, "New Bangkok city plan to unlock rail-linked mega-projects…" (approved 9 Apr 2026; about September 2027; Por 8 up to 12× including bonuses): https://www.nationthailand.com/business/property/40066994
- **[S8]** LAD (law firm), "What Changes in the Draft Bangkok Comprehensive Plan 2026? 10 Key Issues…" (secondary; some figures conflict with the official table): https://www.lad.co.th/en/post/what-changes-in-the-draft-bangkok-comprehensive-plan-2026-10-key-issues-to-review-before-the-90-day
- **[S9]** Wikipedia, "Bangkok Comprehensive Plan" (timeline; last edited 21 May 2026): https://en.wikipedia.org/wiki/Bangkok_Comprehensive_Plan
- **[S10]** Thai Property Mentor, "เจาะ 24 โซนร่างผังเมืองกทม." (secondary FAR/OSR by area): https://thaipropertymentor.com/archives/36461
- **[S11]** Tilleke & Gibbins, "New Approach to Commercial Building Rules in Bangkok", 22 Feb 2013 (pre-enactment English summary; 5,000 / 10,000 m², 16 m road, 500 m station): https://www.tilleke.com/insights/new-approach-commercial-building-rules-bangkok/
- **[S12]** Bangkok Post, "Bangkok rolls out first city plan since 2013" (paywalled; title only): https://www.bangkokpost.com/thailand/general/3255824/bangkok-rolls-out-first-city-plan-since-2013
- **[S13a]** GitHub Danish137/bangkok-zoning-feasibility-3D, docs/data-sources.md and scripts/ingest/bma-zoning.mjs (documents the BMA ArcGIS service and the geo-block): https://github.com/Danish137/bangkok-zoning-feasibility-3D
- **[S13b]** GeoJSON export of BMA layer "ผังเมืองรวม 2556" (tested HTTP 200, 498 features): https://raw.githubusercontent.com/Kanesuan/KNS.MAP/HEAD/public/data/bkk-zoning-current.geojson
- **[S13c]** GitHub Kanesuan/KNS.MAP, docs/DATA_SOURCES.md (source service, licence status, excluded areas): https://github.com/Kanesuan/KNS.MAP
- **[S13d]** BMA ArcGIS endpoint (connection reset from my network): http://3d-cpd.bangkok.go.th/ArcGIS/rest/services/DOL/LupDolWms/MapServer/1
- **[S13e]** BumiAtlas Thailand land and zoning MCP (not tested): https://github.com/BumiAtlas/thailand-land-zoning-mcp
- **[S14]** Thai PBS Policy Watch, "กทม.เปิดคนกรุงค้าน 90 วัน…" (committee approval 9 Apr 2026): https://policywatch.thaipbs.or.th/article/agriculture-62
- **[S15]** Chulalongkorn University thesis (Building Control background, high-rise ≥ 23 m) and BMA Council document (court case on ข้อ 2 of กฎกระทรวง 33, sub-10 m soi): https://cuir.car.chula.ac.th/bitstream/123456789/65705/3/Chumrunpol_ch_ch2_p.pdf ; https://bmc.go.th/wp-content/uploads/2020/06/48_2562.pdf (seen only via search summaries; not read in full)
- **[S16]** Naewna, "กทม.แถลงคืบหน้าผังเมืองรวมใหม่ เตรียมเปิดรับยื่นคำร้อง มิ.ย.69 คาดประกาศใช้ปี 70": https://www.naewna.com/local/964647
