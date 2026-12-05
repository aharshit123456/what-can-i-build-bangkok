# 05 — Rule differences by building type (ย.10, Bangkok)

Research date: 2026-12-05. Scope: what changes when the engine's building type is apartment, hotel, office, retail or mixed (condo tower over a retail podium) rather than condo. Rule IDs are from [00-rules-spec.md](00-rules-spec.md). The ย.10 use gates (Z6) are already verified in [04-y10-deep-dive.md](04-y10-deep-dive.md) and are only cross-referenced here.

**Confidence:** **T** = I read it in the primary text (page given) · **S** = secondary source only · **?** = unverified or an interpretation · **A** = our assumption for the engine.

**Primary texts read for this file**

| Short name | File | How read |
|---|---|---|
| Bylaw 2544 | `docs/02-building-control/bangkok-bylaw-2544-ASA.pdf` | text layer (numbers intact; some tone marks dropped). I also checked p. 27 against the page image |
| MR 7 | `docs/02-building-control/MR07-parking-consolidated-upd64.pdf` (consolidated through MR 41 (2537) and MR 64 (2555)) | text layer |
| MR 33 | `docs/02-building-control/MR33-highrise-consolidated-upd69.pdf` | text layer |
| MR 55 | `docs/02-building-control/MR55-consolidated.pdf` | page images, pp. 6–7 |
| Plan 2556 | `docs/01-plan-2013/plan-2556-ministerial-regulation-gazette.pdf` | text layer, PDF pp. 77–78 (Gazette pp. 77–78) |
| EIA 2566 | **new:** `docs/04-other/EIA-announcement-2566-gazette-ASA.pdf`, the MNRE announcement of 20 Dec 2566, Gazette เล่ม 141 ตอนพิเศษ 4 ง, 5 Jan 2567 (ASA copy of the Gazette, from `download.asa.or.th/03media/04law/eqa/ma66-06.pdf`) | page images, PDF pp. 2–4 and 24 (broken font encoding, so the text layer is unusable) |
| EIA 2568 | **new:** `docs/04-other/EIA-amendment-2-2568-gazette-ASA.pdf`, the MNRE announcement (ฉบับที่ 2) 2568, Gazette เล่ม 142 ตอนพิเศษ 260 ง, 31 Jul 2568, pp. 5–7 (from `download.asa.or.th/03media/04law/eqa/ma68(02)-10.pdf`) | page images, PDF pp. 1 and 3 |
| Building Control Act 2522, ss. 9–10 | Krisdika consolidated text, via a Mahidol mirror (not saved) | text layer |

---

## 0. Summary matrix

| Rule | Condo (baseline) | Apartment | Hotel | Office | Retail | Mixed (condo over retail) |
|---|---|---|---|---|---|---|
| B3/H6 open space (building control) | 30% of plot (T) | 30% (T) | **10%** (T) or 30% (**?**, see Q1) | **10%** (T) | **10%** (T) | **30%** (T) |
| Z3 plan OSR | 4% of GFA (T) | same | same | same | same | same |
| B6 parking, per-use ratio | 1 per unit, units ≥ 60 m² trigger (T) | same as condo (T) | 10 for first 30 rooms, then 1 per 5 rooms up to 100, then 1 per 10 rooms; + 1 per 10 m² of hall (T, bylaw). MR 7: 1 per 10 m² hall + 1 per 20 m² commercial (T, MR 64) | 1 per 60 m² (T) | shop / commercial building: 1 per 60 m²; department store / mall: 1 per 20 m²; market: 1 per 120 m² (T) | condo + retail, each rounded up (T) |
| B6 large-building floor | max(1 per 120 m², Σ per-use) for every type (T) | ← | ← | ← | ← | ← |
| B7 EIA | ≥ 80 units or ≥ 4,000 m² usable (item 31, T) | same item 31 (T) | ≥ 80 rooms or ≥ 4,000 m² usable (item 30, T) | HR/ELB used as office, the whole building or ≥ 10,000 m² (item 27.3, T) | HR/ELB used for retail, the whole building or ≥ 10,000 m² (item 27.2, T) | item 31 for the residential part; item 27 only if retail is the whole building or ≥ 10,000 m² (T text, **?** reading) |
| Z6 ย.10 use gate | none | none | > 80 rooms → road ≥ 12 m or ≤ 500 m to a station (T, 04) | > 10,000 m² → road ≥ 12 m or station (T, 04) | > 5,000 m² → 12 m; > 10,000 m² → 16 m; or station (T, 04) | the retail part is gated as retail (T, 04) |
| Z2 FAR bonus eligibility | ข้อ 52 (affordable housing), 55, 56 | same | ข้อ 53, 54 (public building), 55, 56 | 55, 56; 53/54 only if office counts as a public building (**?**) | 53, 54, 55, 56 | 52 + 55, 56; 53/54 **?** |
| Bylaw 52(7): 2 m uncovered rear walkway | no | no | yes (T) | yes, if an office is an "อาคารพาณิชย์" (**?**) | yes (T) | **?** |
| H7: no dwelling below ground | yes (T) | yes | **?** (do hotel rooms count as dwellings?) | n/a | n/a | yes, for the residential part |

All other rules (C1–C3, B1, B2, B4, B5, B8, B9, L1–L3, H1–H5) are **the same for every type**. I checked them clause by clause; §4 lists the evidence.

---

## 1. Parking: the common machinery (bylaw 2544 ข้อ 83–85; MR 7)

### 1.1 Bylaw 2544 ข้อ 83: triggers (PDF p. 27, read in the text layer and the page image) — T

| Item | Type | Trigger (when a per-use requirement exists) |
|---|---|---|
| (2) | โรงแรม (hotel) | **every hotel** (no size limit) |
| (3) | อาคารอยู่อาศัยรวมหรืออาคารชุด (apartment or condo) | "ที่มีพื้นที่ห้องชุดแต่ละห้องชุดตั้งแต่ 60 ตารางเมตรขึ้นไป", i.e. unit area ≥ 60 m² |
| (4) | ภัตตาคาร (restaurant) | table area ≥ 150 m² |
| (5) | อาคารสรรพสินค้า (department store) | "พื้นที่ห้องขายสินค้าตั้งแต่ 300 ตารางเมตรขึ้นไป", i.e. sales-room area ≥ 300 m² |
| (6) | สำนักงาน (office) | "พื้นที่ห้องทำงานรวมตั้งแต่ 300 ตารางเมตรขึ้นไป", i.e. total work-room area ≥ 300 m² |
| (7) | ตลาด (market) | ≥ 300 m² usable area per building |
| (16) | อาคารขนาดใหญ่ (large building) | always |
| (17) | ห้องโถง (hall) of a hotel (2), a restaurant (4) or a large building (16) | always |
| (18) | อาคารพาณิชย์ (commercial building) | ≥ 300 m² of commercial-use area, "เว้นแต่ที่ได้กำหนดไว้แล้วในข้อนี้" (unless already covered by another item) |

