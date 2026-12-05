Absolutely. Let's treat `OPEN-QUESTIONS.md` as an active investigation log, not just a list of caveats. We'll close each item with:

1. **Evidence:** the exact legal clause, official map, dataset, or technical source.
2. **Interpretation:** what the evidence means for a Bangkok condo.
3. **Implementation decision:** the precise rule or geometry operation.
4. **Confidence:** verified, strongly supported, or still requires confirmation from BMA / a Thai architect.
5. **File update:** the proposed replacement text and status for the relevant `R`, `S`, or `P` item.

I'll start with the regulatory questions that can change the generated building envelope or floor-area economics. A few important findings already emerged.

## **First findings: R1, R2, R4 and R14**

### **R1 — 30% of plot vs 30% of largest floor**



Interpretation resolved

&#x20;Final Gazette cross-check still pending under S1



These are **not competing interpretations of one rule**. They are separate requirements:

| Regulation                       | Requirement                                                      |
| -------------------------------- | ---------------------------------------------------------------- |
| Bangkok Bylaw 2544, clause 52(1) | Residential buildings: open space ≥30% of plot area              |
| MR 33, clause 6(1)               | High-rise / extra-large residential buildings: ≥30% of plot area |
| MR 55, clause 33(1)              | Residential buildings: ≥30% of the largest floor plate           |

The text of the Bangkok bylaw and MR 33 supports the plot-area requirement; MR 55 separately specifies the largest-floor-area requirement.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://lawplayer.com\&sz=32)

LawPlayer+2



**Decision:** implement both tests, not an either/or choice:

\\[ A\_{\text{open}}\geq \max(0.30A\_{\text{plot}},\ 0.30A\_{\text{largest floor}}) \\]

For a building contained within its plot, the 30%-of-plot requirement will normally dominate. Keep the two legal checks separately visible in the compliance report, even though one will usually be redundant mathematically.

Also, don't confuse this percentage requirement with the separate front-open-space requirement in clause 52(6).

**Proposed change to&#x20;**`OPEN-QUESTIONS.md`**:** mark R1 resolved, with the interpretation above and a reference to S1 for final Gazette verification.

### **R2 — Does parking count toward FAR?**

Strong interpretation; confirm with BMA

The 2013 plan defines FAR using the total floor area of all floors of all buildings divided by the land area. It does not provide a general parking-floor exclusion in that definition.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.bsa.or.th\&sz=32)

bsa.or.th+1



There *is* a specific parking-related exemption in clause 54: additional parking provided for public use, in the qualifying public-building and station-area circumstances, can be excluded from FAR and OSR calculations. That is not a general exemption for ordinary resident parking in a condominium.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.bsa.or.th\&sz=32)

bsa.or.th



The Building Control definition of building area also includes floors that people can use; it expressly includes balconies and verandas, while excluding roof decks and external stairs.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.bsa.or.th\&sz=32)

bsa.or.th



**Decision for the engine:**

- Ordinary resident parking: count toward FAR by default.
- Basement parking: count toward FAR by default; basement location does not itself establish an exemption.
- Additional qualifying public parking: implement as a separate, eligibility-gated exemption.
- Do not silently subtract parking area from GFA.

I would keep a configuration flag for the parking interpretation during development, but default it to `counts_toward_far = true`. The important caveat is that the general rule is supported by the plan's broad definition and the narrow express exemption, rather than by a sentence saying "all condominium parking counts."

**Proposed change:** R2 becomes *provisionally resolved*, with a BMA confirmation note. This is too consequential to bury in a generic assumption.

### **R4 — Is a condominium a public building for FAR bonuses?**



Interpretation resolved

&#x20;Final Gazette cross-check still pending under S1



The Building Control definitions distinguish a public building from a multi-family residential building. A condominium is an *อาคารอยู่อาศัยรวม* — a building or part of a building used as a residence for multiple families in separate units. A public building is defined around general public gathering and public/commercial functions. A residential condominium does not become a public building just because it has a lobby, gym, pool, or shared amenities.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.bsa.or.th\&sz=32)

