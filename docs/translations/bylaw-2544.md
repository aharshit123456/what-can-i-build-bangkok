# Bangkok Building Control Bylaw B.E. 2544 (ข้อบัญญัติกรุงเทพมหานคร เรื่อง ควบคุมอาคาร พ.ศ. 2544): Thai → English

- **Source:** `docs/02-building-control/bangkok-bylaw-2544-ASA.pdf` (ASA re-typeset copy, 34 pp.). PDF p. 1–7 (ข้อ 5), 14–16 (ข้อ 49–55), 27–28 (ข้อ 83–88).
- **Extraction:** PyMuPDF text layer. This font drops or garbles tone marks: `>` and `\x12` stand for ้, and `\x07` and `\x17` stand for ่. Some ่ marks over upper vowels are missing entirely (e.g. "ที" for ที่, "ซึง" for ซึ่ง).
  - I mapped the substitute characters back mechanically and restored the missing marks from context (ที่, ซึ่ง, เพื่อ, อื่น, ดิ่ง, กึ่ง, หนึ่ง, เชื่อม, เนื่อง, ต่ำ, ล้ำ, น้ำ …). These are spelling restorations only: no word or number was changed.
  - I checked **p. 15 (ข้อ 50–52) against a 110 dpi page render line by line**, and it matched.
  - p. 14 and p. 16 (ข้อ 49, 53–55) and p. 27–28 (parking) were checked against the extracted text only. Every numeral there survived extraction intact.
  - No line was unreadable.
- **Convention:** literal translation. Square brackets mark words I added for English grammar.

## Contradictions with our research (summary)

1. **Spec H8 (front open space) is filed under "HIGH regime only", but ข้อ 52(6) also applies to the LOW design.** Its scope is "buildings higher than 2 storeys or higher than 8 m" (except residential buildings ≤ 3 storeys). So the 8-storey Design A is also caught, and as it is > 3 storeys it needs the **12 m** front open space unless it qualifies as "on a public way" under ข้อ 53. `research/02-building-control-rules.md` §3 states the scope correctly. `research/00-rules-spec.md` §3.4 (H8) and §4 step 1 (LOW branch) do not apply it to LOW.
2. **Spec B6 / research 02 §8.2: "1 space per 120 m² of GFA *excluding parking*".** The text says "1 car per 120 m² of **floor area (พื้นที่อาคาร)**". พื้นที่อาคาร (ข้อ 5(62)) is every floor people enter or use, with no parking exclusion. The exclusion list at the end of ข้อ 83 (toilets, lifts, strongrooms …) is expressly limited to items (4)–(18) *other than (16)*, i.e. it doesn't apply to large buildings. The spec's "excluding parking" is therefore **not supported by the text**. It is the less conservative of two readings (R8). The worked example in spec §6 (`N = ceil((10,000 − 30N)/120)`) uses it.
3. **Spec L1 cites "bylaw ข้อ 54; MR 55 ข้อ 50" for a stepped 2 m / 3 m offset.** Only ข้อ 54 can support stepping, and even ข้อ 54 is ambiguous (see below). MR 55 ข้อ 50 is keyed to whole-building height (see `MR55.md`).
4. **Minor, research 02 §1.2 / spec C2:** the bylaw's extra-large-building definition (ข้อ 5(102)) has **no "or any one storey ≥ 10,000 m²" limb**. That limb is MR 33 only. Spec C2 uses the broader MR 33 test, which is the safe choice, but it should cite MR 33 alone for that limb.
5. **Minor, research 02 §4:** research describes ข้อ 50 ¶2 as applying "to buildings above 2 storeys or above 8 m; large buildings; shophouses, commercial and public buildings, warehouses and signs". The text also lists **row houses (ห้องแถว), factories (โรงงาน) and structures for signs**. The condo result is unchanged.

---