The paragraph closing ข้อ 83 sets the area basis for items (4)–(10), (12), (13), (15), (17) and (18): "ให้คิดพื้นที่รวมทุกห้องที่ใช้สอยประเภทเดียวกันภายในอาคารโดยไม่รวมพื้นที่ห้องน้ำ ส้วม ลิฟต์ ห้องนิรภัย ห้องเก็บเอกสารที่ไม่มีคนเข้าใช้สอย", i.e. the total of all rooms of that use, **excluding toilets, lifts, strongrooms and unoccupied document stores**. Items (2), (3) and (16) are not in this list.

Definitions (PDF pp. 6–7, T):
- **5(106) อาคารพาณิชย์:** "อาคารที่ใช้เพื่อประโยชน์ในการพาณิชยกรรม หรือบริการธุรกิจ …", i.e. a building used for commerce **or business services**.
- **5(108) อาคารสรรพสินค้า:** a building or part of one with an area for displaying or selling goods of **≥ 300 m²**, "โดยมีการแบ่งส่วนของอาคารตามประเภทของสินค้าหรือตามเจ้าของพื้นที่" (divided by type of goods **or by owner of the space**), whether or not it is divided into rooms.
- **5(109) อาคารสาธารณะ:** the examples include **โรงแรม, ตลาด, ห้างสรรพสินค้า, ศูนย์การค้า** and อาคารจอดรถ. Offices and condos are not among the examples.
- **5(113) อาคารอยู่อาศัยรวม:** a building, or part of one, used as a residence for several families in separate units. It "ให้หมายความรวมถึงหอพักด้วย" (includes dormitories).

### 1.2 Bylaw 2544 ข้อ 84: ratios (PDF pp. 27–28) — T

| Item | Ratio (Thai, abridged) | Ratio |
|---|---|---|
| (2) hotel | "โรงแรมที่มีห้องพักไม่เกิน 100 ห้อง ให้มีที่จอดรถไม่น้อยกว่า 10 คัน สำหรับห้องพัก 30 ห้องแรก ส่วนที่เกิน 30 ห้องให้มีที่จอดรถ 1 คันต่อจำนวนห้องพัก 5 ห้อง / โรงแรมที่มีห้องพักเกิน 100 ห้อง … ส่วนที่เกิน 100 ห้องให้มีที่จอดรถ 1 คันต่อจำนวนห้องพัก 10 ห้อง" | R ≤ 30: **10** · 30 < R ≤ 100: **10 + ⌈(R−30)/5⌉** · R > 100: **24 + ⌈(R−100)/10⌉** |
| (3) apartment or condo | "1 คันต่อ 1 ห้องชุด" | **1 per unit** |
| (4) restaurant | 10 for the first 150 m² of table area, then 1 per 20 m² | |
| (5) department store | "1 คันต่อพื้นที่อาคาร 20 ตารางเมตร" | **1 per 20 m²** |
| (6) office | "1 คันต่อพื้นที่อาคาร 60 ตารางเมตร" | **1 per 60 m²** |
| (7) market | 1 per 120 m² | |
| (16) large building | "1 คันต่อพื้นที่อาคาร 120 ตารางเมตร หรือ … ตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เป็นที่ประกอบกิจการในอาคารขนาดใหญ่นั้นรวมกัน ทั้งนี้ ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์บังคับ" | **max(1 per 120 m² of floor area, Σ per-use)** |
| (17) hall | 1 per 10 m² | |
| (18) commercial building | "1 คันต่อพื้นที่อาคาร 60 ตารางเมตร" | **1 per 60 m²** |

The hotel tiers are my arithmetic: the first 100 rooms give 10 + 70/5 = 24 spaces. Per-tier rounding is not stated (see Q6).

**ข้อ 85 (p. 28), T:** "ให้คำนวณตามประเภทการใช้สอยรวมกัน หรือประเภทอาคารโดยให้ใช้จำนวนที่จอดรถรวมที่มากกว่าเป็นเกณฑ์ หากมีเศษของจำนวนที่จอดรถในแต่ละประเภทการใช้สอย ให้คิดเป็นที่จอดรถ 1 คันของแต่ละประเภท". Compute by use (summed) or by building type and take the larger total. **Round up separately for each use.**

**ข้อ 84 head:** "อาคารหรือส่วนหนึ่งส่วนใดของอาคารหลังเดียว หรือหลายหลัง…". A **part** of a building that falls into a listed type carries that type's requirement. This is how ground-floor retail in a condo picks up its own parking (§5).

### 1.3 How the large-building rule combines (all types)

Every design the engine produces is a large building (GFA > 2,000 m², C3). So for every type:

```
N_use[i] = ceil(per-use formula for use i)          (only if use i passes its ข้อ 83 trigger)
N        = max( ceil(A_basis / 120),  Σ_i N_use[i] )   bylaw 84(16) + 85
```

`A_basis` = "พื้นที่อาคาร" (all floor area, parking included under the literal reading). This is the existing circularity question R8, and it applies to every type.

Which term binds, using typical numbers (my arithmetic, **not law**):
- **Condo / apartment:** whichever is larger, 1 per unit (units ≥ 60 m²) or 1 per 120 m². Unchanged.
- **Hotel:** the per-room rule is very light. 200 rooms → 24 + 10 = 34 spaces, against ≈ 100 from 1/120 for a 12,000 m² hotel. **So the 1/120 rule binds, unless the hotel has large halls (1 per 10 m²)**: a 1,000 m² ballroom adds 100 spaces.
- **Office:** 1 per 60 m² of office area (net of toilets, lifts etc.) is about twice the 1/120 rule. **The per-use term binds.**
- **Retail (department store or mall):** 1 per 20 m² is six times the 1/120 rule. **The per-use term dominates.** At about 30 m² per car, the parking area is about **1.5× the retail area itself**. This is the biggest massing driver of any type.
- **Retail (a shop or commercial building ≥ 300 m²):** 1 per 60 m², the same as office.