bsa.or.th



The 2013 plan's bonus provisions distinguish the eligible categories:

| Plan clause | Bonus mechanism                                     | Condo eligibility                     |
| ----------- | --------------------------------------------------- | ------------------------------------- |
| 52          | Affordable housing / housing for existing residents | Yes, if the conditions are met        |
| 53          | Public open space / park provision                  | Not through the public-building route |
| 54          | Additional parking for public use                   | Not through the public-building route |
| 55          | Rainwater retention                                 | Yes                                   |
| 56          | Energy-efficient building                           | Yes                                   |

The plan's provisions and their eligibility language support this distinction.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.bsa.or.th\&sz=32)

bsa.or.th+1



**Decision:** your existing R4 assumption is directionally correct. A condo can pursue the residential affordable-housing bonus, rainwater-retention bonus and energy-efficiency bonus, subject to their individual requirements and the combined 20% cap. It should not claim the public-building bonuses merely because it provides public open space or parking.

**Proposed change:** mark R4 resolved and record the eligible clauses explicitly, rather than just saying "not a public building."

### **R14 — Bangkok's front open-space rule**

Logic corrected; geometry still needs careful implementation

I found an important logic issue in the current rules spec.

The actual test for a building to qualify as being on a public way under clause 53 is:

1. Its side adjoining the public way is **longer than one-eighth of the building's external perimeter**; and
2. That side is **no more than 20 m from the public way**.

Both conditions must be true.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://lawplayer.com\&sz=32)

LawPlayer



For buildings covered by clause 52(6), the front open-space requirement is:

