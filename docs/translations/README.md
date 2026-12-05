# Targeted Thai → English translations of the clauses behind the envelope tool

Translated 2026-12-05 from the PDFs in `docs/`. Research references are to `research/` as of about 06:15. `00-rules-spec.md` and `OPEN-QUESTIONS.md` were being edited at the same time, so recheck row references. Each file sets the Thai (verbatim) beside a literal English translation. Each clause then lists its **ambiguities**, giving the exact Thai phrase, the possible readings, the reading our spec assumes, and whether the text supports it. It ends with a **match / differs** check against `research/`. The translations were done from the text, not from the research files, and then compared.

**How the text was obtained:** most files come from the PDF text layer, which drops or garbles Thai tone marks. I restored the marks and checked key pages against page renders. **MR 55 was transcribed from page images throughout**, because its legacy font encoding breaks extraction. Each file's header gives the method. No line in the covered clauses was unreadable.

## Contradictions found (text vs our research and spec)

Ordered by impact on the envelope.

| # | What the research or spec says | What the text says | Where |
|---|---|---|---|
| 1 | **Spec L1/L3 and §4 step 1:** LOW neighbour offset is **stepped**, 2 m for z ≤ 9 m and 3 m above. It cites "bylaw ข้อ 54; MR 55 ข้อ 50". | **MR 55 ข้อ 50** is keyed to the **height of the whole building**. A 9–23 m building needs 3 m at every level on sides with openings, not stepped. The bylaw ข้อ 54 wording is *ambiguous* between per-storey and per-building. If both instruments apply ("take the most restrictive", research 02 §12), the 2 m lower band is wrong. | [MR55.md → ข้อ 50](MR55.md); [bylaw-2544.md → ข้อ 54](bylaw-2544.md); `00-rules-spec.md` §3.3, §4; `02-building-control-rules.md` §10.2 ("This is per storey") |
| 2 | **Spec H8 (front open space, 12 m)** is listed under "**HIGH regime only**". | Bylaw **ข้อ 52(6)** applies to every building **> 2 storeys or > 8 m** (except residential buildings ≤ 3 storeys). That includes the 8-storey LOW design A, which as > 3 storeys needs **12 m** unless ข้อ 53 ("on a public way": façade > P/8 of the perimeter and within 20 m) is met. | [bylaw-2544.md → ข้อ 52](bylaw-2544.md); `00-rules-spec.md` §3.4 H8, §4 step 1. (`02-building-control-rules.md` §3 has the scope right.) |
| 3 | **Spec Z4:** planted area ≥ `0.5 · 0.04 · GFA`, i.e. half the **required** plan open space (04 §3). | Plan ข้อ ๑๗(๒): "ไม่น้อยกว่าร้อยละห้าสิบของ**พื้นที่ว่าง**" means 50% of "the open area". The word "required" doesn't appear. The base could be the open space actually provided, or the governing 30% of the plot (15% of the plot). The sentence also hangs grammatically off the subdivision proviso. | [plan-2556-y10.md → ข้อ ๑๗ final paragraph, Ambiguities 3 and 5](plan-2556-y10.md); `00-rules-spec.md` §3.1 Z4; `04-y10-deep-dive.md` §3 |
| 4 | **Spec B6, spec §6, research 02 §8.2:** parking = 1 per 120 m² of GFA **excluding parking**, and 1 per unit only for units ≥ 60 m². | Bylaw ข้อ 84(16): "1 per 120 m² of **พื้นที่อาคาร**" (defined floor area, ข้อ 5(62)), with **no parking exclusion**. The exclusion list in ข้อ 83 deliberately omits (16). ข้อ 84(3) says "1 per unit" with no 60 m² limit; that limit appears only in the ข้อ 83(3) trigger. Both spec choices are the *less* conservative readings and aren't stated in the text. *(Spec B6 was revised during this translation, at 06:12. It now exposes both inputs as assumptions, but its defaults are still the less-conservative readings. The text favours total floor area and all units.)* | [bylaw-2544.md → ข้อ 83, ข้อ 84](bylaw-2544.md); `00-rules-spec.md` §3.2 B6, §6; `OPEN-QUESTIONS.md` R8 |
| 5 | **Research 02 §9:** MR 55's "30% of the largest floor" "can bind for big floor plates", so R1 is a live conflict. | MR 55 ข้อ 33(1) does say "30/100 of the area of the largest single floor" for อาคารอยู่อาศัยรวม, with no size limit. But a floor can't exceed the plot, so **30% of the plot (bylaw ข้อ 52(1), MR 33 ข้อ 6(1)) is always at least as strict**. R1 is moot for the envelope. This is derived arithmetic, not text. | [MR55.md → ข้อ 33](MR55.md); [MR33.md → ข้อ 6](MR33.md); `02-building-control-rules.md` §9, §14.2; `OPEN-QUESTIONS.md` R1 |
| 6 | **OQ R16 and 04 §4:** on a planned-widening road, "every setback **and the sky plane**" is measured from the future line, for any building. | Plan ข้อ ๓๖ ¶ (last): the future right-of-way line is used "for building lines and the various distances under the building-control law". It sits inside the road test for **exception-gated uses**, so whether it reaches a pure condo is unclear. "Building lines and distances" is also the *chapter title* of MR 55 หมวด 4 and bylaw หมวด 5, both of which contain the sky plane. So the sky-plane half is probably fine. **The scope half is the open issue.** | [plan-2556-y10.md → ข้อ ๓๖, Ambiguity 4](plan-2556-y10.md); `OPEN-QUESTIONS.md` R16; `04-y10-deep-dive.md` §4 |
| 7 | **OQ R1 note:** plan ข้อ ๑๗(๒) means "**max(plan, building control) is confirmed**". | The text says the open-space *ratio* "must not be lower than the building-control minimum open space". It never says "the larger of the two". max() is the only workable reading, but it is an interpretation. | [plan-2556-y10.md → ข้อ ๑๗ final paragraph, Ambiguity 1](plan-2556-y10.md); `OPEN-QUESTIONS.md` R1 |
| 8 | **Research 02 §11:** EIA item 27 catches HR/ELB "used for retail/wholesale or private offices **of ≥ 10,000 m²**", plus 27.4 added in 2568. | The ASA sheet's size test for item 27 is **height ≥ 23 m OR ≥ 10,000 m²**, so any high-rise retail or office building is caught. The sheet shows only 27.1–27.3: it is undated and partial, and can't confirm the 2568 amendment or the base year (S5). | [EIA.md → Item 27](EIA.md); `02-building-control-rules.md` §11 |
| 9 | **04 §5, 01 §2.1:** plan ข้อ ๕๖ is a "green building (TREES/TGBI) +5–20%" bonus. | The text says **energy-conservation building (อาคารอนุรักษ์พลังงาน)** certified by the Thai Green Building **Foundation** (or another body the Board approves), levels 1–4. TREES isn't named, and the level mapping is our assumption. | [plan-2556-y10.md → ข้อ ๕๖](plan-2556-y10.md) |
| 10 | **04 §3, spec R2:** the plan "uses the building-control (MR 33) definition of floor area". | The plan defines neither พื้นที่อาคาร(รวม) nor ที่ว่าง, and names no law for them. That definition is our inference. | [plan-2556-y10.md → ข้อ ๔](plan-2556-y10.md) |
| 11 | **Spec H4** cites MR 33 **ข้อ 3** for "no podium overhang into the 6 m band"; **spec H2** treats the 12 m access strip as text-based no-build. | ข้อ 3 only requires a 6 m **uncovered traffic surface** "around the building". The no-overhang rule follows from **ข้อ 4** (outermost part ≥ 6 m from the boundary). ข้อ 2 says the 12 m strip "ต้องว่าง" (must be clear). It doesn't use the defined ที่ว่าง, and gives no height. | [MR33.md → ข้อ 2, ข้อ 3](MR33.md); `00-rules-spec.md` §3.4 |
| 12 | Minor, research 02: (a) bylaw ข้อ 50's covered-building list is "the same" as MR 55 ข้อ 41; (b) MR 55 ข้อ 5 applies the same corner rule as bylaw ข้อ 51; (c) MR 55 ข้อ 1 defines the HR/classification datum; (d) bylaw ELB has a "single floor" limb (spec C2); (e) parapets and lift overruns "do not count" for HR height; (f) fuel/gas exceptions in ย.10 (04 §2). | (a) The lists differ: MR 55 adds row houses and drops large buildings, and the bylaw adds row houses, factories and sign structures. (b) MR 55 ข้อ 5 covers fences and walls only. (c) MR 55 defines only "large building". HR/ELB come from MR 33. (d) The bylaw's ELB has no single-floor limb (MR 33's does). (e) The text is silent; this is an inference. (f) LPG filling stations get no exception. | [MR55.md](MR55.md) summary; [bylaw-2544.md](bylaw-2544.md) summary; [MR33.md → ข้อ 1](MR33.md); [plan-2556-y10.md](plan-2556-y10.md) summary |

**Also missing from the spec (not a contradiction):**
- the bylaw ข้อ 51 corner chamfer (no fence or building part inside a ≥ 4 m cut on 3–8 m road corners);
- bylaw ข้อ 49 ¶2 (an 80 m road within 100 m governs the sky plane);
- MR 33 ข้อ 3's fire road must be a *traffic surface*, which competes with the plan's ≥ 50% permeable planted open space.

## Confirmed by the text (selected)

- C1: 23.00 m, ground → roof-deck floor.
- C2: 10,000 m².
- C3: > 2,000 m², or ≥ 15 m and > 1,000 m².
- H1: 12 m frontage, 10 m / 18 m right-of-way, 30,000 m².
- H3: 6 m above and below ground.
- H5: FAR 10.
- H6/B3: 30% **of the plot** (MR 33 ข้อ 6(1), bylaw ข้อ 52(1)).
- H7: no dwellings below ground.
- B1: the setback table.
- B2: 2 × the distance to the far road line, where "road line" = road boundary + walkway per bylaw ข้อ 5(44), so `W` = full right-of-way.
- B4: open-space definition.
- B5: canal setbacks.
- L2: 1 m / 2 m.
- Z1: FAR 8.
- Z3: OSR 4%.
- Z5: condos aren't banned in ย.10.
- Z6: thresholds.
- The plan ข้อ ๓๖ table and ข้อ ๓๗ platform datum.
- The bonus amounts and the 20% cap.
- R4 is supported: ข้อ ๕๓–๕๔ are for public buildings, and the bylaw's public-building definition (ข้อ 5(109)) doesn't list condos.
- B7: 80 units / 4,000 m².
- MR 61: all spacing figures.

## Top ambiguities to read yourself

1. **LOW neighbour offset, stepped or whole building:** [bylaw-2544.md → ข้อ 54, Ambiguity 1](bylaw-2544.md) together with [MR55.md → ข้อ 50, Ambiguity 1](MR55.md).
2. **Planted-area base:** [plan-2556-y10.md → ข้อ ๑๗ final paragraph, Ambiguities 3 and 5](plan-2556-y10.md).
3. **Front open space scope and "on a public way":** [bylaw-2544.md → ข้อ 52, Ambiguities 3–4](bylaw-2544.md) and [→ ข้อ 53](bylaw-2544.md). This decides whether a set-back tower, or the LOW block, loses a 12 m zone.
4. **Parking base (GFA with or without parking; all units or ≥ 60 m²):** [bylaw-2544.md → ข้อ 84, Ambiguities 1–2](bylaw-2544.md).
5. **Sky plane, which road and which datum:** [bylaw-2544.md → ข้อ 49, Ambiguity 1](bylaw-2544.md) ("nearest to *the building*") and [MR55.md → ข้อ 44](MR55.md) (road **or** ground level).

Also worth a look: [plan-2556-y10.md → ข้อ ๓๖, Ambiguity 4](plan-2556-y10.md) (R16 scope); [MR33.md → ข้อ 1, Ambiguity 1](MR33.md) (a non-accessible flat roof has no defined HR datum); [EIA.md → Item 31, Ambiguity 1](EIA.md) ("พื้นที่ใช้สอย" ≠ GFA).

## Files

| File | Source PDF | Clauses |
|---|---|---|
| [MR33.md](MR33.md) | `02-building-control/MR33-highrise-consolidated-upd69.pdf` | ข้อ 1 definitions; ข้อ 2–8 |
| [bylaw-2544.md](bylaw-2544.md) | `02-building-control/bangkok-bylaw-2544-ASA.pdf` | ข้อ 5 definitions; 49–55; 83–86 (+88) |
| [MR55.md](MR55.md) | `02-building-control/MR55-consolidated.pdf` (**transcribed from images**) | ข้อ 1 definitions; 5; 33 (+35); 41; 42; 44; 45; 46; 50 |
| [plan-2556-y10.md](plan-2556-y10.md) | `01-plan-2013/plan-2556-ministerial-regulation-gazette.pdf` (+ erratum p. 82) | ข้อ ๑, ๔; ๑๗ (ย.10, banned-use list summarised); ๓๖–๓๗; ๕๑–๕๗ |
| [EIA.md](EIA.md) | `04-other/EIA-thresholds-summary-ASA.pdf` | items 31, 27 |
| [MR61.md](MR61.md) | `02-building-control/MR61-building-spacing.pdf` | replacement MR 55 ข้อ 48 |

**Caveats:**
- The sources are consolidated or re-typeset copies (ASA, yotathai), except the plan, which is a Gazette scan with a text layer.
- Where a clause matters in a dispute, check it against the Royal Gazette original.
- Coordinator notes added to `plan-2556-y10.md` are marked *(added by the coordinating translator)*.