### 1.4 MR 7 (national, as amended by MR 64, 2555) — T, with an applicability question

MR 7 ข้อ 3(1) applies "ในเขตท้องที่กรุงเทพมหานคร เฉพาะในเขตเทศบาลนครหลวงตามประกาศของคณะปฏิวัติ ฉบับที่ 25 ลงวันที่ 21 ธันวาคม พ.ศ. 2514", i.e. only the old Bangkok municipal area (PDF p. 2).

| MR 7 clause (PDF p.) | Type | Ratio in the old Bangkok municipal area | Same as bylaw? |
|---|---|---|---|
| ข้อ 2(2) as amended by MR 64 (p. 1) | hotel, trigger | "โรงแรมที่มีพื้นที่ห้องโถงหรือพื้นที่ที่ใช้เพื่อกิจการพาณิชยกรรม … ตั้งแต่ 300 ตารางเมตรขึ้นไป" (hall or commercial area ≥ 300 m²) | **differs** (bylaw: every hotel) |
| ข้อ 3(1)(ข) as amended by MR 64 (p. 2) | hotel | "1 คันต่อพื้นที่ห้องโถง 10 ตารางเมตร … และไม่น้อยกว่า 1 คันต่อพื้นที่ที่ใช้เพื่อกิจการพาณิชยกรรม 20 ตารางเมตร" (1 per 10 m² of hall + 1 per 20 m² of commercial area; **no per-room term**) | **differs** |
| 3(1)(ค) | อาคารชุด | 1 per family (trigger ข้อ 2(3): ≥ 60 m² per family). MR 7's own definition 1(8) is functional (several families with their own kitchen and bathroom), so it covers apartments too | same |
| 3(1)(จ) | ห้างสรรพสินค้า | 1 per 20 m² (trigger ≥ 300 m²) | same |
| 3(1)(ฉ) | office | 1 per 60 m² (trigger ≥ 300 m²) | same |
| 3(1)(ซ) | large building | max(Σ per-use, 1 per 120 m²) | same |
| ข้อ 4 (p. 3) | mixed | per-use requirements summed | same |

**Conflict for hotels only:**
- The bylaw (2544) uses a per-room formula.
- The later MR 64 (2555) replaced MR 7's hotel rule with a hall-plus-commercial-area rule.
- Building Control Act **s. 9 ¶1**: "ในกรณีที่ได้มีการออกกฎกระทรวงกำหนดเรื่องใดตามมาตรา ๘ แล้ว ให้ราชการส่วนท้องถิ่นถือปฏิบัติตามกฎกระทรวงนั้น เว้นแต่เป็นกรณีตามมาตรา ๑๐". Once an MR covers a matter, the local authority follows the MR, except under s. 10.
- **s. 10(1)** allows a bylaw that adds detail "โดยไม่ขัดหรือแย้งกับกฎกระทรวง" (without conflicting with the MR). The bylaw's preamble cites s. 9 and **s. 10(1)**.
- Whether the bylaw's per-room count "conflicts" with MR 64 or merely adds to it is **not settled by the text** (Q5).
- **Engine (A):** compute both and take the max for hotels. In practice the 1/120 rule binds either way (§1.3), so the conflict seldom changes the number.
- Whether a given ย.10 site lies inside the 1971 "เขตเทศบาลนครหลวง" is **?** (not checked).

---

## 2. Per-type tables

### 2.1 Rental apartment (อาคารอยู่อาศัยรวม)

| Rule | Value | Source (doc · clause · PDF p.) | Conf. |
|---|---|---|---|
| Building-control open space | 30% of plot. "(1) อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน" | bylaw ข้อ 52(1) · p. 15; MR 33 ข้อ 6(1) · p. 2; MR 55 ข้อ 33(1) names "อาคารอยู่อาศัยรวม" expressly · p. 6 | T |
| Parking trigger | units ≥ 60 m² | bylaw 83(3) · p. 27 (the same item as condo: "อาคารอยู่อาศัยรวมหรืออาคารชุด") | T |
| Parking ratio | 1 per unit; large building max(1/120 m², Σ) | bylaw 84(3), 84(16), 85 · pp. 27–28 | T |
| EIA | ≥ 80 "ห้องชุดหรือห้องพัก" (units **or rooms**) or ≥ 4,000 m² usable area | EIA 2566 item 31 · PDF p. 24 | T |
| ย.10 use gate | none | plan ข้อ 17 (see 04) | T |
| FAR bonus ข้อ 52 (affordable housing) | eligible: "การใช้ประโยชน์ที่ดิน เพื่อการอยู่อาศัย" (residential land use) | plan ข้อ 52 · PDF p. 77 | T |
| Everything else | identical to condo | — | T |

**Net change from condo: none in the rules engine.** Only the label and the meaning of "unit" change: a rental room counts as a "ห้องชุด/ห้องพัก" for parking and EIA (**?** for parking, because 84(3) says "ห้องชุด", a condo term).

### 2.2 Hotel (โรงแรม)