- At least 6 m for the applicable lower-height cases.
- At least 12 m for buildings above three storeys.
- Continuous for at least one-sixth of the building's external perimeter.
- The required space may include connected side open space.
- It must connect to a public way through an internal road at least 6 m wide.
- If that road passes underneath the building, the clear height must be at least 5 m.&#x20;

  [image](https://www.google.com/s2/favicons?domain=https://lawplayer.com\&sz=32)

  LawPlayer+1



For your condo designs, which are more than three storeys, the 12 m requirement is the relevant one.

**The bug:** the current `00-rules-spec.md` row says, in effect, "if not on the public way (frontage > P/8 and within 20 m)." But the parenthetical describes the condition for being *on* the public way. The boolean is inverted.&#x20;

00-rules-spec.md



The correct logic is:

```
const isOnPublicWay =
  frontageLength > buildingPerimeter / 8 &&
  distanceToPublicWay <= 20;

const requiresFrontOpenSpace =
  !isOnPublicWay &&
  buildingStoreys > 3;
```

**Geometry implication:** don't simply subtract a 12 m strip from the whole front of the plot. The regulation describes a connected open-space area with a perimeter-length requirement. The solver should find or validate a qualifying open-space region adjacent to the front, potentially incorporating connected side space, and ensure a 6 m internal-road connection. This is a layout constraint, not just a uniform plot setback.

I'd change R14's working assumption to this logic, while keeping the precise geometry interpretation open for professional confirmation.

## **What I would change in the implementation now**

| Item | Recommended implementation                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------- |
| R1   | Two independent open-space checks; plot-based 30% normally binds                                        |
| R2   | Parking counts toward FAR by default; narrow public-parking exemption separately modelled               |
| R4   | Condo excluded from public-building bonuses; allow qualifying residential, retention and energy bonuses |
| R14  | Fix the inverted public-way condition; model connected front open space rather than a blanket setback   |

One more consequence: your current envelope formula uses:

\\[ A\_{\text{open}}\geq\max(0.30A\_{\text{plot}},0.04GFA) \\]

That remains a sensible combined area check for the ย.10 design, but it must be accompanied by the **spatial** front-open-space constraint when R14 applies. Passing the area calculation alone is not enough.&#x20;

00-rules-spec.md

Let's close R5 and R6. There's a useful correction here: the road used to calculate the sky plane is not necessarily the road the plot uses for frontage or fire-truck access. These need to be separate concepts in the model.
R5 — Height datum: 23 m classification vs sky-plane height
Core interpretation resolved
Your research correctly identifies two different height measurements. The legal text supports that distinction. 

infocenter.oic.go.th+1

1. High-rise classification: H_slab
Under MR 33, the high-rise threshold is 23.00 m or more. The measurement is:
- Start: construction ground level.
- End: roof-deck floor slab.
- For a gable or hip-roof building: top of the wall of the highest storey.
Therefore:
\[
H_{\text{slab}} =
Z_{\text{roof slab}}-Z_{\text{construction ground}}
\]

A building at exactly 23.00 m is a high-rise. A building at 22.99 m is not classified as one by this threshold alone.
2. Sky-plane height: H_top
MR 55 clause 44 measures the building's height from road level or construction ground level to the highest part of the building. For a gable or hip roof, it uses the top wall of the highest storey. 

infocenter.oic.go.th+1

For implementation, use:
\[
H_{\text{top}} =
Z_{\text{highest regulated building point}}-Z_{\text{applicable ground datum}}
\]

The highest point and the classification roof slab are not interchangeable.

One nuance: MR 55's text contains an exception for certain other structures constructed on a roof that themselves qualify as buildings under the Building Control Act. So don't hard-code the blanket assumption that every rooftop structure is always included or always excluded. For v1, conservatively include parapets and rooftop structures in the visual height envelope, and flag qualifying separate rooftop structures for legal review.
3. What this means for your 3D model
Store these separately:
Field	Meaning	Used by
constructionGroundElevation	Surveyed construction-ground datum	High-rise classification
roofSlabElevation	Top of roof-deck slab	High-rise classification
highestRegulatedPointElevation	Highest point counted under the applicable height rule	Sky plane and local height limits
frontRoadElevation	Elevation of the governing road	Sky-plane datum
H_slab	Roof slab minus construction ground	23 m threshold
H_top	Highest regulated point minus applicable ground datum	Sky-plane test

Important: don't assume road level and site ground level are identical. Your research itself notes that differences of 0.5–1.5 m may matter near a threshold. For the demo, you can assume a flat, common datum, but expose that as an assumption.
Suggested implementation
type BuildingHeightMetrics = {
  constructionGroundElevation: number;
  roofSlabElevation: number;
  highestRegulatedPointElevation: number;
  frontRoadElevation: number;
};

function classifyBuilding(h: BuildingHeightMetrics, gfa: number) {
  const hSlab =
    h.roofSlabElevation - h.constructionGroundElevation;

  const isHighRise = hSlab >= 23.0;
  const isExtraLarge = gfa >= 10_000;

  return {
    hSlab,
    isHighRise,
    isExtraLarge,
    highRegime: isHighRise || isExtraLarge,
  };
}


The last line matters: the HIGH regime is activated by either high-rise classification or extra-large-building classification, not only when both are true. Your rules spec should preserve that distinction. 
00-rules-spec.md


R6 — Which road governs the sky plane?

Main selection rules verified
 Complex road topology still needs explicit fallback handling
The relevant provisions are:
- Bangkok Bylaw 2544, clause 49.
- MR 55, clauses 44, 45 and 46.
I found the Thai text of these clauses in a consolidated regulation copy, and the BMA's own building-control checklist explicitly asks applicants to provide the distance to the opposite side of the road under clause 44. 

infocenter.oic.go.th+2

1. Normal case: nearest public road
The general rule is:
At any point on the building, height cannot exceed twice the perpendicular horizontal distance to the opposite boundary of the nearest public road.

The important words are public road and opposite boundary.

For a straight road, your existing formula is a useful simplification:
\[
H_{\max}(p)=2(W+d(p))
\]

Where:
- \(W\) = road right-of-way width.
- \(d(p)\) = distance from the point to the near road boundary.
But this is only a convenient formula for a suitably aligned road and site. The underlying geometric rule is based on the perpendicular distance to the far-side road boundary.








rachayawatt.com


2. Two unequal parallel roads: MR 55 clause 45
If:
- Two public roads of unequal widths flank the same building;
- The distance between the roads is no more than 60 m; and
- The building's width along the wider road is no more than 60 m;
Then the wider road governs the sky-plane calculation.

This is not simply "pick whichever road is closest to each vertex." It is a specific exception with conditions. 

infocenter.oic.go.th+1

3. Corner plot with unequal roads: MR 55 clause 46
For a building located at the corner of two public roads of unequal widths, the wider road governs.

The building's length along the narrower road must not exceed 60 m. For shophouses, the limit is 15 m. 

infocenter.oic.go.th+1

4. Bangkok's special wide-road provision
Bangkok Bylaw clause 49 adds a useful exception:

If a building is:
- Beside, or within 100 m of, a public road at least 80 m wide; and
- Has an access route to that road at least 12 m wide;
Then the widest qualifying public road is used as the basis for the height calculation. 

LawPlayer+1

This is particularly important for plots that are technically on narrow sois but have qualifying access to a major road.
5. What about private roads?
A private access road does not automatically become the governing public road for clause 44.

For your tool:
- Use the public road for the sky-plane calculation.
- Use the actual access route separately for access compliance.
- Do not use a private soi as the governing public road unless its legal/public status is established.
The definition of public road in MR 55 is broad: a road opened or permitted for public travel, whether or not a fee is charged. So legal status cannot always be inferred just from its appearance on a map. 

infocenter.oic.go.th

Recommended road-selection logic
I'd replace the current "user picks one frontage edge" approach with this:
function selectSkyPlaneRoad(building, publicRoads) {
  const candidates = publicRoads.filter(r => r.publicStatus === "verified");

  // Bangkok Bylaw 2544, clause 49: qualifying 80 m road
  const wideRoads = candidates.filter(r =>
    r.rowWidth >= 80 &&
    distance(building, r) <= 100 &&
    accessWidth(building, r) >= 12
  );

  if (wideRoads.length > 0) {
    return widestRoad(wideRoads);
  }

  // MR 55 clauses 45–46:
  // Apply the wider-road rule only when the respective
  // parallel-road or corner-road conditions are satisfied.
  const specialCase = findQualifyingUnequalRoadCase(
    building,
    candidates
  );

  if (specialCase?.ambiguous) {
    return { status: "REVIEW_REQUIRED" };
  }

  if (specialCase?.qualifies) {
    return specialCase.widerRoad;
  }

  // Ordinary case: nearest public road to the building.
  return nearestPublicRoad(building, candidates);
}


Once the governing road is selected, calculate the sky-plane limit against its opposite road boundary:
function maxSkyPlaneHeight(point, farRoadBoundary) {
  const distance = perpendicularDistance(
    point,
    farRoadBoundary
  );

  return 2 * distance;
}


This uses the real perpendicular distance rather than assuming every road is straight and perfectly aligned with the plot.

One important safeguard: if a building is near multiple roads and the applicable rule cannot be unambiguously selected, show a review warning. Don't silently pick the most favourable road or apply a different road to each vertex. The statutory wording selects a road for the building, not an arbitrary road independently for every mesh vertex.
What changes in your project
Existing design	Replace with
User selects governing road	Automatically identify governing public road
One frontage edge controls all rules	Separate zoning frontage, HR access frontage and sky-plane road
W + d for all geometry	Perpendicular distance to far-side road boundary
Corner relief excluded	Implement MR 55 clauses 45–46
Wide-road exception	Implement Bangkok clause 49's 80 m / 100 m / 12 m conditions
Road width treated as known	Store estimated vs verified ROW width and confidence

There is also a data dependency: your OSM road-width estimate is not a legally verified right-of-way width. The tool must show that distinction, especially around the 80 m, 12 m, 10 m and 18 m thresholds. 
03-site-data-and-stack.md

Updated investigation log
Item	New status	Decision
R5	Resolved	Separate H_slab and H_top; preserve the distinct datums
R6	Rules resolved	Automatic road selection, with explicit special cases and a review fallback
S1	Open	Final Gazette cross-check still outstanding

I'd amend 00-rules-spec.md so B2 no longer describes the sky plane as a simple universally applicable W + d expression. The simplified expression can remain as an optimisation for straight, aligned roads.
## **R7 — Fire road and 12 m access corridor**

**The research supports a conservative v1 implementation, but not every geometric detail is legally settled.**

### **What the text establishes**

- **Fire road:** an HR/ELB must have a traffic surface at least **6 m wide**, unroofed, all around the building (MR 33, clause 3).
- **Boundary clearance:** the building's outermost extent must be at least **6 m from neighbouring land and public roads**, above and below ground; foundations are exempt (MR 33, clause 4).
- **Access corridor:** the road-side land must provide a **12 m-wide clear route continuously from the public-road frontage to the building site**, so fire trucks can enter and leave (MR 33, clause 2).
- The rule text does **not** give a numerical minimum clear height for that 12 m corridor. The separate Bangkok front-open-space rule does specify **5 m** where an internal road passes under a building, but that is not automatically the same legal requirement as the MR 33 access corridor.&#x20;

  02-building-control-rules.md



### **Implementation decision**

For the prototype, keep the 6 m fire-road ring completely open to the sky. Don't allow podiums, balconies, canopies or other projections above it. This is conservative: the source itself flags high cantilevers as unresolved.

For the 12 m access corridor, model a continuous, ground-level, 12 m-wide no-build route from the qualifying frontage to the building. Treat it as clear at all levels for v1, but label that as a conservative assumption rather than a confirmed statutory upper-floor prohibition.

**Don't encode a 5 m clearance as a definitive MR 33 rule.** You can show 5 m as a separate check only where the Bangkok bylaw's under-building internal-road condition applies.

### **What remains unresolved**

The exact meaning of “unroofed” for high cantilevers, and whether upper floors may overhang the access corridor, still need legal interpretation. Don't quietly turn either into a confirmed rule.



V1 decision

**R7 can be closed operationally**, with conservative geometry and explicit caveats.



## **R8 — Parking ratio and the 120 m² denominator**

This one needs a correction to the current rules spec. The official Bangkok bylaw text exposes an ambiguity that the existing implementation has glossed over.

### **What the bylaw actually says**

| Provision     | Text-supported requirement                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| Clause 83(3)  | A condominium with units of at least 60 m² is a category required to provide parking                        |
| Clause 83(16) | Large buildings are independently required to provide parking                                               |
| Clause 84(3)  | A condominium/residential collective building: **1 space per unit**                                         |
| Clause 84(16) | A large building: **1 space per 120 m²**, or the sum of its use-specific requirements, whichever is greater |
| Clause 85     | Compare the applicable totals; round fractional spaces up for each use                                      |

The important distinction: the **60 m² threshold appears in the trigger in clause 83(3)**. Clause 84(3)'s ratio itself says one space per condominium unit; it does not repeat the 60 m² qualification. A large building is also independently captured by clause 83(16).&#x20;

[image](https://www.google.com/s2/favicons?domain=https://webportal.bangkok.go.th\&sz=32)

webportal.bangkok.go.th



### **The two ambiguities to preserve**

**1. Do smaller units count in the one-space-per-unit calculation?**

The source text supports one space per unit under clause 84(3), but the interaction with the 60 m² trigger in clause 83(3), especially in a mixed-size development that is independently a large building, is not completely clear from the wording alone.

The existing assumption — count only units of at least 60 m² — is therefore not safe to present as settled law.

**2. Does the 120 m² denominator include parking floor area?**

The bylaw says “building floor area” but doesn't expressly say to exclude parking. Your research file already flags this uncertainty. The current spec's `GFA_excl_parking` silently chooses one interpretation.&#x20;

02-building-control-rules.md



### **Recommended implementation**

Don't choose one disputed interpretation and hide it. Show the alternatives in the parking checklist:

**Parking requirement — calculation scenarios**

Scenario A · Narrow interpretation

`N_condo = count(units ≥ 60 m²)`

Follows the clause 83(3) threshold as a limitation on the condo-unit count.

Scenario B · Conservative interpretation

`N_condo = total number of units`

Applies the unqualified one-space-per-unit wording in clause 84(3).

**Large-building calculation**

`N_floor = ceil(area_basis / 120)`

Compare with the applicable per-use total and use the greater result. Round each use up separately.

Expose the area basis as an assumption: total building floor area versus floor area excluding parking. Do not label either as definitively required by the text.

The bylaw also gives useful layout checks for the generated parking:

- Perpendicular stall: **2.4 × 5 m**, aisle at least **6 m**.
- 30°–60° stall: **2.4 × 5.5 m**, aisle at least **5.5 m**.
- Parallel or below 30°: **2.4 × 6 m**, aisle at least **3.5 m**.
- Vehicle entrance: **6 m** for two-way traffic, **3.5 m** for one-way.
- At 15 or more spaces, the entrance must connect to a public road at least 6 m wide that continues to a wider road.&#x20;

  [image](https://www.google.com/s2/favicons?domain=https://webportal.bangkok.go.th\&sz=32)

  webportal.bangkok.go.th



The often-used **25–35 m² per car** allowance includes aisles and ramps, but it is a planning estimate, not the statutory stall size. Don't use it as a legal pass/fail rule.

### **Suggested spec correction**

Replace the current B6 row with this logic:

```
type ParkingAssumptions = {
  condoUnitInterpretation: "units_ge_60" | "all_units";
  areaBasis: "total_building_gfa" | "gfa_excluding_parking";
};

function requiredParking(
  units: { area: number }[],
  areaBasisM2: number,
  assumptions: ParkingAssumptions,
) {
  const condoSpaces =
    assumptions.condoUnitInterpretation === "all_units"
      ? units.length
      : units.filter((u) => u.area >= 60).length;

  const floorAreaSpaces = Math.ceil(areaBasisM2 / 120);

  return {
    condoSpaces,
    floorAreaSpaces,
    required: Math.max(condoSpaces, floorAreaSpaces),
    reviewRequired: true,
  };
}
```

For mixed-use buildings, extend this to calculate the applicable requirement for each use, round each up, and compare the sum against the 1-per-120 m² requirement.

**Important:** `reviewRequired: true` is intentional. This is a decision-support tool, not a substitute for a parking calculation approved by Bangkok's building-control authority.



R7 closed for v1

R8 partially resolved



## **Update the investigation log**

| Question                         | Recommended status        | Decision                                                                         |
| -------------------------------- | ------------------------- | -------------------------------------------------------------------------------- |
| R7 — Fire road / access corridor | 🟢 Operationally resolved | 6 m unroofed ring; 12 m clear ground route; conservative assumptions disclosed   |
| R8 — Parking ratio               | 🟡 Partially resolved     | Implement both unit-count scenarios and expose the 120 m² denominator assumption |

One additional issue surfaced: your spec currently treats the 120 m² parking ratio as `GFA_excl_parking`. That is an assumption, not a sourced statutory exclusion. Remove that certainty from the checklist.

**Sources:** the consolidated MR 33 text, including clauses 2–4, is available through the [Building Safety Association's MR 33 text](https://www.bsa.or.th/%E0%B8%81%E0%B8%8E%E0%B8%AB%E0%B8%A1%E0%B8%B2%E0%B8%A2/%E0%B8%81%E0%B8%8E%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%A3%E0%B8%A7%E0%B8%87-%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B8%97%E0%B8%B5%E0%B9%88-33-%E0%B8%9E%E0%B8%A8-2535.html?utm_source=chatgpt.com). The [Bangkok Metropolitan Administration's Building Control Bylaw PDF](https://webportal.bangkok.go.th/public/user_files_editor/76/law/tk24.pdf?utm_source=chatgpt.com#page=27) is the primary source for the parking clauses.

Next, I'd investigate **R10 (15 m road-frontage restrictions)** and **R3 (mechanical floors and roof plant)**. R10 is particularly important because it can invalidate a site before the massing engine even starts.