### ข้อ 5: Definitions that matter   (PDF p. 1–7 · spec IDs: C1, C2, C3, B1, B2, B3, B4, B6, H7 · OQ: R2, R4, R5)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 5 ในข้อบัญญัตินี้ | Clause 5. In this bylaw: |
| (4) “เขตทาง” หมายความว่า ความกว้างรวมของทางระหว่างแนวที่ดินทั้งสองด้าน ซึ่งรวมความกว้างของผิวจราจร ทางเท้า ที่ว่างสำหรับปลูกต้นไม้ คูน้ำ และอื่นๆ เข้าด้วย *(p. 1)* | (4) “Right-of-way (เขตทาง)” means the total width of a way between the land lines on both sides, which includes the width of the carriageway, footpath, space for planting trees, ditch and others. |
| (7) “ความสูงของอาคาร” หมายความว่า ส่วนสูงของอาคารวัดตามแนวดิ่งจากระดับถนนขึ้นไปถึงส่วนของอาคารที่สูงที่สุด *(p. 1)* | (7) “Height of building (ความสูงของอาคาร)” means the height of a building measured vertically from **road level** up to the **highest part of the building**. |
| (14) “ชั้นใต้ดิน” หมายความว่า พื้นของอาคารชั้นที่อยู่ต่ำกว่าระดับดินมากกว่า 1.20 เมตร *(p. 2)* | (14) “Basement storey (ชั้นใต้ดิน)” means a building floor of a storey that is more than 1.20 metres below ground level. |
| (19) “ดาดฟ้า” หมายความว่า พื้นที่ส่วนบนสุดของอาคารที่ไม่มีหลังคาปกคลุม และบุคคลขึ้นไปใช้สอย… *(p. 2)* | (19) “Roof deck (ดาดฟ้า)” means the topmost area of a building that has no roof covering, and that persons go up to use … |
| (23) “ถนนสาธารณะ” หมายความว่า ทางสาธารณะที่ยวดยานผ่านได้ *(p. 2)* | (23) “Public road (ถนนสาธารณะ)” means a public way (ทางสาธารณะ) that vehicles can pass along. |
| (31) “ทางสาธารณะ” หมายความว่า ที่ดินที่ประชาชนมีสิทธิใช้เป็นทางคมนาคมได้ที่ไม่ใช่ทางส่วนบุคคล *(p. 3)* | (31) “Public way (ทางสาธารณะ)” means land that the public has the right to use as a means of communication, that is not a private way (ทางส่วนบุคคล). |
| (36) “ที่ว่าง” หมายความว่า พื้นที่อันปราศจากหลังคาหรือสิ่งก่อสร้างปกคลุม ซึ่งพื้นที่ดังกล่าวอาจจะจัดให้เป็นบ่อน้ำ สระว่ายน้ำ บ่อพักน้ำเสีย ที่พักรวมมูลฝอยหรือที่จอดรถ ที่อยู่ภายนอกอาคารก็ได้ *(p. 3)* | (36) “Open space (ที่ว่าง)” means area free of roofs or structures covering [it], which area may be arranged as a pond, swimming pool, wastewater sump, central refuse point or car park, that is outside the building, |
| และให้ความหมายรวมถึงพื้นที่ของสิ่งก่อสร้างหรืออาคารที่สูงจากระดับพื้นดินไม่เกิน 1.20 เมตร และไม่มีหลังคาหรือสิ่งก่อสร้างปกคลุมเหนือระดับนั้น | and includes the area of a structure or building not more than 1.20 metres above ground level that has no roof or structure covering [it] above that level. |
| (44) “แนวถนน” หมายความว่า เขตถนนและทางเดินที่กำหนดไว้ให้เป็นทางสาธารณะ *(p. 3)* | (44) “Road line (แนวถนน)” means the road boundary and walkway designated as a public way. |
| (62) “พื้นที่อาคาร” หมายความว่า พื้นที่ของพื้นของอาคารทุกชั้นที่บุคคลเข้าอยู่หรือเข้าใช้สอยได้ภายในขอบเขตด้านนอกของคาน หรือภายในพื้นนั้น หรือภายในขอบเขตด้านนอกของผนังของอาคาร และหมายความรวมถึงเฉลียงหรือระเบียงด้วย *(p. 4)* | (62) “Floor area (พื้นที่อาคาร)” means the area of the floors of the building, every storey, that persons enter to occupy or use, within the outer edge of the beams, or within that floor, or within the outer edge of the walls of the building, and includes verandas or balconies. *(No roof-deck or stair exclusion, unlike MR 33.)* |
| (101) “อาคารขนาดใหญ่” หมายความว่า อาคารที่ก่อสร้างขึ้นเพื่อใช้พื้นที่อาคารหรือส่วนใดของอาคารเป็นที่อยู่อาศัยหรือประกอบกิจการประเภทเดียวหรือหลายประเภท โดยมีพื้นที่อาคารรวมกันทุกชั้นในหลังเดียวกันเกิน 2,000 ตารางเมตร *(p. 6)* | (101) “Large building (อาคารขนาดใหญ่)” means a building constructed to use the floor area or any part of the building as a residence or to carry on one or several kinds of business, having floor area of all storeys combined in the same building of more than 2,000 square metres, |
| หรืออาคารที่มีความสูงตั้งแต่ 15 เมตรขึ้นไป และมีพื้นที่อาคารรวมกันทุกชั้นในหลังเดียวกันเกิน 1,000 ตารางเมตร | or a building having a height from 15 metres upward and having floor area of all storeys combined in the same building of more than 1,000 square metres. |
| การวัดความสูงของอาคารให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า สำหรับอาคารทรงจั่วหรือปั้นหยาให้วัดจากระดับพื้นดินที่ก่อสร้างถึงยอดผนังของชั้นสูงสุด | The height of the building shall be measured from the ground level where constructed to the roof-deck floor; for a gable or hip-roofed building, measure from the ground level where constructed to the top of the wall of the highest storey. |
| (102) “อาคารขนาดใหญ่พิเศษ” หมายความว่า อาคารที่ก่อสร้างขึ้นเพื่อใช้พื้นที่อาคารหรือส่วนใดของอาคารเป็นที่อยู่อาศัย หรือประกอบกิจการประเภทเดียวหรือหลายประเภทโดยมีพื้นที่อาคารรวมกันทุกชั้นในหลังเดียวกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป *(p. 6)* | (102) “Extra-large building (อาคารขนาดใหญ่พิเศษ)” means a building constructed to use the floor area or any part of the building as a residence or to carry on one or several kinds of business, having floor area of all storeys combined in the same building from 10,000 square metres upward. *(No "any one storey" limb.)* |
| (109) “อาคารสาธารณะ” หมายความว่า อาคารที่ใช้เพื่อประโยชน์ในการชุมนุมได้โดยทั่วไปเพื่อกิจกรรมทางราชการ การเมือง การศึกษา การสังคม การศาสนา การนันทนาการ หรือการพาณิชยกรรม เช่น โรงมหรสพ หอประชุม โรงแรม โรงพยาบาล สถานศึกษา หอสมุด … ตลาด ห้างสรรพสินค้า ศูนย์การค้า สถานบริการ ท่าอากาศยาน อุโมงค์ สะพาน อาคารจอดรถ สถานีรถ … เป็นต้น *(p. 6; list abridged)* | (109) “Public building (อาคารสาธารณะ)” means a building used for general assembly for governmental, political, educational, social, religious, recreational or commercial activities, such as a theatre, hall, hotel, hospital, school, library … market, department store, shopping centre, service establishment, airport, tunnel, bridge, **car-park building**, bus station … etc. *(Condominiums / อาคารอยู่อาศัยรวม are not in the examples.)* |
| (110) “อาคารสูง” หมายความว่า อาคารที่บุคคลอาจเข้าอยู่หรือเข้าใช้สอยได้ที่มีความสูงตั้งแต่ 23 เมตรขึ้นไป การวัดความสูงของอาคารให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า สำหรับอาคารทรงจั่วหรือปั้นหยา ให้วัดจากระดับพื้นดินที่ก่อสร้างถึงยอดผนังของชั้นสูงสุด *(p. 7)* | (110) “High-rise building (อาคารสูง)” means a building that persons may enter to occupy or use, having a height from 23 metres upward. The height shall be measured from the ground level where constructed to the roof-deck floor; for a gable or hip-roofed building, from the ground level where constructed to the top of the wall of the highest storey. |
| (112) “อาคารอยู่อาศัย” หมายความว่า อาคารซึ่งโดยปกติบุคคลใช้อยู่อาศัยได้ทั้งกลางวันและกลางคืน ไม่ว่าจะเป็นการอยู่อาศัยอย่างถาวรหรือชั่วคราว *(p. 7)* | (112) “Residential building (อาคารอยู่อาศัย)” means a building that persons normally use to live in both day and night, whether permanently or temporarily. |
| (113) “อาคารอยู่อาศัยรวม” หมายความว่า อาคารหรือส่วนใดส่วนหนึ่งของอาคารที่ใช้เป็นที่อยู่อาศัยสำหรับหลายครอบครัว โดยแบ่งออกเป็นหน่วยแยกจากกันสำหรับแต่ละครอบครัว มีห้องน้ำ ห้องส้วม ทางเดิน ทางเข้าออก และทางขึ้นลงหรือลิฟต์แยกจากกันหรือร่วมกัน ทั้งนี้ให้หมายความรวมถึงหอพักด้วย *(p. 7)* | (113) “Multi-family residential building (อาคารอยู่อาศัยรวม)” means a building or any part of a building used as a residence for several families, divided into separate units for each family, with bathrooms, toilets, corridors, entrances and stairs or lifts, separate or shared; this includes dormitories. |