| Rule | Value | Source | Conf. |
|---|---|---|---|
| Building type class | อาคารสาธารณะ: hotel is named in 5(109) | bylaw ข้อ 5(109) · p. 6 | T |
| Open space (bylaw) | **10% of plot**: "(2) ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะและอาคารอื่น ซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ที่ดิน แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)" | bylaw 52(2) · p. 15 | T (value) / **?** (does a hotel count as "used as a residence"? see Q1) |
| Open space (HR/ELB) | 10% of plot (ข้อ 6(2)), same proviso | MR 33 ข้อ 6(2) · p. 2 | T / ? |
| Open space (MR 55) | 10% of the largest floor, same proviso | MR 55 ข้อ 33(2) · p. 6 | T |
| Parking trigger | every hotel | bylaw 83(2) · p. 27 | T |
| Parking ratio | per-room tiers (§1.2) + halls 1 per 10 m² + restaurant (4) / commercial (18) parts; large building max(1/120, Σ) | bylaw 84(2), (17), (16), 85 · pp. 27–28 | T |
| Parking ratio (MR 7 alternative) | 1 per 10 m² hall + 1 per 20 m² commercial area | MR 7 ข้อ 3(1)(ข) (MR 64) · p. 2 | T (text) / ? (applicability, Q5) |
| EIA | item 30: "โรงแรมหรือสถานที่พักตากอากาศตามกฎหมายว่าด้วยโรงแรม … ที่มีจำนวนห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป" | EIA 2566 item 30 · PDF p. 24; same on the ASA summary sheet | T |
| ย.10 use gate | > 80 rooms → road ≥ 12 m or ≤ 500 m to a station | plan ข้อ 17(8) (verified in 04) | T |
| FAR bonus | ข้อ 53 (public open space, ย.8–ย.10, "อาคารสาธารณะ"): up to +20%, extra GFA ≤ 5× the open space, and the building-control ที่ว่าง does not count. ข้อ 54 (extra public parking within 500 m of listed stations): up to +20%, ≤ 30 m² per extra space, the extra parking is excluded from FAR/OSR | plan ข้อ 53–54 · PDF pp. 77–78 | T |
| Rear walkway | "(7) อาคารพาณิชย์ โรงงานอุตสาหกรรม และอาคารสาธารณะ จะต้องมีที่ว่างโดยปราศจากสิ่งปกคลุมเป็นทางเดินหลังอาคารได้ถึงกัน กว้างไม่น้อยกว่า 2 เมตร" | bylaw 52(7) · p. 15 | T (text) / ? (scope, Q4) |
| Fire escape | a hotel of more than 1 storey needs at least one dedicated fire escape besides the normal stairs | bylaw ข้อ 39 · p. 13 | T (checklist only) |
| AED | an HR/ELB public building must provide an AED location | MR 33 ข้อ 29/2 (MR 69) | T (checklist only) |
| Below-ground rooms | MR 33 ข้อ 7: "พื้นของอาคารที่ต่ำกว่าระดับพื้นดิน … ห้ามใช้เป็นที่อยู่อาศัย" | MR 33 ข้อ 7 · p. 3 | T (text) / ? (whether hotel rooms are "ที่อยู่อาศัย") |
| Hotel Act MR 2551 (location, room standards) | not researched | — | ? |

### 2.3 Office (สำนักงาน)

| Rule | Value | Source | Conf. |
|---|---|---|---|
| Building type class | "สำนักงาน" 5(91): a building used as "ที่ทำการ". For open space it is "อาคารพาณิชย์" (5(106) includes "บริการธุรกิจ") or at least "อาคารอื่นซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย" | bylaw 5(91), 5(106) · pp. 5–6 | T (the catch-all makes the class irrelevant for open space) |
| Open space | **10% of plot** (bylaw 52(2); MR 33 ข้อ 6(2)); MR 55: 10% of the largest floor | p. 15; MR 33 p. 2; MR 55 p. 6 | T |
| Parking trigger | work-room area ≥ 300 m² | bylaw 83(6) · p. 27 | T |
| Parking ratio | **1 per 60 m²** of office-use area, excluding toilets, lifts, strongrooms and unoccupied archives (the closing paragraph of ข้อ 83); large building max(1/120, Σ) | bylaw 84(6), 83 closing ¶, 84(16) · pp. 27–28 | T (ratio) / ? (area basis, Q6) |
| Parking (MR 7) | 1 per 60 m² (identical) | MR 7 ข้อ 3(1)(ฉ) · p. 2 | T |
| EIA | item 27.3 "อาคารที่ใช้เป็นสำนักงานหรือที่ทำการของเอกชน" (a building used as a private office). Applies when the building is HR (≥ 23 m) **or** ELB (≥ 10,000 m² total or one floor), **and** the office use is "ทั้งอาคารหรือที่มีพื้นที่รวมกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป" (the whole building, or ≥ 10,000 m² combined) | EIA 2568 amendment, item 27 · PDF p. 3 (Gazette p. 7) | T |
| ย.10 use gate | office > 10,000 m² → road ≥ 12 m or station | plan ข้อ 17(10) (verified in 04) | T |
| FAR bonus 53/54 | only if an office is an "อาคารสาธารณะ". 5(109) requires use "เพื่อประโยชน์ในการชุมนุมได้โดยทั่วไป" (general assembly), and offices are not among the examples → **probably not eligible** | bylaw 5(109) · p. 6 | ? |
| Rear walkway 52(7) | applies if an office is an "อาคารพาณิชย์" (business services, 5(106)) → probably yes | bylaw 52(7) · p. 15 | ? |

**EIA consequence (T):** a stand-alone office tower ≥ 23 m is "used as an office" for the whole building, so it **needs an EIA at any floor area**. A 6-storey office of < 23 m and < 10,000 m² does not.

### 2.4 Retail / commercial (shop, department store, shopping centre)

The engine needs a sub-type, because the parking ratio triples between the two classes:
- **"shop / commercial building" (อาคารพาณิชย์, 18):** 1 per 60 m²;
- **"department store / mall" (อาคารสรรพสินค้า, 5):** 1 per 20 m². Note that 5(108) defines it as ≥ 300 m² of display/sales area divided by goods type **or by owner of the space**, so a **multi-tenant retail podium ≥ 300 m² fits the definition** (Q3).

| Rule | Value | Source | Conf. |
|---|---|---|---|
| Building type class | department store, shopping centre and market are named in 5(109) as อาคารสาธารณะ; a shop building is อาคารพาณิชย์ 5(106) | bylaw 5(106), 5(109) · p. 6 | T |
| Open space | **10% of plot** (bylaw 52(2); MR 33 ข้อ 6(2)); MR 55 10% of the largest floor | p. 15; MR 33 p. 2; MR 55 p. 6 | T |
| Parking trigger | dept store: sales-room area ≥ 300 m²; commercial building: ≥ 300 m² commercial area; market: ≥ 300 m² | bylaw 83(5), (18), (7) · p. 27 | T |
| Parking ratio | dept store **1 per 20 m²**; commercial building **1 per 60 m²**; market 1 per 120 m²; restaurant 10 for the first 150 m² of tables, then 1 per 20 m²; large building max(1/120, Σ) | bylaw 84(5), (18), (7), (4), (16) · pp. 27–28 | T |
| Parking (MR 7) | ห้างสรรพสินค้า 1 per 20 m² (identical) | MR 7 ข้อ 3(1)(จ) · p. 2 | T |
| EIA | item 27.2 (as rewritten in 2568): an HR/ELB used, **as the whole building or ≥ 10,000 m² combined**, for (1) retail/wholesale of daily consumer goods or clothing (markets under the public-health law excluded), (2) construction materials, electrical appliances or furniture, (3) "ห้างสรรพสินค้า หรือศูนย์การค้า". 27.4: a building used for several businesses that fall under 27.2 **and** 27.3 (retail + office) | EIA 2568 item 27 · PDF p. 3 | T |
| ย.10 use gate | commerce > 5,000 m² → road ≥ 12 m; > 10,000 m² → road ≥ 16 m; either may be replaced by ≤ 500 m to a station | plan ข้อ 17(9) (verified in 04) | T |
| FAR bonus 53/54 | eligible (public building) | plan ข้อ 53–54 · pp. 77–78 | T |
| Rear walkway 52(7) | yes | bylaw 52(7) · p. 15 | T (text) / ? (scope) |
| Fire escape | dept store or market > 1 storey: dedicated fire escape | bylaw ข้อ 39 · p. 13 | T (checklist) |

