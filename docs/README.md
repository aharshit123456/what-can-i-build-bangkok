# Reading guide: source documents

Downloaded 2026-12-05. These are the legal texts behind `research/00-rules-spec.md`. Page numbers are **PDF page numbers** (what your viewer shows), not the Gazette's printed page numbers.

## Priority 1: check these against the spec (about 20 minutes)

| File | Read | What to check |
|---|---|---|
| `01-plan-2013/plan-2556-ministerial-regulation-gazette.pdf` (82 pp., Royal Gazette scan hosted by ASA) | **p. 35–37: ข้อ ๑๗, ย. ๑๐** | **Verified by text extraction:** (๑) FAR **๘ : ๑** (p. 37). (๒) OSR **≥ ร้อยละสี่ (4%) of total floor area**, *"แต่อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่าง… ตามกฎหมายว่าด้วยการควบคุมอาคาร"*: the plan itself says its OSR may **not fall below building-control open space**, so we take the max of the two, as the spec does. ≥ 50% of the open space must be permeable and planted. |
| same | p. 35–37 (the list before (๑)) | the uses banned in ย.10: check that condos (อาคารอยู่อาศัยรวม) are **not** on the list |
| same | **p. 72: ข้อ ๓๖** | how "on a road ≥ X m" is tested (frontage and continuity) |
| same | **p. 77–79: ข้อ ๕๒–๕๗** | FAR bonuses and the 20% cap; whether condos qualify (OQ R4) |
| same | p. 2–4: ข้อ ๔ (definitions) | definitions of "พื้นที่อาคารรวม" (total floor area) and "ที่ว่าง" (open space): does parking count? (OQ R2) |
| `02-building-control/MR33-highrise-consolidated-upd69.pdf` (14 pp., ASA consolidated) | **p. 1–2: ข้อ 1–7** | high-rise ≥ 23 m; extra-large ≥ 10,000 m²; **12 m frontage / 10 m and 18 m road** (ข้อ 2); 6 m fire road (ข้อ 3); **6 m from boundaries, basements included** (ข้อ 4); FAR ≤ 10 (ข้อ 5); open space 30% (ข้อ 6) |
| `02-building-control/bangkok-bylaw-2544-ASA.pdf` (34 pp.) | **p. 14: ข้อ 49** sky plane · **p. 15: ข้อ 50** road setbacks · **p. 15–16: ข้อ 52–55** open space 30%, front open space, openings 2/3 m, 1/2 m all round · p. 27–28: ข้อ 83–86 parking | the main geometry rules |

## Priority 2: background

| File | Notes |
|---|---|
| `02-building-control/MR55-consolidated.pdf` (10 pp., yotathai) | MR 55: ข้อ 33 (30% of the **largest floor**, OQ R1), ข้อ 41 (road setbacks), 42 (canals), 44–46 (sky plane and corner/parallel relief), 50 (openings). ⚠ Uses an old Thai font encoding, so search won't work. Scan it by eye. |
| `02-building-control/MR61-building-spacing.pdf` | replaces MR 55 ข้อ 48: spacing between buildings on one plot |
| `02-building-control/MR07-parking-consolidated-upd64.pdf` (4 pp.) | national parking rule (the Bangkok bylaw ข้อ 84 governs in Bangkok) |
| `04-other/EIA-thresholds-summary-ASA.pdf` (1 p.) | item 31: condo ≥ 80 units or ≥ 4,000 m² |
| `04-other/town-planning-act-no4-2558-english.pdf` (8 pp., English) | s.14: why the 2013 plan is still in force (OQ S4) |
| `04-other/suvarnabhumi-surroundings-bylaw-2563.pdf` | airport-area height bylaw: confirm Sukhumvit / Thong Lo are outside it |
| `03-draft-4th-revision/draft-summary-table-A3.pdf` (1 p.) | **draft, not law.** All draft zones with FAR/OSR. Note the renumbering (2013 ย.10 → draft ย.14/15) |
| `03-draft-4th-revision/draft-land-use-regulations-full.pdf` (129 pp.) | **draft, not law.** Full draft regulations, for the zone-comparison feature (P1) |

## Data

- `../data/bkk-zoning-2556.geojson`: 498 zone polygons of the 2013 plan (unofficial export of the BMA's layer, from github.com/Kanesuan/KNS.MAP; non-commercial; credit it).

## Not downloaded

- **The Royal Gazette originals** (ratchakitcha.soc.go.th): they refuse automated downloads (HTTP 403). Open them in a browser if you want the official copy rather than ASA's hosted scan.
- **The Bangkok bylaw from the BMA's web portal:** HTTP 403. The ASA copy above has the same text.
- **The draft land-use map** (raster, Google Drive): https://drive.google.com/file/d/1ZlhSwsH3tJOm3q05ID6xnse64AXE7f_3/view