The bylaw defines “อาคารชุด” (condominium, (105)) only by reference to the Condominium Act. There is **no bylaw definition of "floor area ratio"**, and no separate definition of "road width (ความกว้างของถนน)".

**Ambiguities:**
1. **Three different height definitions inside one bylaw.**
   - (7) generic "height of building": **road level → highest part**.
   - (101) large building and (110) high-rise: **ground level where constructed → roof-deck floor**.
   - Clauses that just say "ความสูง" (ข้อ 49, 54, 55) take definition (7) by default.
   - So the 15 m in ข้อ 55 is measured from road level to the **highest point**, while the 15 m in (101) is measured from ground to the **roof deck**.
   - The spec (R5) carries `H_slab` and `H_top`. That is consistent, but the spec doesn't say that L2's 15 m uses `H_top` (road → highest part).
2. **“แนวถนน” (road line, (44)) = "road boundary and walkway designated as a public way".** This bears on ข้อ 49 ("the opposite road line"). It supports measuring to the far **property line, including the footpath**, not to the far kerb. Spec B2 assumes the far road boundary, so ✅ supported.
3. **“ชั้นใต้ดิน” (> 1.20 m below ground) vs MR 33 ข้อ 7's "below ground level":** the two instruments use different thresholds for "basement". The open-space definition (36) mirrors this: a slab ≤ 1.20 m above ground with nothing over it counts as open space.
4. **(36) Open space: parking "outside the building" counts.** Covered parking or a podium roof above 1.20 m doesn't. Spec B4 ✅.
5. **(109) Public building:** condos are absent from the example list, and the list is open-ended ("เป็นต้น", etc.). This supports R4's working assumption (a condo is not a public building). Note that **a car-park building (อาคารจอดรถ) *is* listed**: a stand-alone parking structure would be a public building.

**Matches our research?** ✅ (4), (7), (36), (62), (101), (110) match `research/02-building-control-rules.md` §1.1–1.6. ⚠ (102) has no single-storey limb (see summary item 4). ✅ (109) supports `OPEN-QUESTIONS.md` R4's assumption.

---

### ข้อ 49: Sky plane (height ≤ 2 × distance to the far side of the nearest public road)   (PDF p. 14 · spec IDs: B2 · OQ: R5, R6)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 49 ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกิน 2 เท่าของระยะราบ | Clause 49. The height of a building (ความสูงของอาคาร), from whichever point, must not exceed 2 times the horizontal distance (ระยะราบ) |
| วัดจากจุดนั้นไปตั้งฉากกับแนวถนนด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด | measured from that point perpendicularly to the road line (แนวถนน) on the opposite side of the public road that is nearest to that building. |
| กรณีอาคารตั้งอยู่ริมหรือห่างไม่เกิน 100 เมตร จากถนนสาธารณะที่กว้างไม่น้อยกว่า 80 เมตร และมีทางเข้าออกจากอาคารสู่ทางสาธารณะนั้นกว้างไม่น้อยกว่า 12 เมตร | Where a building is sited beside, or not more than 100 metres from, a public road not less than 80 metres wide, and has an entrance/exit from the building to that public way not less than 12 metres wide, |
| ให้คิดความสูงของอาคารจากความกว้างของถนนสาธารณะที่กว้างที่สุดเป็นเกณฑ์ | the height of the building shall be calculated using the width of the widest public road as the basis. |

**Ambiguities:**
1. **“ถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด” (the public road nearest to *that building*):** the road is chosen by its proximity to *the building*, not to each point.
   - Reading (a): one governing road for the whole building, the nearest one.
   - Reading (b), research 02 §7's conservative choice: evaluate each road and take the binding one at each point.
   - The spec (R6) has the user pick one frontage, which is close to (a), but the text says "nearest", not "the one it faces". For a plot with a narrow soi at the back that is *nearer* to the building than the main road, (a) makes the **narrower** road govern.
2. **“แนวถนนด้านตรงข้าม” (the opposite road line):** by ข้อ 5(44), "road line" = road boundary and walkway. This supports the far **right-of-way boundary**, i.e. `W` = full right-of-way, as spec B2 assumes. The text doesn't say whether a planned widening line replaces it (R16).
3. **“ความสูงของอาคาร … จากจุดหนึ่งจุดใด” (height, from any point):** by ข้อ 5(7), height is measured from **road level** to the highest part. Read point by point, the height of a point = its elevation above road level. The spec's `H_top(p) ≤ 2·(W + d(p))` matches. The text gives no ground-level alternative here. MR 55 ข้อ 44 does (see `MR55.md`).
4. **Paragraph 2 (≥ 80 m road within 100 m, with a ≥ 12 m access):** "use the widest road" changes which road governs. It says nothing about the distance used. The spec doesn't implement it. It is irrelevant on sois, but not on, for example, Rama IV / Vibhavadi-class roads, if any reach 80 m.
5. The bylaw has **no corner or parallel-road relief**. Those exist only in MR 55 ข้อ 45–46.