### 2.5 Mixed: condo tower over a retail podium

| Rule | Value | Source | Conf. |
|---|---|---|---|
| Open space | **30% of plot**: the proviso "แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)" sends any building that is also residential back to 30%. MR 33: "แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยรวมอยู่ด้วยต้องมีที่ว่างตาม (1)". MR 55 ข้อ 33(2) has the same proviso | bylaw 52(2) · p. 15; MR 33 ข้อ 6(2) · p. 2; MR 55 ข้อ 33(2) · p. 6 | T |
| Parking | `max(ceil(A/120), N_condo + N_retail)`. N_retail = ⌈A_retail/60⌉ (commercial building) or ⌈A_retail/20⌉ (dept store / multi-tenant), only if A_retail ≥ 300 m². Each use is rounded up | bylaw 84 head ("ส่วนหนึ่งส่วนใดของอาคาร"), 84(3), (5)/(18), (16), 85 | T (formula) / ? (retail class, Q3) |
| EIA | item 31 (≥ 80 units or ≥ 4,000 m²) almost always applies. Item 27.2 applies only if the retail is "the whole building" (no) or **≥ 10,000 m²**. 27.4 applies only to retail + office. The 2566 body text (ข้อ 2–5, PDF pp. 2–4) has **no general rule for adding up different items** (e.g. hotel rooms + condo units) | EIA 2566 pp. 2–4, 24; EIA 2568 p. 3 | T (text) / ? (ONEP practice on summing) |
| ย.10 gates | the retail part is gated by its own area (> 5,000 m² → 12 m road) | plan ข้อ 17(9) | T |
| FAR bonus | ข้อ 52 (residential use) is available for the condo part. Whether a podium mall makes the building an "อาคารสาธารณะ" for 53/54 is unclear | plan ข้อ 52–54 | ? |
| H7 (no dwelling below ground) | applies to the residential part; basement retail is not barred by ข้อ 7 | MR 33 ข้อ 7 · p. 3 | T |

---

## 3. EIA thresholds (Q2 consolidated)

Instrument: MNRE announcement "กำหนดโครงการ กิจการ หรือการดำเนินการ ซึ่งต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม และหลักเกณฑ์ วิธีการ และเงื่อนไขในการจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม" dated **20 Dec 2566**, Gazette เล่ม 141 ตอนพิเศษ 4 ง, 5 Jan 2567 (PDF pp. 1–2, T). Amended by **(ฉบับที่ 2) 2568**, Gazette เล่ม 142 ตอนพิเศษ 260 ง, 31 Jul 2568. The amendment:
- deletes the definitions "อาคารประกอบธุรกิจค้าปลีกหรือค้าส่ง" and "ธุรกิจค้าปลีกหรือค้าส่ง" (ข้อ 1);
- replaces items 20 and 27 (ข้อ 2).

Both points T, PDF p. 1. This settles open question S5 from research 02 §11.

| Item | Type | Threshold (verbatim size column) | Conf. |
|---|---|---|---|
| 30 | hotel or resort under the Hotel Act | "ที่มีจำนวนห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป" | T (2566, p. 24) |
| 31 | อาคารอยู่อาศัยรวม (condo, apartment, dormitory) | "ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป" | T (2566, p. 24) |
| 27 (2568 text) | HR or ELB "ซึ่งมีลักษณะที่ตั้งหรือการใช้ประโยชน์ในอาคารอย่างหนึ่งอย่างใดทั้งอาคารหรือที่มีพื้นที่รวมกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป ดังนี้". Size column: "ที่มีความสูงตั้งแต่ 23 เมตรขึ้นไป หรือมีพื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกัน ตั้งแต่ 10,000 ตารางเมตรขึ้นไป" | T (2568, p. 3) |
| 27.1 | beside a river listed in Annex 2, the sea, Songkhla Lake or a beach; in or next to a national or historical park | | T |
| 27.2 | "อาคารพาณิชย์ ที่ใช้ประโยชน์ในการประกอบธุรกิจอย่างหนึ่งอย่างใดเพื่อ (1) ค้าปลีกหรือค้าส่งซึ่งสินค้าอุปโภคบริโภคที่ใช้ในชีวิตประจำวัน หรือเสื้อผ้าเครื่องนุ่งห่ม แต่ไม่หมายความรวมถึงตลาดตามกฎหมายว่าด้วยการสาธารณสุข (2) ค้าวัสดุหรืออุปกรณ์ที่ใช้ในการก่อสร้าง เครื่องใช้ไฟฟ้า หรือเครื่องเรือน (3) ห้างสรรพสินค้า หรือศูนย์การค้า" | | T |
| 27.3 | "อาคารที่ใช้เป็นสำนักงานหรือที่ทำการของเอกชน" | | T |
| 27.4 | "อาคารที่ใช้เพื่อประโยชน์ในกิจการหลายประเภทในอาคารหลังเดียวกัน โดยมีลักษณะการใช้ประโยชน์ในอาคารตามที่กำหนดไว้ในลำดับที่ 27.2 และ 27.3" | | T |

How each item applies:
- **Item 27 has two tests that must both hold** (my reading of the table, T for the text):
  - **building test:** HR (≥ 23 m) or ELB (≥ 10,000 m² total, or any one floor ≥ 10,000 m²);
  - **use test:** the use occupies the whole building, or its combined area is ≥ 10,000 m².
