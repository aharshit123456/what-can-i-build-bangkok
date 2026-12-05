# EIA thresholds (ASA one-page summary): Thai → English

- **Source:** `docs/04-other/EIA-thresholds-summary-ASA.pdf` (1 page). Title: “ประเภทและขนาดของโครงการ กิจการ หรือการดำเนินการที่ต้องจัดทำ และขั้นตอนในการเสนอรายงานการประเมินผลกระทบสิ่งแวดล้อม (บางส่วน)”, i.e. "Types and sizes of projects, businesses or operations that must prepare [an EIA], and the stages for submitting the environmental impact assessment report **(partial)**".
- **What this document is:** an ASA extract (footer “กฎหมายอาคาร”), **not** the MNRE announcement itself. It carries **no announcement title, year or Gazette reference**. The PDF metadata shows it was printed on 16 Jan 2024 (B.E. 2567).
- **Extraction:** the text layer uses `'` and `\x19` for ่ and `\x1d` for ้, and some marks are dropped. I therefore **transcribed the two rows below from the page image** (rendered at 110 dpi). All characters were legible.

## Contradictions with our research (summary)

1. **Item 27 thresholds, research 02 §11:** research says an HR/ELB needs an EIA if it is "used for retail/wholesale or private offices **of ≥ 10,000 m²**". In this table, the size test for item 27 is **height ≥ 23 m OR floor area ≥ 10,000 m²**. So a retail or office building **≥ 23 m high of any floor area** is caught, not only one ≥ 10,000 m².
2. **Item 27.4 (research 02 §11, citing the 2568 amendment)** does not appear on this sheet, which lists only 27.1–27.3. Either the sheet predates the 2568 amendment or it is partial (it says "บางส่วน", partial). **This document cannot confirm the base year or the amendment.** S5 stays open.

---

### Item 31: Multi-family residential building (condominium)   (PDF p. 1 · spec IDs: B7 · OQ: S5)
*Thai transcribed from page image.*

| Thai (verbatim) | English (literal) |
|---|---|
| ลำดับ 31. อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร | No. 31. Multi-family residential building (อาคารอยู่อาศัยรวม) under the law on building control |
| ขนาด: ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ 80 ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ 4,000 ตารางเมตรขึ้นไป | Size: having a number of condominium units or rooms (ห้องชุดหรือห้องพัก) from 80 rooms upward, or having usable area (พื้นที่ใช้สอย) from 4,000 square metres upward |
| ขั้นตอนในการเสนอรายงาน: ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้งต่อเจ้าพนักงานท้องถิ่น ตามกฎหมายว่าด้วยการควบคุมอาคาร โดยไม่ยื่นขอรับใบอนุญาต ให้เสนอรายงานในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี | Stage for submitting the report: at the stage of applying for a construction permit; or, if using the method of notifying the local official under the law on building control without applying for a permit, submit the report at the stage of notifying the local official, as the case may be. |

**Ambiguities:**
1. **“พื้นที่ใช้สอย” (usable area)** is **not** the building-control term “พื้นที่อาคาร” (floor area), and this sheet doesn't define it.
   - Reading (a): the total floor area including parking and common areas.
   - Reading (b): the floor area excluding parking.
   - Reading (c): the sum of the units' saleable areas.
   - Spec B7 says "≥ 4,000 m² usable area" without saying which floor-area figure the tool compares. Any condo over about 4,000 m² of GFA is very likely caught under (a). Under (c) it would be caught only at about 5,000–6,000 m² of GFA. **The tool should state which one it uses.**
2. **“ห้องชุดหรือห้องพัก” (units or rooms):** for condominiums this means units. "Rooms" covers apartments and dormitories (อาคารอยู่อาศัยรวม includes หอพัก, dormitories, under bylaw ข้อ 5(113)).
3. **"อาคารอยู่อาศัยรวมตามกฎหมายว่าด้วยการควบคุมอาคาร":** the trigger is the building-control *building type*, not condominium registration. A rental apartment block is caught just as a condo is.
4. **Per building or per project?** The sheet doesn't say whether two buildings on one plot are added together.