**Matches our research?** ✅ `research/02-building-control-rules.md` §7 and spec B2. ⚠ R6's "user picks the frontage" isn't what the text says ("nearest to the building"). Flag it in the UI.

---

### ข้อ 50: Setback from public roads   (PDF p. 15 · spec IDs: B1 · OQ: R16)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 50 อาคารที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะที่มีความกว้างน้อยกว่า 6 เมตรให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 3 เมตร | Clause 50. A building constructed or altered near a public road whose width is less than 6 metres shall set back the building line (แนวอาคาร) from the centre of the public road at least 3 metres; |
| มิให้มีส่วนของอาคารล้ำเข้ามาในแนวร่นดังกล่าว ยกเว้นรั้วหรือกำแพงกั้นแนวเขตที่สูงไม่เกิน 2 เมตร | no part of the building may project into that setback, except a boundary fence or wall not more than 2 metres high. |
| อาคารที่สูงเกิน 2 ชั้นหรือเกิน 8 เมตร อาคารขนาดใหญ่ ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะ คลังสินค้า ป้ายหรือสิ่งที่สร้างขึ้นสำหรับติดหรือตั้งป้าย | A building higher than 2 storeys or higher than 8 metres, a large building, row house, shophouse, commercial building, factory, public building, warehouse, sign or structure built for attaching or erecting a sign, |
| ยกเว้นอาคารอยู่อาศัยสูงไม่เกิน 3 ชั้นหรือไม่เกิน 10 เมตร และพื้นที่ไม่เกิน 1,000 ตารางเมตร ที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะ ต้องมีระยะร่นดังต่อไปนี้ | except a residential building not higher than 3 storeys or not more than 10 metres and with area not more than 1,000 square metres, that is constructed or altered near a public road, must have setbacks as follows: |
| (1) ถ้าถนนสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 6 เมตร | (1) if that public road has a width of less than 10 metres, set back the building line from the centre of the public road at least 6 metres; |
| (2) ถ้าถนนสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป แต่ไม่เกิน 20 เมตร ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ | (2) if that public road has a width from 10 metres upward but not more than 20 metres, set back the building line from the boundary of the public road (เขตถนนสาธารณะ) at least 1/10 of the width of the public road; |
| (3) ถ้าถนนสาธารณะนั้นมีความกว้างเกิน 20 เมตรขึ้นไป ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 2 เมตร | (3) if that public road has a width exceeding 20 metres, set back the building line from the boundary of the public road at least 2 metres. |

**Ambiguities:**
1. **“ความกว้าง” of the public road (road width):** the bylaw defines เขตทาง (right-of-way) in ข้อ 5(4) but uses plain "width" here. Research and spec assume width = right-of-way, which is consistent with (4) and (44) but not stated.
2. **“แนวอาคาร” (building line):** "no part of the building may project" is said expressly only in ¶1 (roads < 6 m). ¶2 says only "set back the building line".
   - Reading (a): balconies, eaves and canopies may project beyond the building line in ¶2 cases.
   - Reading (b): ¶1's no-projection rule applies by analogy.
   - The spec (B1: "inward offset of frontage edges, for every storey") assumes no projection. The text of ¶2 doesn't say so.
3. **Measured from the centreline for W < 10 m:** this works out to `6 − W/2` from the boundary **only if the centreline is in the middle of the right-of-way**. The text says "centre of the public road" (กึ่งกลางถนนสาธารณะ), not centre of the right-of-way.
4. **The exception clause:** "สูงไม่เกิน 3 ชั้นหรือไม่เกิน 10 เมตร และพื้นที่ไม่เกิน 1,000" has ambiguous grouping of "หรือ" and "และ". This doesn't matter for condos (always > 1,000 m² or > 3 storeys).

**Matches our research?** ✅ Numbers match spec B1 and `research/02-building-control-rules.md` §4. ⚠ Minor: research §4's list of covered buildings omits row houses, factories and sign structures.

---

### ข้อ 51: Corner chamfer for fences (roads 3–8 m)   (PDF p. 15 · spec IDs: none (not in spec) · OQ: none)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 51 ที่ดินที่อยู่มุมถนนสาธารณะที่กว้างตั้งแต่ 3 เมตรขึ้นไปแต่ไม่เกิน 8 เมตร และมีมุมหักน้อยกว่า 135 องศา | Clause 51. [For] land at a corner of public roads from 3 metres wide upward but not more than 8 metres, with a turning angle less than 135 degrees, |
| รั้วหรือกำแพงกั้นเขตต้องปาดมุมมีระยะไม่น้อยกว่า 4 เมตร และทำมุมกับแนวถนนสาธารณะเป็นมุมเท่าๆ กัน | the boundary fence or wall must cut the corner with a distance of not less than 4 metres, making equal angles with the public road lines. |
| ห้ามมิให้รั้ว กำแพง หรือส่วนของอาคารยื่นล้ำเข้ามาในที่ดินส่วนที่ปาดมุม | No fence, wall or part of a building may project into the cut-off corner land. |

**Ambiguities:**
1. **"ถนนสาธารณะที่กว้างตั้งแต่ 3 … ไม่เกิน 8 เมตร":** does *each* road have to be 3–8 m wide, or just one of them? Unclear.
2. **"มีระยะไม่น้อยกว่า 4 เมตร":** is the 4 m the length of the cut (hypotenuse) or the leg along each road? The text says "a distance" only. Research 02 §4 says "a cut ≥ 4 m long".
3. "ส่วนของอาคาร" (part of a building) is banned from the cut at every height, so this is a no-build triangle through the full height. The spec doesn't implement it. It matters for corner plots on narrow sois.

**Matches our research?** ✅ `research/02-building-control-rules.md` §4. ⚠ **Not in spec 00.** It is a small geometric rule that is missing.

---