- **Items 30 and 31 have no height or HR condition.**
- **"พื้นที่ใช้สอย" is not defined** in the 2566 definitions (ข้อ 2, PDF pp. 2–3, which I read). Q7.
- **Summing across uses:** the 2566 body (ข้อ 2–5) contains no clause that adds hotel rooms to condo units, or hotel area to residential area. The only cross-use provision is 27.4 (retail + office). ข้อ 4 deals only with **expansions** of one project that later cross a threshold. **Practice (whether ONEP reviewers add up a hotel-plus-condo building) is ?**.

---

## 4. Other building-control differences checked (Q3)

| Topic | Use-dependent? | Evidence | Conf. |
|---|---|---|---|
| **Open-space %** (B3/H6) | **Yes.** Residential (incl. any building also used as residence) 30%; commercial, public and other non-residential buildings 10% | bylaw 52(1)/(2) p. 15; MR 33 6(1)/(2) p. 2; MR 55 33(1)/(2) p. 6 (base: largest floor, not plot) | T |
| Road setback (B1) | **No** for our sizes. Commercial and public buildings are in the list of bylaw 50 ¶2 / MR 55 ข้อ 41 regardless of height, but every building > 2 storeys is in it anyway | bylaw 50 p. 15 | T |
| Sky plane (B2) | No | bylaw 49 p. 14 | T |
| Front open space (B8) | No in practice. Commercial buildings, public buildings and buildings > 2 storeys are all listed in 52(6) | bylaw 52(6) p. 15 | T |
| **Rear walkway 2 m, uncovered** | **Yes:** commercial buildings, factories, public buildings. Nothing may obstruct it (buildings, fences, pools, refuse points) | bylaw 52(7) p. 15 | T (text) / ? (scope, Q4) |
| Openings near private land (L1, ข้อ 54); all-round open space (L2, ข้อ 55) | No: they apply to "อาคาร" generally | bylaw 54–55 p. 16 | T |
| Warehouse / factory distances (ข้อ 58–59) | applies to warehouses and factories only, not our types | bylaw 58–59 pp. 16–17 | T |
| HR/ELB gate, fire road, 6 m, FAR 10 (H1–H5) | No. MR 33 ข้อ 2–5 are use-neutral; only ข้อ 6 (open space) and ข้อ 7 (no dwelling below ground) mention use | MR 33 pp. 2–3 | T |
| Classification C1–C3 | No. The ELB definition covers "ที่อยู่อาศัยหรือประกอบกิจการประเภทเดียวหรือหลายประเภท" (residence, or one or several businesses) | MR 33 ข้อ 1; MR 7 1(12) | T |
| Public buildings and road width | **I found no clause** in bylaw 2544, MR 33 or MR 55 (chapters read) that requires a public building, hotel or market to front a road of a given width, beyond the use-neutral MR 33 ข้อ 2 and bylaw ข้อ 90 (≥ 15 parking spaces → access road ≥ 6 m). The road-width gates for hotels, commerce and offices come from the **plan** (Z6) | bylaw (full grep for อาคารสาธารณะ, โรงแรม, ตลาด, พาณิชย์); MR 55 pp. 6–7 | T (absence in the texts read) |
| Fire escape for hotels, dept stores, markets (> 1 storey) | Yes, checklist only | bylaw ข้อ 39 p. 13 | T |
| AED for HR/ELB public buildings | Yes, checklist only | MR 33 ข้อ 29/2 | T |

### 4.1 When does 30% vs 10% actually change the massing? (my arithmetic)

The plan OSR (Z3) is 4% of GFA. At FAR F that is `0.04·F` of the plot:
- At F = 8: 32% of the plot. **The plan already demands more than 30%.**
- With the full bonus (F = 9.6): 38.4%.

So:

| Case | Required open space | Binding term |
|---|---|---|
| Residential, F ≥ 7.5 | 0.04·F·A ≥ 0.30·A | **plan OSR binds**: no difference between types |
| Non-residential, F ≥ 2.5 | 0.04·F·A ≥ 0.10·A | plan OSR binds |
| Residential, F < 7.5 | 0.30·A | 30% binds |
| Non-residential, 2.5 ≤ F < 7.5 | 0.04·F·A | coverage can rise from 70% up to 1 − 0.04F (e.g. 80% at F = 5) |

**The 30% → 10% change matters mainly for the LOW design** (GFA < 10,000 m², so usually F < 7.5 except on small plots) and for HIGH designs that don't use the full FAR. Coverage is then capped by the setbacks (B1, L1, L2) rather than open space. Example: on a 2,000 m² plot, a 9,000 m² office (F = 4.5) needs max(200, 360) = 360 m² of open space, against 600 m² for a condo.

---

## 5. Ground-floor retail inside a condo (Q4)

| Question | Answer | Source | Conf. |
|---|---|---|---|
| Does it lower the open space from 30%? | **No.** The building is "also used as a residence", so the 30% rule applies: "แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)" | bylaw 52(2) p. 15; MR 33 6(2) p. 2; MR 55 33(2) p. 6 | T |
| Does it change parking? | **Yes, if the retail is ≥ 300 m²:**<br>• add N_retail at 1/60 m² (commercial building, 84(18)) or 1/20 m² (dept store, 84(5)), rounded up separately (ข้อ 85);<br>• compare the sum with 1/120 of the whole building (84(16)).<br>Below 300 m² there is no per-use term, but the retail floor area still counts in the 1/120 basis. | bylaw 83(5)/(18), 84 head, 84(16), 85 pp. 27–28 | T (rule) / ? (which retail class, Q3) |
| A restaurant in the podium? | own item (4): table area ≥ 150 m² → 10 + 1 per 20 m² beyond 150 | bylaw 83(4), 84(4) | T |
| Does it change the plan OSR or FAR? | No. Z1/Z3 apply to total floor area whatever the use | plan ข้อ 17 | T |
| Does it trigger an EIA beyond item 31? | Only if the retail is ≥ 10,000 m² (and the building is HR/ELB) | EIA 2568 item 27 | T |
| ย.10 gate? | only if commercial area > 5,000 m² | plan ข้อ 17(9) | T |
| Rear walkway 52(7)? | unclear whether a residential building with a shop floor is an "อาคารพาณิชย์" | bylaw 52(7) | ? |