**Matches our research?** ✅ Spec B7 (`research/00-rules-spec.md` §3.2) and `research/02-building-control-rules.md` §11 (80 units or 4,000 m²; permit/notification stage). ⚠ The base announcement year is still unverified (S5).

---

### Item 27: High-rise or extra-large building in certain locations or uses   (PDF p. 1 · spec IDs: B7 (v2 mixed use) · OQ: S5)
*Thai transcribed from page image.*

| Thai (verbatim) | English (literal) |
|---|---|
| ลำดับ 27. อาคารสูงหรืออาคารขนาดใหญ่พิเศษตามกฎหมายว่าด้วยการควบคุมอาคารซึ่งมีลักษณะที่ตั้งหรือการใช้ประโยชน์ในอาคารอย่างหนึ่งอย่างใด ดังนี้ | No. 27. A high-rise building or extra-large building under the law on building control that has any one of the following characteristics of location or use of the building: |
| 27.1 อาคารที่ตั้งอยู่ริมแม่น้ำ ตามเอกสารท้ายประกาศ 2 ฝั่งทะเล หรือทะเลสาบสงขลา หรือชายหาด หรือที่ตั้งอยู่ติดหรืออยู่ในอุทยานแห่งชาติหรืออุทยานประวัติศาสตร์ | 27.1 a building sited beside a river listed in Annex 2 of the announcement, the sea coast, or Songkhla Lake, or a beach, or sited adjacent to or within a national park or historical park; |
| 27.2 อาคารที่ใช้ในการประกอบธุรกิจค้าปลีกค้าส่ง | 27.2 a building used to carry on retail or wholesale business; |
| 27.3 อาคารที่ใช้เป็นสำนักงานหรือที่ทำการของเอกชน | 27.3 a building used as an office or place of business of a private party. |
| ขนาด: ที่มีความสูงตั้งแต่ 23 เมตรขึ้นไปหรือมีพื้นที่รวมกันทุกชั้นหรือชั้นหนึ่งชั้นใดในหลังเดียวกันตั้งแต่ 10,000 ตารางเมตรขึ้นไป | Size: having a height from 23 metres upward, or having an area of all storeys combined, or of any one storey, in the same building from 10,000 square metres upward. |
| ขั้นตอน: ในขั้นขออนุญาตก่อสร้าง หรือหากใช้วิธีการแจ้งต่อเจ้าพนักงานท้องถิ่น … ให้เสนอในขั้นการแจ้งต่อเจ้าพนักงานท้องถิ่น แล้วแต่กรณี | Stage: at the construction-permit stage, or if using notification … submit at the notification stage, as the case may be. |

**Ambiguities:**
1. **27.2 / 27.3, “อาคารที่ใช้ในการประกอบธุรกิจค้าปลีกค้าส่ง” (a building used for retail/wholesale business):** for a **mixed-use condo tower with ground-floor shops or offices**:
   - Reading (a): any retail or office use in an HR/ELB triggers item 27.
   - Reading (b): only a building whose use is principally retail or office does.
   - The text doesn't say. **This matters for the v2 mixed-use feature (spec Z6), where an HR condo with a retail podium could pick up item 27 on top of item 31.**
2. **27.1, "ริมแม่น้ำ ตามเอกสารท้ายประกาศ 2" (beside a river in Annex 2):** Annex 2 isn't in this document. Research says the Chao Phraya is listed. This can't be verified here. "Beside" (ริม) has no distance attached in this row. Compare item 29.1, which says "within 50 m".
3. The size test is **"or"**: an HR of any floor area, or an ELB of any height.

**Matches our research?** ⚠ It differs from `research/02-building-control-rules.md` §11 on the size test (see summary item 1) and on 27.4 (summary item 2). It is irrelevant for a pure condo in ย.10 away from the river.