### ข้อ 52: Open space required per building   (PDF p. 15 · spec IDs: B3, H6, H8 · OQ: R1, R14)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 52 อาคารแต่ละหลังหรือหน่วยต้องมีที่ว่างตามที่กำหนด ดังต่อไปนี้ | Clause 52. Each building or unit must have open space (ที่ว่าง) as prescribed, as follows: |
| (1) อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน | (1) A residential building (อาคารอยู่อาศัย) must have open space not less than 30 in 100 parts of the land area (พื้นที่ที่ดิน). |
| (2) ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะและอาคารอื่น ซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ที่ดิน แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1) | (2) Row houses, shophouses, commercial buildings, factories, public buildings and other buildings not used as a residence must have open space not less than 10 in 100 parts of the land area; but if that building is also used as a residence it must have open space under (1). |
| (3) ห้องแถวหรือตึกแถว สูงไม่เกิน 3 ชั้นและไม่อยู่ริมทางสาธารณะ ต้องมีที่ว่างด้านหน้าอาคารกว้างไม่น้อยกว่า 6 เมตร ถ้าสูงเกิน 3 ชั้น ต้องมีที่ว่างกว้างไม่น้อยกว่า 12 เมตร ที่ว่างนี้อาจใช้ร่วมกับที่ว่างของห้องแถวหรือตึกแถวอื่นได้ | (3) [Row/shop houses: front open space 6 m, or 12 m if > 3 storeys, when not on a public way; may be shared.] *(summarised: not relevant to condos)* |
| (4)–(5) … | (4)–(5) [Row/shop houses: rear 3 m (6 m back to back), side 2 m.] *(summarised)* |
| (6) อาคารพาณิชย์ โรงงานอุตสาหกรรม คลังสินค้า อาคารสาธารณะ อาคารสูงเกิน 2 ชั้นหรือสูงเกิน 8 เมตร ยกเว้นอาคารอยู่อาศัยสูงไม่เกิน 3 ชั้น ที่ไม่อยู่ริมทางสาธารณะ ให้มีที่ว่างด้านหน้ากว้างไม่น้อยกว่า 6 เมตร | (6) A commercial building, industrial factory, warehouse, public building, [or] building higher than 2 storeys or higher than 8 metres, except a residential building not higher than 3 storeys, that is not on a public way (ที่ไม่อยู่ริมทางสาธารณะ), shall have front open space (ที่ว่างด้านหน้า) not less than 6 metres wide. |
| อาคารตามวรรคหนึ่งถ้าสูงเกิน 3 ชั้น ให้มีที่ว่างกว้างไม่น้อยกว่า 12 เมตร | A building under paragraph one, if higher than 3 storeys, shall have open space not less than 12 metres wide. |
| ที่ว่างตามวรรคหนึ่งและวรรคสอง ต้องมีพื้นที่ต่อเนื่องกันยาวไม่น้อยกว่า 1 ใน 6 ของความยาวเส้นรอบรูปภายนอกอาคาร | The open space under paragraphs one and two must have a continuous area with length not less than 1/6 of the length of the external perimeter of the building, |
| โดยอาจรวมที่ว่างด้านข้างที่ต่อเชื่อมกับที่ว่างด้านหน้าอาคารด้วยก็ได้ | which may include side open space joined to the front open space of the building, |
| และที่ว่างนี้ต้องต่อเชื่อมกับถนนภายในกว้างไม่น้อยกว่า 6 เมตรออกสู่ทางสาธารณะได้ | and this open space must connect with an internal road not less than 6 metres wide that leads out to a public way; |
| ถ้าหากเป็นถนนลอดใต้อาคาร ความสูงสุทธิของช่องลอดต้องไม่น้อยกว่า 5 เมตร | if it is a road passing under a building, the clear height of the passage must be not less than 5 metres. |
| ที่ว่างนี้อาจใช้ร่วมกับที่ว่างของอาคารอื่นได้ | This open space may be shared with the open space of another building. |
| (7) อาคารพาณิชย์ โรงงานอุตสาหกรรม และอาคารสาธารณะ จะต้องมีที่ว่างโดยปราศจากสิ่งปกคลุมเป็นทางเดินหลังอาคารได้ถึงกัน กว้างไม่น้อยกว่า 2 เมตร … | (7) [Commercial buildings, factories and public buildings: an uncovered rear walkway ≥ 2 m, kept free of obstructions.] *(summarised: not a residential rule)* |

**Ambiguities:**
1. **Base of the 30%: “30 ใน 100 ส่วนของพื้นที่ที่ดิน” (30/100 of the land area).** "Land area" isn't defined in the bylaw. The obvious reading is the permit plot.
   - The clause applies to "each building or unit (อาคารแต่ละหลังหรือหน่วย)". On a multi-building plot it doesn't say how the land is split.
   - Spec B3 assumes the plot. ✅ supported for Bangkok.
2. **What ข้อ 52(1) covers:** "อาคารอยู่อาศัย" (residential building, ข้อ 5(112)) is any building lived in day and night. A condo is one. The clause has **no size or height limit**, so it applies to LOW and HIGH alike. Spec B3 ✅ ("both regimes").
3. **52(6) scope, “… อาคารสูงเกิน 2 ชั้นหรือสูงเกิน 8 เมตร ยกเว้นอาคารอยู่อาศัยสูงไม่เกิน 3 ชั้น ที่ไม่อยู่ริมทางสาธารณะ …”:** there are two ways to read the qualifier "ที่ไม่อยู่ริมทางสาธารณะ" (that is not on a public way).
   - Reading (a): it qualifies the whole list, so the rule applies to listed buildings *not* on a public way. ข้อ 53 ("buildings on a public way that are not required to have open space under 52(6)") confirms this reading.
   - Reading (b): it qualifies only the exception. Then the exception reads "residential ≤ 3 storeys *that are not on a public way*", and the rule applies to every listed building.
   - Research 02 §3 takes (a). **Either way, a condo of 3+ storeys is in the list. So the 8-storey LOW design A falls under 52(6) too**, not just HIGH (see Contradiction 1).
4. **“ที่ว่างด้านหน้ากว้างไม่น้อยกว่า … 12 เมตร” (front open space not less than 12 m *wide*):** the text says "wide" (กว้าง), not "deep".
   - Reading (a): width measured perpendicular to the façade = depth of the clear zone. This is the spec H8 reading ("12 m deep").
   - Reading (b): width along the façade.
   - The next paragraph separately requires the length along the perimeter to be ≥ P/6. That suggests "wide" = the perpendicular dimension, which supports (a).