Example (my arithmetic): a 300-unit condo of 24,000 m² (units ≥ 60 m²) with a 1,500 m² shop podium.
- Commercial-building reading: Σ = 300 + ⌈1,500/60⌉ = 325, against ⌈24,000/120⌉ = 200 → **325**.
- Dept-store reading: 300 + 75 = **375**.

---

## 6. What the engine must change per type (by rule ID)

**Inputs (§1 of spec):**
- `buildingType ∈ {condo, apartment, hotel, office, retail, mixed}`.
- Per-type program inputs:
  - hotel: `rooms`, `hallArea`, `restaurantTableArea`, `commercialArea`;
  - office: `officeNetRatio` (net office area / GFA, A, default about 0.75);
  - retail: `retailClass ∈ {commercialBuilding, departmentStore, market}`;
  - mixed: `podiumRetailArea` + `retailClass`, and the condo's unit mix as now.

| Rule | condo | apartment | hotel | office | retail | mixed |
|---|---|---|---|---|---|---|
| **C1–C3** | — | no change | no change | no change | no change | no change |
| **Z1, Z3, Z4** | — | no change | no change | no change | no change | no change |
| **Z2** bonuses | ข้อ 52, 55, 56 | same | drop 52; **add 53, 54** (53: public open space ≤ ×5; 54: extra public parking near the listed stations, excluded from FAR/OSR) | 55, 56 only (53/54 flagged ?) | add 53, 54; drop 52 | 52, 55, 56; 53/54 flagged ? |
| **Z6** gates | off | off | **on**: rooms > 80 → road ≥ 12 m or ≤ 500 m to a station | **on**: office > 10,000 m² → 12 m or station | **on**: > 5,000 m² → 12 m; > 10,000 m² → 16 m; or station | **on** for the podium retail area |
| **B3 / H6** open space | 0.30·A | 0.30·A | **0.10·A** default, toggle "hotel counts as residential" → 0.30·A (Q1) | **0.10·A** | **0.10·A** | 0.30·A |
| **B6** parking | max(⌈A/120⌉, N_units≥60) | same | max(⌈A/120⌉, N_rooms(§1.2) + ⌈hall/10⌉ + restaurant + commercial); also compute MR 7/64 (⌈hall/10⌉ + ⌈commercial/20⌉) and take the max (A, Q5) | max(⌈A/120⌉, ⌈A_office_net/60⌉) | max(⌈A/120⌉, ⌈A_retail/20⌉ or ⌈A_retail/60⌉ or ⌈A/120⌉ by class) | max(⌈A/120⌉, N_condo + ⌈A_retail/k⌉), k = 60 or 20 |
| **B7** EIA | item 31 | item 31 (rooms count) | **item 30**: rooms ≥ 80 or usable ≥ 4,000 m² | **item 27.3**: (H ≥ 23 m or ELB) and (whole building office or office ≥ 10,000 m²) | **item 27.2**: same test with retail | item 31 + item 27.2 if retail ≥ 10,000 m² |
| **B8** front open space | — | same | same | same | same | same |
| **new B10** rear walkway | n/a | n/a | flag: 2 m uncovered rear strip (bylaw 52(7)); in HIGH it sits inside the 6 m ring anyway | flag (?) | flag | flag (?) |
| **H7** | residential not below grade | same | flag (?): hotel rooms below grade | off | off | residential part only |
| **Checklist only** | — | — | bylaw ข้อ 39 dedicated fire escape; MR 33 ข้อ 29/2 AED (if HR/ELB) | AED (HR/ELB public building?: no) | ข้อ 39 + AED | ข้อ 39 if the podium is a dept store |
| B1, B2, B4, B5, B9, L1–L3, H1–H5 | — | no change | no change | no change | no change | no change |

**UI note:** for retail and mixed, parking is the binding constraint. At 1 per 20 m² and about 30 m² per car, a department store needs about 1.5 m² of parking per m² of sales floor. Under the "parking counts toward FAR" default (R2), that consumes most of the FAR. Show the parking area beside the retail area.

---

## 7. Open questions and ambiguities

**Q1. Is a hotel "used as a residence" for open space (30% vs 10%)?**
- bylaw 5(112): "“อาคารอยู่อาศัย” หมายความว่า อาคารซึ่งโดยปกติบุคคลใช้อยู่อาศัยได้ทั้งกลางวันและกลางคืน **ไม่ว่าจะเป็นการอยู่อาศัยอย่างถาวรหรือชั่วคราว**" (p. 7). Temporary day-and-night occupation fits a hotel.
- bylaw 5(109) names "โรงแรม" as an **อาคารสาธารณะ** (p. 6), and 52(2) gives public buildings 10%, "แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)".
- Reading (a): a hotel is a public building → 10%. Its own rooms are not "also residence"; the proviso targets e.g. staff flats or condo floors.
- Reading (b): guest rooms are temporary residence → 30%.
- MR 55 ข้อ 33(1) lists "อาคารอยู่อาศัย และอาคารอยู่อาศัยรวม" and does not mention hotels.
- I found no BMA ruling either way (one web search, nothing).
- **Default 10% with a "conservative 30%" toggle.** Because of §4.1 this only matters below FAR 7.5.

**Q2. EIA "พื้นที่ใช้สอย" (usable area) for items 30 and 31** is undefined in the 2566 announcement (ข้อ 2 read, pp. 2–3). Is it gross floor area including parking, excluding parking, or the units' net area? This carries over from EIA.md. For a mixed building, it is also unclear whether item 31's 4,000 m² counts only the residential part.

**Q3. Is a multi-tenant retail podium a "department store" (1/20 m²) or a "commercial building" (1/60 m²)?**
- 5(108): "อาคารหรือส่วนหนึ่งส่วนใดของอาคารที่มีพื้นที่สำหรับแสดงหรือขายสินค้าต่างๆ และมีพื้นที่ตั้งแต่ 300 ตารางเมตรขึ้นไป โดยมีการแบ่งส่วนของอาคารตามประเภทของสินค้าหรือ**ตามเจ้าของพื้นที่** ไม่ว่าการแบ่งส่วนนั้นจะทำในลักษณะของการกันเป็นห้องหรือไม่ก็ตาม".
- A podium divided into shop units owned or leased by different parties, totalling ≥ 300 m², reads literally as an อาคารสรรพสินค้า.
- 84(18) applies only "เว้นแต่ที่ได้กำหนดไว้แล้วในข้อนี้" (unless already covered), which also pushes such space to (5).
- **Literal reading: 1/20 m².** Practice is unverified. Expose it as `retailClass`, default `departmentStore` for multi-tenant podiums ≥ 300 m² (conservative).

**Q4. Scope of bylaw 52(7)'s rear walkway:** "ที่ว่างโดยปราศจากสิ่งปกคลุมเป็นทางเดินหลังอาคาร**ได้ถึงกัน**". "Connecting through" suggests it targets rows of commercial buildings (shophouse blocks), like 52(4) for row houses. Two readings: (a) every commercial or public building needs a 2 m uncovered rear strip; (b) it only matters where buildings adjoin. "Rear" (หลังอาคาร) is not defined for a free-standing tower. Flag only; in HIGH the 6 m ring (H4) already contains it.

**Q5. Hotel parking: bylaw 84(2) (per room, 2544) vs MR 7 ข้อ 3(1)(ข) as amended by MR 64 (hall + commercial, 2555).**
- BCA s. 9 ¶1 says local authorities follow an MR once issued, "เว้นแต่เป็นกรณีตามมาตรา ๑๐".
- The bylaw was made under s. 10(1), which allows only additions "โดยไม่ขัดหรือแย้งกับกฎกระทรวง".
- Is a per-room count a conflict, or an addition? Unresolved.
- MR 7 ข้อ 3(1) also covers only the 1971 "เขตเทศบาลนครหลวง", which may not include every ย.10 site.
- Engine: max of both (A). Usually moot, because 1/120 binds.

**Q6. Area basis for per-use ratios.**
- 84(5), (6), (18) say "พื้นที่อาคาร" (building floor area).
- The paragraph closing ข้อ 83 says area for those items is the total of all rooms of the same use, excluding toilets, lifts, strongrooms and unoccupied archives.
- Reading (a): the ข้อ 83 rule (net of those rooms) applies to ข้อ 84 too, since ข้อ 84 refers back to "ประเภทที่ต้องมีที่จอดรถ … ตามข้อ 83".
- Reading (b): it governs only the ข้อ 83 trigger.
- Do corridors and back-of-house count? Not stated.
- Hotel per-tier rounding: "1 คันต่อจำนวนห้องพัก 5 ห้อง" doesn't say whether a part-tier rounds up (ข้อ 85 rounds per **use**).

**Q7. EIA item 27 for a mixed building.**
- The 2568 head reads "…การใช้ประโยชน์ในอาคารอย่างหนึ่งอย่างใด**ทั้งอาคารหรือที่มีพื้นที่รวมกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป**". I read "whole building" as applying to the use (a building used entirely for that use). An alternative reading attaches "ทั้งอาคาร" to the HR/ELB itself, which would make any retail use in an HR trigger 27.2.
- 27.4 "ตามที่กำหนดไว้ในลำดับที่ 27.2 **และ** 27.3": does it need both retail and office, and is the 10,000 m² summed across them? The text suggests yes (a sum), but doesn't say.

**Q8. Office as "อาคารสาธารณะ"** (relevant for plan bonuses 53/54 and the AED clause). 5(109) requires "ใช้เพื่อประโยชน์ในการชุมนุมได้โดยทั่วไป … หรือการพาณิชยกรรม". A private office isn't a place of general assembly, and offices are not in the examples. Default: not public.

**Q9. Not researched:**
- the Hotel Act MRs (2551 and amendments) on location and room standards: no known massing effect;
- whether BMA has amended bylaw 2544 ข้อ 83–85 since 2544. The ASA copy shows no amendment footnotes, and a web search found none, but absence is not verified against the Gazette;
- ONEP practice on adding up mixed hotel + residential buildings.

---

## 8. Sources

- Bylaw 2544 (ASA copy): `docs/02-building-control/bangkok-bylaw-2544-ASA.pdf` — ข้อ 5(91), (106)–(113) pp. 5–7; ข้อ 39 p. 13; ข้อ 49–55 pp. 14–16; ข้อ 83–85 pp. 27–28; ข้อ 89–90 p. 29. Gazette เล่ม 118 ตอนพิเศษ 75 ง, 3 Aug 2544.
- MR 7 (2517), consolidated through MR 41 (2537) and MR 64 (2555, Gazette เล่ม 129 ตอนที่ 112 ก, 30 Nov 2555): `docs/02-building-control/MR07-parking-consolidated-upd64.pdf` pp. 1–3.
- MR 33, consolidated through MR 69: `docs/02-building-control/MR33-highrise-consolidated-upd69.pdf` — ข้อ 6 p. 2, ข้อ 7 p. 3, ข้อ 29/2.
- MR 55: `docs/02-building-control/MR55-consolidated.pdf` pp. 6–7 (ข้อ 33–39).
- Plan 2556: `docs/01-plan-2013/plan-2556-ministerial-regulation-gazette.pdf` — ข้อ 52–53 PDF p. 77, ข้อ 54–56 PDF p. 78 (Gazette เล่ม 130 ตอนที่ 41 ก, pp. 77–78).
- EIA 2566: `docs/04-other/EIA-announcement-2566-gazette-ASA.pdf` (source https://download.asa.or.th/03media/04law/eqa/ma66-06.pdf); ASA news https://asa.or.th/laws/news20240109/.
- EIA 2568 (No. 2): `docs/04-other/EIA-amendment-2-2568-gazette-ASA.pdf` (source https://download.asa.or.th/03media/04law/eqa/ma68(02)-10.pdf); ASA news https://asa.or.th/laws/news20250801/.
- EIA ASA summary sheet: `docs/04-other/EIA-thresholds-summary-ASA.pdf` (item 30 matches the Gazette).
- Building Control Act 2522, ss. 9, 10, 10 ทวิ (Krisdika consolidated text): https://www.si.mahidol.ac.th/Th/research-academics/research/division_3/biosafety/doc/law/63%20พระราชบัญญัติควบคุมอาคาร%20พ.ศ.2522.pdf
- Cross-references: [02-building-control-rules.md](02-building-control-rules.md) §8, §11; [04-y10-deep-dive.md](04-y10-deep-dive.md); [01-bangkok-comprehensive-plan.md](01-bangkok-comprehensive-plan.md) §2.1 (bonus table); `docs/translations/bylaw-2544.md`, `MR33.md`, `MR55.md`, `EIA.md`.