5. **“ด้านหน้า” (front):** front of what? It could be the side facing the road, or the building's entrance side. The text doesn't define it.
6. Since 52(6) open space is ที่ว่าง (unroofed), the 12 m zone must also be **unroofed**. Only a *road* passing under a building is allowed, with ≥ 5 m clear height. The text doesn't say whether the 12 m zone itself may be bridged.

**Matches our research?** ✅ 52(1) matches spec B3, `OPEN-QUESTIONS.md` R1 (Bangkok basis = plot), and `research/02-building-control-rules.md` §1.6, §9. ⚠ **52(6): spec H8 is filed under "HIGH regime only" (`00-rules-spec.md` §3.4) but the text applies it to any building > 2 storeys / > 8 m.** `research/02-building-control-rules.md` §3 has the correct scope.

---

### ข้อ 53: When a building counts as "on a public way" (exempt from 52(3)/(6))   (PDF p. 16 · spec IDs: H8 · OQ: R14)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 53 อาคารอยู่ริมทางสาธารณะที่ไม่ต้องมีที่ว่างตามข้อ 52(3) และ 52(6) ต้องมีลักษณะ ดังนี้ | Clause 53. A building on a public way (อาคารอยู่ริมทางสาธารณะ) that is not required to have open space under clause 52(3) and 52(6) must have the following characteristics: |
| แนวอาคารด้านที่ประชิดติดริมทางสาธารณะ ต้องมีความยาวมากกว่า 1 ใน 8 ส่วนของความยาวเส้นรอบรูปภายนอกของอาคาร | the building line on the side immediately adjoining the public way must have a length greater than 1/8 of the length of the external perimeter of the building; |
| ทั้งนี้ แนวอาคารด้านที่ประชิดติดทางสาธารณะต้องห่างทางสาธารณะไม่เกิน 20 เมตร | furthermore, the building line on the side adjoining the public way must be not more than 20 metres from the public way. |
| กรณี ห้องแถว ตึกแถว ด้านหน้าอาคารทุกคูหาต้องประชิดติดริมทางสาธารณะ และมีแนวอาคารห่างจากทางสาธารณะไม่เกิน 20 เมตร | In the case of row houses and shophouses, the front of every unit must adjoin the public way, with the building line not more than 20 metres from the public way. |

**Ambiguities:**
1. **“แนวอาคารด้านที่ประชิดติดริมทางสาธารณะ … มีความยาวมากกว่า 1 ใน 8” (the building line on the adjoining side is longer than 1/8 of the perimeter):** "length" could mean:
   - (a) the length of the façade facing the road, which is the spec's reading; or
   - (b) the length of the façade's projection onto the road.
   - For an L-shaped or angled footprint these differ.
2. **“ห่างทางสาธารณะไม่เกิน 20 เมตร” (not more than 20 m from the public way):** is the distance measured from the road boundary? For a stepped tower, is it the nearest part or the whole façade? The text doesn't say.
   - For a **tower on a podium**, the "building" is the whole building. If the podium front is within 20 m, the building probably qualifies even with the tower far back. The spec doesn't say which outline it tests.
3. **"ทางสาธารณะ" (public way) vs "ถนนสาธารณะ" (public road):** ข้อ 53 uses public *way*, which by ข้อ 5(31) includes non-vehicular public land. A footpath-only public way would literally satisfy it.

**Matches our research?** ✅ `research/02-building-control-rules.md` §3 and spec H8 test ("> P/8 … within 20 m").

---

### ข้อ 54: Openings facing private land: 2 m / 3 m   (PDF p. 16 · spec IDs: L1, L3 · OQ: R5)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 54 อาคารด้านชิดที่ดินเอกชน ช่องเปิด ประตู หน้าต่าง ช่องระบายอากาศ หรือริมระเบียงสำหรับชั้น 2 ลงมาหรือสูงไม่เกิน 9 เมตร ต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร | Clause 54. [On] the side of a building adjoining private land (ด้านชิดที่ดินเอกชน), openings, doors, windows, ventilation openings or balcony edges, for storey 2 downward or [height] not more than 9 metres, must be not less than 2 metres from the land boundary; |
| และสำหรับชั้น 3 ขึ้นไปหรือสูงเกิน 9 เมตร ต้องห่างไม่น้อยกว่า 3 เมตร | and for storey 3 upward or higher than 9 metres, [they] must be not less than 3 metres distant. |

**Ambiguities:**
1. **Per storey or per building? “สำหรับชั้น 2 ลงมาหรือสูงไม่เกิน 9 เมตร”:**
   - Reading (a), per element: the 2 m applies to openings *located on* storey ≤ 2 or ≤ 9 m above [datum], and 3 m to openings higher up, giving a **stepped** envelope. This is what spec L1/L3 assume.
   - Reading (b), per building: "for [a building of] 2 storeys or less, or not higher than 9 m" 2 m; for a building of 3+ storeys or > 9 m, 3 m **at every level**.
   - The subject is the openings ("ช่องเปิด … สำหรับชั้น 2 ลงมา", openings *for* storey 2 down), which favours (a). But "หรือสูงไม่เกิน 9 เมตร" has no stated subject and could be the building's height.
   - MR 55 ข้อ 50, the national rule, is unambiguously per building (see `MR55.md`). **The text doesn't settle this. It is a key reading for the LOW envelope.**
2. **The "or" conflict:** a 3rd-storey opening at 7 m above ground is both "storey 3 upward" (→ 3 m) and "not more than 9 m" (→ 2 m). The text doesn't say which limb prevails. The conservative choice is 3 m.
3. **Height datum:** if "สูง" here is the defined ความสูงของอาคาร (ข้อ 5(7)), it is measured from **road level**. But for an opening's height, "highest part of the building" makes no sense. The datum is undefined.
4. **“ด้านชิดที่ดินเอกชน” (side adjoining private land):** this excludes road and public-land frontages, which is narrower than MR 55 ข้อ 50's "land boundary". Spec L1 applies it to "neighbour edges". ✅ consistent with the bylaw.
5. **Blank walls** aren't covered by ข้อ 54. ข้อ 55 (1 m / 2 m all round) covers them.

**Matches our research?** ⚠ `research/00-rules-spec.md` L1 presents the stepped reading as text ("T") and cites MR 55 ข้อ 50 as well. The bylaw permits but doesn't compel the stepped reading, and MR 55 contradicts it. `research/02-building-control-rules.md` §10.2 states "This is per storey" as fact. The text is ambiguous.

---

### ข้อ 55: Open space all round the building: 1 m / 2 m   (PDF p. 16 · spec IDs: L2 · OQ: R5)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 55 อาคารที่มีความสูงไม่เกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 1 เมตร ยกเว้นบ้านพักอาศัยที่มีพื้นที่ไม่เกิน 300 ตารางเมตร | Clause 55. A building having a height not more than 15 metres must have open space around the building (ที่ว่างโดยรอบอาคาร) not less than 1 metre, except a dwelling house with area not more than 300 square metres. |
| อาคารที่มีความสูงเกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 2 เมตร | A building having a height more than 15 metres must have open space around the building not less than 2 metres. |
| ที่ว่างตามวรรคหนึ่งและวรรคสองจะใช้ร่วมกับที่ว่างของอาคารอีกหลังหนึ่งไม่ได้ เว้นแต่ใช้ร่วมกับที่ว่างของอาคารสูงหรืออาคารขนาดใหญ่พิเศษ | The open space under paragraphs one and two may not be shared with the open space of another building, except [when] shared with the open space of a high-rise or extra-large building. |

**Ambiguities:**
1. **“ความสูง” (height):** by ข้อ 5(7), this is road level → highest part, including parapets and roof structures. A LOW design with a 23 m slab is clearly > 15 m. Spec L2 says "H > 15 m" without naming the datum.
2. **“ที่ว่างโดยรอบอาคาร” (open space around the building):** around the building, measured from what? Plot boundaries are the natural reading, but the text doesn't say "from the land boundary". Since it is ที่ว่าง (unroofed), **balconies and eaves can't overhang the 1 m / 2 m strip**.
   - The text also doesn't exclude road frontages. Read literally, it applies on every side, including the road side. There B1 is larger anyway.
3. **Per-building band vs stepping:** the band depends on the *building's* height, so a > 15 m building needs 2 m **at every level**, not stepped.

**Matches our research?** ✅ `research/02-building-control-rules.md` §10.3 and spec L2.

---

### ข้อ 83: Buildings that must provide parking   (PDF p. 27 · spec IDs: B6 · OQ: R8)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 83 อาคารตามประเภทดังต่อไปนี้ ต้องมีที่จอดรถ ที่กลับรถ และทางเข้าออกของรถ คือ | Clause 83. Buildings of the following types must have car parking spaces, turning space and vehicle entrances/exits, namely: |
| (3) อาคารอยู่อาศัยรวมหรืออาคารชุด ที่มีพื้นที่ห้องชุดแต่ละห้องชุดตั้งแต่ 60 ตารางเมตรขึ้นไป | (3) a multi-family residential building (อาคารอยู่อาศัยรวม) or condominium (อาคารชุด) having a unit area for each unit from 60 square metres upward; |
| (16) อาคารขนาดใหญ่ยกเว้นถังเก็บของเหลว สารเคมี หรือวัสดุอื่นๆ ที่คล้ายกัน ไซโล อ่างเก็บน้ำ | (16) a large building, except tanks for storing liquids, chemicals or other similar materials, silos, reservoirs; |
| *(items (1)–(2), (4)–(15), (17)–(18): theatres, hotels, restaurants, department stores, offices, markets, factories, warehouses, storage buildings, shophouses, clinics, schools, service establishments, exhibition buildings, halls, commercial buildings: not translated)* | |
| การคิดพื้นที่ตาม (4) (5) (6) (7) (8) (9) (10) (12) (13) (15) (17) และ (18) ให้คิดพื้นที่รวมทุกห้องที่ใช้สอยประเภทเดียวกันภายในอาคารโดยไม่รวมพื้นที่ห้องน้ำ ส้วม ลิฟต์ ห้องนิรภัย ห้องเก็บเอกสารที่ไม่มีคนเข้าใช้สอย | Area under (4) (5) (6) (7) (8) (9) (10) (12) (13) (15) (17) and (18) shall be calculated as the combined area of all rooms of the same use within the building, excluding the area of bathrooms, toilets, lifts, strongrooms, and document stores that people do not enter to use. |

**Ambiguities:**
1. **“ที่มีพื้นที่ห้องชุดแต่ละห้องชุดตั้งแต่ 60 ตารางเมตรขึ้นไป” (having a unit area, for each unit, ≥ 60 m²):**
   - Reading (a): the *building* is caught only if **every** unit is ≥ 60 m².
   - Reading (b): the building is caught for those of its units that are ≥ 60 m².
   - Reading (c): it is caught if *any* unit is ≥ 60 m².
   - The spec (B6) uses (b), counting units ≥ 60 m². For a large building, (16) applies regardless, so this matters less.
2. **The exclusion paragraph** lists items 4–18 **but not (3) or (16)**. So no exclusions apply to the floor area used for a large building.

**Matches our research?** ✅ `research/02-building-control-rules.md` §8.1.

---

### ข้อ 84: Number of parking spaces   (PDF p. 27–28 · spec IDs: B6 · OQ: R2, R8)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 84 อาคารหรือส่วนหนึ่งส่วนใดของอาคารหลังเดียว หรือหลายหลังที่เป็นอาคารประเภทที่ต้องมีที่จอดรถ ที่กลับรถ และทางเข้าออกของรถตามข้อ 83 ต้องจัดให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เพื่อการนั้นๆ ดังต่อไปนี้ | Clause 84. A building or any part of a single building, or several buildings, that is a type of building required to have parking, turning space and vehicle access under clause 83 must provide parking spaces in the number prescribed for each type of building used for that purpose, as follows: |
| (3) อาคารอยู่อาศัยรวมหรืออาคารชุด ให้มีที่จอดรถ 1 คันต่อ 1 ห้องชุด | (3) multi-family residential building or condominium: provide parking of 1 car per 1 unit; |
| (16) อาคารขนาดใหญ่ ให้มีที่จอดรถ 1 คันต่อพื้นที่อาคาร 120 ตารางเมตร หรือให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภทของอาคารที่ใช้เป็นที่ประกอบกิจการในอาคารขนาดใหญ่นั้นรวมกัน | (16) large building: provide parking of 1 car per 120 square metres of floor area (พื้นที่อาคาร), or provide parking in the number prescribed for each type of building used for business in that large building, combined; |
| ทั้งนี้ ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์บังคับ ยกเว้น โรงงาน คลังสินค้า | in this regard, the greater number of parking spaces shall be the binding criterion, except factories [and] warehouses. |
| *(other items: hotel 10 + 1/5 rooms…, office 1/60 m², retail 1/20 m², etc.: not translated)* | |

**Ambiguities:**
1. **“1 คันต่อพื้นที่อาคาร 120 ตารางเมตร” (1 car per 120 m² of floor area):** "floor area" is the defined term (ข้อ 5(62)), meaning every floor persons enter or use, with **no parking exclusion**.
   - Reading (a), literal: parking floors count, so the calculation is circular, `N = ceil((A_other + A_parking(N)) / 120)`.
   - Reading (b): exclude parking floors, as spec B6 does ("GFA_excl_parking").
   - **The text supports (a) and doesn't mention (b).** R8 remains open, but the default should be flagged as the less conservative reading.
2. **“1 คันต่อ 1 ห้องชุด” (1 per unit):** item (3) says *every unit*, with no 60 m² limit. The limit appears only in ข้อ 83(3), the trigger.
   - Reading (a): once triggered, count all units.
   - Reading (b): count only units ≥ 60 m². The spec uses this.
   - The text of 84(3) on its own supports (a).
3. **"ตามจำนวนที่กำหนดของแต่ละประเภทของอาคาร … รวมกัน" (the per-type numbers, combined):** for a condo-only large building this is just 84(3). Whether "each type of building used" includes the condo use when (3) wasn't triggered (all units < 60 m²) is unclear.

**Matches our research?** ✅ The values match `research/02-building-control-rules.md` §8.2. ⚠ Spec B6 (`00-rules-spec.md` §3.2) and spec §6 use **GFA excluding parking** and **only units ≥ 60 m²**. Both are the less conservative reading, and neither is stated in the text. *(The spec row was revised during this work. It now offers "total GFA" and "all units" as alternative assumptions, but keeps the less-conservative defaults.)*

---

### ข้อ 85: Combining and rounding   (PDF p. 28 · spec IDs: B6)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 85 การคำนวณที่จอดรถตามที่กำหนดไว้ในข้อ 84 ให้คำนวณตามประเภทการใช้สอยรวมกัน หรือประเภทอาคารโดยให้ใช้จำนวนที่จอดรถรวมที่มากกว่าเป็นเกณฑ์ | Clause 85. The calculation of parking under clause 84 shall be by types of use combined, or by building type, using the greater total number of parking spaces as the criterion. |
| หากมีเศษของจำนวนที่จอดรถในแต่ละประเภทการใช้สอย ให้คิดเป็นที่จอดรถ 1 คันของแต่ละประเภท | If there is a fraction in the number of parking spaces for each type of use, count it as 1 parking space for each type. |

**Ambiguities:** none material. Rounding up is per use type. ✅

**Matches our research?** ✅ `research/02-building-control-rules.md` §8.2.

---

### ข้อ 86 (and ข้อ 88): Stall and aisle sizes   (PDF p. 28 · spec IDs: B6)

| Thai (verbatim) | English (literal) |
|---|---|
| ข้อ 86 ที่จอดรถหนึ่งคันต้องเป็นพื้นที่สี่เหลี่ยมผืนผ้าและต้องมีลักษณะดังนี้ | Clause 86. One parking space must be a rectangular area and have the following characteristics: |
| (1) ในกรณีที่จอดรถตั้งฉากกับแนวทางเดินรถ ให้มีความกว้างไม่น้อยกว่า 2.40 เมตร และความยาวไม่น้อยกว่า 5 เมตร | (1) where the space is perpendicular to the driveway line: width not less than 2.40 m and length not less than 5 m; |
| (2) ในกรณีที่จอดรถขนานกับแนวทางเดินรถ หรือทำมุมกับทางเดินรถน้อยกว่า 30 องศา ให้มีความกว้างไม่น้อยกว่า 2.40 เมตร และความยาวไม่น้อยกว่า 6 เมตร | (2) where parallel to the driveway or at an angle less than 30°: width ≥ 2.40 m and length ≥ 6 m; |
| (3) ในกรณีที่จอดรถทำมุมกับทางเดินรถตั้งแต่ 30 องศาขึ้นไป ให้มีความกว้างไม่น้อยกว่า 2.40 เมตร และความยาวไม่น้อยกว่า 5.50 เมตร | (3) where at an angle to the driveway from 30° upward: width ≥ 2.40 m and length ≥ 5.50 m. |
| ที่จอดรถต้องทำเครื่องหมายแสดงลักษณะและขอบเขตที่จอดรถแต่ละคันไว้ให้ปรากฏบนที่จอดรถนั้น และต้องมีทางเดินรถเชื่อมต่อโดยตรงกับทางเข้าออกของรถและที่กลับรถ | Parking spaces must be marked … and must have a driveway connecting directly to the vehicle entrance/exit and the turning space. |
| ข้อ 88 ทางเข้าออกของรถ ต้องมีความกว้างไม่น้อยกว่า 6 เมตร เว้นแต่เป็นการเดินรถทางเดียวต้องกว้างไม่น้อยกว่า 3.50 เมตร … (3) กรณีจอดรถทำมุมเกิน 60 องศา ทางวิ่งของรถต้องกว้างไม่น้อยกว่า 6 เมตร | Clause 88. Vehicle entrances/exits must be not less than 6 m wide, except one-way ≥ 3.50 m … (3) where parking is at an angle exceeding 60°, the aisle must be not less than 6 m wide. *(aisles: < 30° → 3.50 m; 30–60° → 5.50 m)* |

**Ambiguities:**
1. 86(3) "from 30° upward" literally includes 90°, which overlaps 86(1). The intended reading is 30° to < 90°. This doesn't matter for the 30 m²-per-car rule of thumb.

**Matches our research?** ✅ `research/02-building-control-rules.md` §8.3 and spec B6 (2.4 × 5 m, 6 m aisle).
