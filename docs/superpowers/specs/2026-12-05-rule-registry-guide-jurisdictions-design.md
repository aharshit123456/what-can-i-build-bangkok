# Rule registry, identifier guide and jurisdiction layer: design

Date: 2026-12-05 · Status: for handover to the coding agent · App: `app/` (live at https://aharshit123456.github.io/what-can-i-build-bangkok/)
Hard deadline: **2026-12-06 23:55 UTC.** This spec covers **Phase 0** in full (§2–§9) and Phases 1–5 as a roadmap (§10). Phase 0 adds **no new legal coverage**: the app still assesses Bangkok, Plan 2556, zone ย.10, and only that.

Related: `docs/superpowers/specs/2026-12-05-design-library-editor-import-agent-design.md` (design library; its first-priority work is merged). See §9 for how the two specs are ordered.

## 1. Problem

**For users:** the checklist, rules table, map labels and inspector show codes (`Z4`, `B2`, `H4`, `L1`, `C2`, `R18`, `P1`, confidence `T/S/A`) with no key to what they mean. Several letters mean two things:

| Today | Also means | Where |
|---|---|---|
| `B1–B9` (building-control rules) | design **B** | cards, `sel=B` |
| `L1–L3` (low-rise rules) | preset family `L-…` | library |
| `H1–H7` (high-rise rules) | preset family `H-…` | library |
| `X-…` (lesson presets) | — | library |
| `A` (design) | confidence `A` = assumption | rules table |
| `R1–R27` (open questions) | look like rule ids, sit inside rule labels | labels, inspector |
| `P1` (floor inside the plot) | undocumented, and it is not a law | checklist |

**For scaling:** the prefixes follow **how Bangkok's laws are organised**, not what the rules mean:
- `Z` = the Bangkok plan;
- `B` = "building control, both regimes", which mixes the national MR 55 with the Bangkok bylaw (`B1` cites both; `B8` is Bangkok-only);
- `L`/`H` = the Thai 23 m / 10,000 m² classification.

The engine reads about 22 `Y10.*` constants in about 15 files, including `engine/check.ts`, `envelope.ts`, `limits.ts`, `designs.ts` and `design/presets.ts`. `rules/uses.ts` holds Bangkok use gates, parking bands and the Thai EIA screening (environmental impact assessment) as engine-facing functions. So "another zone" or "another city" currently means editing the engine.

## 2. Phase 0 goals and non-goals

**Goals:**
1. **Registries:**
   - *concepts*: jurisdiction-neutral meaning;
   - *instruments*: versioned legal documents;
   - *rule instances*: one clause applied to one concept, with applicability, parameters, sources and confidence;
   - *open questions*.
2. **A resolver** returns the active rule set for (jurisdiction, plan version, zone, building use). **The engine reads only the resolved rule set. No `Y10`, no `rules/uses`, no Bangkok import outside `src/jurisdictions/`.**
3. **A rule guide** in the app, generated from the registries. Every code shown in the UI becomes a chip that links to its guide entry.
4. **Identifier clean-up**, so that no letter means two things in the UI.
5. **Proof that the layer works:** a **fictional test jurisdiction ("Testland")**, used only in tests, runs the whole engine with different laws and no engine changes.
6. **Zero behaviour change for Bangkok:** the golden tests are byte-identical for `id`, `status`, `actual`, `limit` and every number.

**Non-goals:**
- No new zones, cities, overlays or rule values. No changes to rule wording in checklist labels, because they're in the golden test.
- No Mumbai or Bengaluru data, and no claims about their law in code or in the UI.
- No global building model beyond today's floors and bands, no constraint solver, no optimiser.
- No new runtime dependencies.

## 3. Data model (`app/src/regulation/`)

### 3.1 Concepts (`regulation/concepts.ts`)
A concept is what a rule **is about**, written so it's true in any city.

```ts
interface Concept {
  id: string;                 // dotted, lowercase, stable: 'envelope.sky_plane'
  name: string;               // 'Sky plane'
  plain: string;              // 1–2 sentences, no jargon: what it limits and why
  measure: string;            // how this app measures it, generically
  aka?: string[];             // other common names: FAR ↔ 'FSI (India)', 'plot ratio (UK, Singapore, Hong Kong)'
  diagram?: 'sky_plane' | 'setbacks' | 'far' | 'open_space' | 'fire_ring' | 'access_corridor'; // inline SVG, §6.3
  group: 'classification' | 'potential' | 'open_space' | 'setbacks' | 'envelope' | 'access' | 'parking' | 'use' | 'environment' | 'overlay' | 'geometry';
}
```
The `aka` field holds general terminology only, never a legal value for another city.

### 3.2 Instruments (`regulation/types.ts`; data under `jurisdictions/`)
```ts
interface Instrument {
  id: string;                 // 'th.mr33', 'th.mr55', 'th.bkk.bylaw2544', 'th.bkk.plan2556', 'th.bkk.plan-rev4', 'th.mnre.eia'
  name: string;               // English name
  nameLocal?: string;         // Thai name
  level: 'national' | 'state' | 'city' | 'plan' | 'overlay';
  territory: string;          // plain text, e.g. 'Bangkok planning area'; no geometry in Phase 0
  status: 'in_force' | 'draft' | 'repealed';
  effectiveFrom?: string;     // ISO date, ONLY if a research file states it, with that file cited in `evidence`
  effectiveTo?: string;
  documents: { label: string; path: string }[];  // repo paths under docs/ (PDFs, translations)
  evidence: string;           // where we read it: 'research/01 §1.1 [S1]'
}
```
`th.bkk.plan-rev4` is registered with `status: 'draft'` and **no rule instances**. It exists so the guide can say "a draft 4th revision exists, renumbers every zone and is not in force" (research/01 §1.2–1.3). That's the case for versioning, and Phase 2 builds on it.

### 3.3 Rule instances
```ts
type RuleKind = 'law' | 'assumption' | 'data_check' | 'flag';
interface RuleInstance {
  id: string;                 // '<instrument>/<key>', stable: 'th.bkk.plan2556/y10.far', 'th.mr33/fire_ring'
  code: string;               // display code, unique within a jurisdiction: 'Z1', 'H4', 'G1'
  concept: string;            // Concept.id
  kind: RuleKind;             // law = from a legal text; assumption = our modelling choice; data_check = sanity check of inputs/geometry; flag = noted, not evaluated
  title: string;              // 'Max FAR'
  sources: { instrument: string; clause: string }[]; // first = primary; [] only for assumption/data_check
  applies: {                  // all fields optional; absent = always
    classes?: ('low' | 'high')[];     // engine building classes (§4.2)
    uses?: BuildingUse[];
    zones?: string[];                  // plan zone codes this instance belongs to
  };
  value: string;              // human-readable value as encoded (today's RuleDef.value, unchanged)
  params?: Record<string, number | string | boolean>; // the numbers the engine reads (§4)
  plain: string;              // developer-facing, 1–3 sentences: what this means on this plot type
  how: string;                // how the app checks it (geometry/arithmetic), 1–2 sentences
  confidence: 'text' | 'secondary' | 'assumption'; // was T / S / A
  openQuestions?: string[];   // OpenQuestion ids
  coverage: 'modelled' | 'partial' | 'not_modelled'; // e.g. B9 'not_modelled', H2 'partial' (drawn only)
  note?: string;
}
```

### 3.4 Open questions (`regulation/openQuestions.ts`)
`{ id: 'R18', title, question, ourReading, status: 'open' | 'decided' | 'resolved', where: 'research/OPEN-QUESTIONS.md' }`. Write this by hand from `research/OPEN-QUESTIONS.md` (R1–R27), using one-line summaries; the file stays the source of record. The **ids stay `R…`** in the research docs. In the UI they're always shown as **"OQ R18"** (a chip style distinct from rule codes).

### 3.5 Jurisdictions and the resolver (`regulation/resolve.ts`)
```ts
interface ResolveInput { jurisdiction: string; plan?: string; zone: string | null; use: BuildingUse; date?: string }
interface RuleSet {
  jurisdiction: { id: string; name: string; planName: string; zone: string | null };
  coverage: 'researched' | 'not_covered';   // §6.4; 'not_covered' when the zone has no profile data
  instances: RuleInstance[];                 // active for this input, in display order
  byCode: Record<string, RuleInstance>;
  model: EngineModel;                        // §4: everything the engine reads
}
function resolveRuleSet(input: ResolveInput): RuleSet;
```
A jurisdiction profile is a **TypeScript module** (code, not JSON), because evaluators are code. It composes its instruments in order: national → city → plan zone → overlays. Each layer can add instances, or replace one by `id` (later layers win). The registry of available jurisdictions is `jurisdictions/index.ts`. The UI registry exposes **only** `th.bangkok`.

If the zone has no data (anything other than ย.10 today), the resolver still returns the ย.10 model, tagged `coverage: 'not_covered'`. That keeps today's "NOT ASSESSED, figures for illustration only" behaviour exactly, now as resolver output instead of a `verdict.ts` special case.

## 4. Engine contract: `EngineModel` (removing `Y10`)

### 4.1 What the engine is, honestly
The engine implements a **two-class envelope model**:
- a "low" class with a road setback, side setbacks and a height/area cap;
- a "high" class with a uniform boundary setback, a fire ring, an access gate and a corridor;
- both under an optional sky plane, with FAR/open-space/parking arithmetic on top.

Phase 0 **parameterises** this model. A city whose mechanics don't fit it (Mumbai's TDR, for example) will need **new evaluators or envelope strategies later** (§10). That is expected, and the spec doesn't claim otherwise.

### 4.2 `EngineModel`
```ts
interface EngineModel {
  classes: {
    // a building is 'high' if slab ≥ highRiseSlab or total floor area ≥ extraLargeArea (regimeOf today)
    highRiseSlab: number; extraLargeArea: number;
    labels: { low: string; high: string };            // 'Low-rise (< 23 m and < 10,000 m²)'
  };
  potential: (plotArea: number, opts: EngineOptions) => DevelopmentPotential; // §4.3
  caps: {                                              // extra floor-area caps by class
    low: { area?: { value: number; code: string; note: string } };   // C2
    high: { farCap?: { far: number; code: string }; largeArea?: { area: number; minRoad: number; code: string } }; // H5, H1 30,000/18 m
  };
  low: { roadSetback: (W: number) => { value: number; case: string; code: string }; side: { distance: number; code: string }; heightCap: { slab: number; code: string } };
  high: {
    boundary: { distance: number; code: string };      // H3
    fireRing: { width: number; code: string; paved: boolean } | null;   // H4
    corridor: { width: number; code: string } | null;  // H2 (drawn only)
    access: { minFrontage: number; minRoad: number; code: string };     // H1
  };
  skyPlane: { slope: number; code: string } | null;    // B2; null = no sky plane (Testland)
  openSpace: {
    ofFloorArea: { share: number; code: string };      // Z3
    ofPlot: { share: (use: BuildingUse) => number; code: string; altCode?: string }; // B3 (H6)
    planted: { share: number; code: string } | null;   // Z4
  };
  parking: {
    required: (args: ParkingArgs) => ParkingRequirement; // B6 (today's requiredStalls + perUseStalls)
    areaPerStall: number;                              // assumption (30 m²)
    code: string;
  };
  useGate: (use: BuildingUse, W: number, nearStation: boolean, unitSize: number) => UseGate; // Z5/Z6
  eia: (args: EiaArgs) => EiaResult;                   // B7
  frontOpenSpace: ((args: B8Args) => CheckRow) | null; // B8, a Bangkok-specific evaluator
  assumptions: { parapet: number; defaultUnitSize: number };
  rowCodes: Record<string, string>;                    // every other code the engine emits (O1, O2, G1, C1, H7…)
}
```
Rules for the migration:
- `computeSite`, `evaluateDesign`, the generators (`designA`/`designB`), presets, shapes, `limits.ts`, `explain.ts`, `verdict.ts`, the massing code, the exporters and the UI take the `RuleSet` (or its `model`) **as an argument**. They don't import it.
- `SiteInput` gains `rules: RuleSet`. `computeSite` stores it on `SiteResult.rules`, so everything downstream of `site` already has it.
- Bangkok's functions **move, unchanged**, into the Bangkok profile:
  - `b1Setback`;
  - `useGate`, `perUseStalls`, `eiaCheck` and the `USES` table;
  - the B8 evaluator;
  - the parking basis logic.
- `src/rules/` is deleted at the end. A temporary re-export shim is allowed during the migration, but none may remain at the end.
- Labels and limit strings stay **exactly** as they are (the golden tests compare them). Where a label embeds a number that now comes from the model (for example "≥ 10 m"), build it from the model so the string is identical for Bangkok.

### 4.3 `DevelopmentPotential` (replaces `gfaMaxPlan` and the cap logic in `regimeLimits`)
```ts
interface DevelopmentPotential {
  components: { code: string; label: string; areaM2: number; active: boolean; conditions: string[] }[]; // Z1 base, Z2 bonus
  baseM2: number; additionalM2: number; totalM2: number;   // total = base + active additional
  assumptions: string[];                                    // e.g. 'parking counts toward FAR (R2)'
}
```
For Bangkok: Z1 = 8 × plot area; Z2 = the bonus share (0 or 0.2) × that, active when `farBonus > 0`. `regimeLimits` then applies the class caps from `model.caps`. **The values must be identical to today's.**

The **rules panel** gets a "Development potential" block listing the components, which is the first place users see FAR as a sum of parts. Mumbai's "base FSI + premium FSI + TDR" would fit the same shape later; this is an output format, not a claim that the systems are equivalent.

### 4.4 `CheckRow` gains identity
`CheckRow` adds `ruleId: string` and `concept: string`. `id` stays the display **code** (for compatibility with the golden tests, CSV and onboarding). Every row the engine emits, including context rows (zone, road found) and P1, must resolve to a `RuleInstance` in the active set. A test enforces this (§8).

## 5. Bangkok profile (`app/src/jurisdictions/th/`)

```
jurisdictions/
  index.ts                         // available jurisdictions (UI: th.bangkok only)
  th/national/mr33.ts              // instrument + instances: C1, C2, H1–H7
  th/national/mr55.ts              // C3; co-source of B1, B2, L1
  th/national/eia.ts               // B7 (MNRE notifications)
  th/bangkok/bylaw2544.ts          // B1, B2, B3, B4, B5, B6, B8, B9, L1, L2
  th/bangkok/plan2556/plan.ts      // instrument; Z-instances common to the plan
  th/bangkok/plan2556/zones/y10.ts // ย.10 values: FAR 8, OSR 4%, planted 50%, use gates (Z1–Z6)
  th/bangkok/planRev4.ts           // draft instrument, no instances
  th/bangkok/overlays.ts           // O1, O2 (flags)
  th/bangkok/evaluators.ts         // b1 setback table, useGate, perUseStalls, eia, B8, uses table (moved, unchanged)
  th/bangkok/profile.ts            // composes the above → resolve() for 'th.bangkok'
  th/common.ts                     // assumptions (parapet 1.2 m, 30 m²/car, 45 m² unit, L3) and data checks (G1–G3)
  __test__/testland.ts             // fictional jurisdiction, imported by tests only (§7)
```

### 5.1 Mapping: every current code → registry

| Code | Concept | Kind | Primary source → also | Notes |
|---|---|---|---|---|
| C1 | `class.high_rise` | law | th.mr33 ข้อ 1 | OQ R5 |
| C2 | `class.extra_large` | law | th.mr33 ข้อ 1 | |
| C3 | `class.large` | law | th.mr55 ข้อ 1 | |
| Z1 | `potential.base` | law | th.bkk.plan2556 ข้อ 17 | ย.10 |
| Z2 | `potential.bonus` | law | plan2556 ข้อ 52, 55–57 | OQ R4 |
| Z3 | `open_space.ratio_of_floor_area` | law | plan2556 ข้อ 17 | OSR |
| Z4 | `open_space.planted_share` | law | plan2556 ข้อ 17(2) | OQ R18 |
| Z5 | `use.permitted` | law | plan2556 ข้อ 17 | |
| Z6 | `use.size_gate` | law | plan2556 ข้อ 17(8)–(10), 36, 37 | OQ R23, R24 |
| B1 | `setback.road` | law | bylaw2544 ข้อ 50 → mr55 ข้อ 41 | |
| B2 | `envelope.sky_plane` | law | bylaw2544 ข้อ 49 → mr55 ข้อ 44–46 | OQ R5, R6 |
| B3 | `open_space.share_of_plot` | law | bylaw2544 ข้อ 52 → mr33 ข้อ 6 | OQ R1. **H6 becomes an alias of B3**: one instance with both codes listed; the UI shows "B3 (= H6)" |
| B4 | `open_space.definition` | law | mr55; bylaw2544 ข้อ 5(36) | definition, no row |
| B5 | `setback.water` | law | mr55 ข้อ 42 | coverage `not_modelled`; OQ R12 |
| B6 | `parking.min_stalls` | law | bylaw2544 ข้อ 83–86 | OQ R2, R8, R21, R22 |
| B7 | `environment.impact_assessment` | law | th.mnre.eia item 27.2/30/31 | `flag` |
| B8 | `open_space.front_access` | law | bylaw2544 ข้อ 52(6), 53 | OQ R14 |
| B9 | `setback.corner_splay` | law | bylaw2544 ข้อ 51 | `not_modelled` |
| L1 | `setback.side_rear` | law | mr55 ข้อ 50 → bylaw2544 ข้อ 54 | class low; OQ R19 |
| L2 | `setback.side_rear` | law | bylaw2544 ข้อ 55 | class low |
| L3 | `setback.side_rear` | **assumption** | — | uniform 3 m (openings on every side) |
| H1 | `access.frontage_road` | law | mr33 ข้อ 2 (am. MR 50) | class high |
| H2 | `access.corridor` | law | mr33 ข้อ 2 ¶3 | `partial` (drawn only); OQ R7 |
| H3 | `setback.all_boundaries` | law | mr33 ข้อ 4 | class high |
| H4 | `fire.access_ring` | law | mr33 ข้อ 3, 4 | class high; OQ R7 |
| H5 | `potential.cap` | law | mr33 ข้อ 5 | OQ R13 |
| H7 | `use.below_ground` | law | mr33 ข้อ 7 | `flag` |
| O1 | `overlay.height` | flag | — | OQ R11 |
| O2 | `overlay.frontage_strip` | flag | — | OQ R10 |
| **G1** (was P1) | `geometry.inside_plot` | data_check | — | "geometry check, not a law" |
| **G2** (was the zone context row) | `geometry.zone_supported` | data_check | — | gives "NOT ASSESSED" |
| **G3** (was `B2r`) | `geometry.road_identified` | data_check | — | |
| — | assumptions: `assumption.parapet` (1.2 m, R5), `assumption.stall_area` (30 m²), `assumption.unit_size` (45 m²) | assumption | — | shown in the guide's "Our assumptions" section |

Before writing the mapping, the agent must **list every code the engine emits today**, by running the golden scenarios and all presets and collecting `CheckRow.id`. Anything not in this table gets an entry, or is raised in NOTES.md. Renaming P1 → G1 and B2r → G3 is the **only** allowed golden-test change: update the golden file in one commit that contains only the rename, so the zero-diff test runs on everything else.

### 5.2 Text content
`plain` and `how` for every instance and concept are written from `research/00-rules-spec.md`, `research/02`, `research/04`, `docs/translations/*.md`, `app/NOTES.md` and today's `RuleDef.value/note`. **Don't add legal content that isn't in those files.** Where a plain-language sentence simplifies, keep the precise text in `value`. Audience: a property developer who knows FAR but not Thai law; keep each to 3 sentences, using "you" and "your building".

## 6. The rule guide (UI)

### 6.1 Chips everywhere
Add a `RuleChip` component (`code`, optional `ruleId`): monospace code, coloured by concept group, and a **hover/focus card** with the title, the `plain` line, this plot's value, confidence and the primary source. **Click** opens the guide at that entry. It's keyboard-accessible (focusable, Enter opens, Esc closes) and the cards work on touch (tap shows the card, a second tap opens the entry).

Replace bare codes with chips in:
- the checklist rows (and the "binding" marker);
- the rules table (`Panel.tsx` around line 320);
- the Z4 inspector (including "OQ R18");
- the design cards' headlines;
- the 3D labels' panel equivalents;
- the legend's rule colours.

3D labels on the map stay plain text.

### 6.2 The guide drawer
A right-side drawer (over the panel; full-screen on phones), opened from the chips, from a **"Rule guide"** button in the panel header, and from the onboarding help menu. It has a search box (code, title, concept, `aka`, clause) and three tabs:

1. **Concepts** (default), grouped by `Concept.group`. Each concept shows its plain meaning, an optional diagram, `aka`, and "**Here (Bangkok · Plan 2556 · ย.10):**" followed by the instances that implement it, as cards.
2. **Laws.** The instruments, ordered national → city → plan → overlay, each showing status, territory, its documents (links to the repo files on GitHub) and its clauses → instances. The draft 4th revision shows as "Draft, not in force: renumbers every zone; not used."
3. **A–Z.** Every code (rule instances, G-checks, open questions as "OQ R…", the confidence words) in one list. This is the "what does this identifier identify" index.

**Instance card**, in this order:
- code chip and title;
- plain;
- value here: from `params`, with the plot's computed number where there is one (for example "Z1: 8 × 2,000 m² = 16,000 m²");
- how we check it;
- confidence, in words;
- source(s) (instrument + clause, links);
- open questions (chips that expand to `question` and `ourReading`);
- coverage (`modelled` / `partial` / `not modelled`);
- where you see it: map colour from `RULE_COLORS`, checklist.

**"How to read the codes"** box at the top of the A–Z tab:

| Code | Meaning |
|---|---|
| C | building classification |
| Z | this zone's plan |
| B | Bangkok building rules for every size |
| L | low-rise only |
| H | high-rise only |
| O | overlays |
| G | geometry and data checks (not laws) |
| OQ | open questions |

Followed by: "Codes are this app's shorthand for Bangkok; the law uses clause numbers, shown on every card."

### 6.3 Diagrams
Six small inline SVGs (no dependency, about 40 lines each, themed with the app's CSS variables):
- `sky_plane`: a section showing the road width W, the 2:1 line from the far edge of the road, and the building under it;
- `setbacks`: a plan showing the road setback and the side setbacks;
- `far`: the plot area beside stacked floors;
- `open_space`: open ground versus footprint, with the planted share;
- `fire_ring`: a plan with a 6 m ring around the footprint;
- `access_corridor`: a 12 m strip from the road to the building.

They're schematic, without numbers; the numbers live in the card.

### 6.4 Coverage badge
The panel header shows the jurisdiction line from the `RuleSet`: "**Bangkok · Comprehensive Plan 2556 · ย.10 · researched from primary texts**". When `coverage: 'not_covered'`, it shows "**Zone ย.X: not covered**: rules for illustration only", which matches today's verdict wording. Remove "v0.1 learning tool". Keep the footer "Concept-stage check, not a permit review."

## 7. Identifier clean-up (no letter means two things)

| Today | Becomes | Compatibility |
|---|---|---|
| Confidence `T / S / A` | Words: "legal text", "secondary source", "our assumption" (and an icon) | — |
| Open questions `R18` shown in labels | Chip "OQ R18" | Research docs keep `R18`; **checklist label strings stay as they are** (golden); the chip is rendered next to the label |
| `P1`, zone row, `B2r` | `G1`, `G2`, `G3` | One golden rename commit (§5.1) |
| Preset ids `L-…`, `H-…`, `X-…` | `low-…`, `tower-…`, `mistake-…` (e.g. `L-courtyard` → `low-courtyard`) | `share.ts` and My designs accept the old ids as aliases; old share links keep working (test) |
| Designs "A" / "B" in the UI | Shown by preset **name**; "A"/"B" no longer printed as headings | `sel=A`/`sel=B` and the onboarding's `select('A'/'B')` keep working (aliases) |
| `H6` | Alias of `B3` (one instance) | — |

## 8. Proof and tests

1. **Golden zero-diff:** the existing `engine/golden.test.ts` and `__golden__` snapshots pass unchanged after the migration, apart from the single rename commit. Extend the golden test to also snapshot `SiteResult` (envelope limits, b1, gfaMaxPlan → `potential.totalM2`, regime limits, footprint areas, sky plane) for the same scenarios, **before** starting the migration.
2. **Boundary test** (`regulation/boundary.test.ts`): scan `src/**` (excluding `jurisdictions/` and `*.test.ts`) and fail if any file imports `jurisdictions/th`, `rules/y10` or `rules/uses`, or contains `Y10.` or the Thai zone literal `ย.10`. The UI gets zone strings from the `RuleSet`.
3. **Registry integrity:**
   - every concept, instrument, instance and open question referenced exists;
   - codes are unique per jurisdiction (an alias counts as the same instance);
   - every instance has non-empty `plain` and `how`;
   - `kind: 'law'` ⇒ `sources.length ≥ 1`;
   - every code emitted by `evaluateDesign` / `computeSite` / `verdict` across the golden scenarios, all presets and all six uses resolves to an active instance (`ruleId`, `concept` set).
4. **Testland** (`jurisdictions/__test__/testland.ts`, used only by `regulation/testland.test.ts`). The values are fictional and chosen to be visibly different:
   - FAR 5 with no bonus;
   - high-rise at 30 m or 15,000 m²;
   - road setback 5 m flat;
   - side setback 4 m;
   - high boundary 8 m;
   - no fire ring and no corridor;
   - **no sky plane**;
   - open space 20% of the plot, no planted rule;
   - parking 1 per 100 m²;
   - no use gates, no EIA, no B8.

   Codes `T1…`. Concepts reuse the shared registry. Assertions:
   - `computeSite` and the presets run, with the default plot and fuzz plots (`FUZZ_N=20`);
   - the potential total = 5 × plot area;
   - the low envelope's height = the 30 m slab cap (no sky-plane trim);
   - setbacks measured on the envelope equal 5 m / 4 m / 8 m within 1 cm;
   - every emitted code starts with `T` or `G`;
   - **no file outside `jurisdictions/` changed to make Testland pass.** This is the milestone.
5. **Guide model** (pure functions, `guide/model.test.ts`): every instance appears in A–Z; search finds by code, by clause ("ข้อ 49") and by `aka` ("FSI"); the computed "value here" for Z1, B1 and H3 matches the site.
6. **Break-it scenarios** (`scripts/breakit.mjs`): hover a checklist chip → card visible; click → guide open at that entry; search "sky"; open Laws → draft rev4 marked "not in force"; a plot in another zone → badge "not covered"; old share link `sel=L-courtyard` still selects it.

## 9. Order, size and cut lines

Do this **after** the design-library spec's first-priority work (already merged), and in two parts:

| Part | Scope | Size | Order relative to the design-library spec (§9 there) |
|---|---|---|---|
| **A** | Registries (§3.1–3.4) with Bangkok content; `RuleChip`; guide drawer; diagrams; identifier clean-up (§7); coverage badge. The registries are built **alongside** the current code: chips look up codes, and the engine isn't touched yet | 4–5 h | **Before** the guided editor. User-visible; low risk |
| **B** | Resolver, `EngineModel`, migration away from `Y10`/`rules`, `DevelopmentPotential`, `CheckRow.ruleId`, boundary test, Testland | 4–6 h | **After** the guided editor, and only if ≥ 10 h remain before the deadline when it starts. Work on a branch; merge only when golden zero-diff and Testland are green |

**Cut lines:**
- If Part B isn't green by **2026-12-06 18:00 UTC**, leave it on its branch unmerged. Part A alone is a complete feature, and Part B becomes "what's next".
- Never merge a Part B that changes a Bangkok number.
- Keep the 3-hour real-laptop window before the deadline (as in the design-library spec).

## 10. Roadmap (Phases 1–5): for planning and the README, not for implementation now

| Phase | Scope | Mostly data or code? | Entry criteria |
|---|---|---|---|
| 1 | **All 2013 Bangkok zones.** FAR/OSR per zone from research/01's table (ข้อ 8–32). A **use-permission matrix** per zone (for example, ย.1 bans condos, ข้อ 8(12); พ.3 condo size gates by road width, ข้อ 20). Plots that cross zones are assessed per part, or flagged. Coverage status per zone | Mostly data; one new evaluator (the use matrix) | Each zone's clauses read in the Gazette text; open questions logged |
| 2 | **Plan versioning.** `th.bkk.plan-rev4` as a "preview the draft (not in force)" toggle. Zone codes are scoped by plan (`plan2556/ย.10` ≠ `rev4/ย.10`) | Data, plus an instrument-selection UI | Draft tables transcribed from `docs/03-draft-4th-revision/` |
| 3 | **Bangkok overlays:** airport surfaces, Rattanakosin and river height limits, arterial frontage strips (OQ R10), planned road widening (OQ R16), canals (B5) | Data (geometry) and small evaluators | Spatial sources found and licensed |
| 4 | **Other Thai localities** (provincial or town plans, e.g. Phuket, Chiang Mai). National instruments are reused **only after checking their territorial scope** (research to-do: Building Control Act s. 2 and Royal Decree application; the high-rise and extra-large categories) | Data and per-locality instruments | Per-locality plan located and read; national-law applicability confirmed |
| 5 | **India:** Mumbai (DCPR 2034: base FSI, premium FSI, TDR, road-width dependencies, reservations) and Bengaluru (RMP 2015 zoning regulations and Karnataka bye-laws, with amendment history). New `DevelopmentPotential` components and new evaluators; possibly new envelope strategies (§4.1). A **cross-jurisdiction scenario suite** runs the same abstract plots through every adapter (shared geometry behaves the same; legal results differ) | **Code and data.** Not "just JSON" | Primary texts collected; **all Mumbai and Bengaluru claims verified** (none in this spec are) |

**Product stance:** the architecture can take any jurisdiction, but **coverage is claimed only where it's been researched**. The badge (§6.4) and the guide's Laws tab make that visible.

## 11. Documentation to update

- `app/NOTES.md`: a new section covering the registry and resolver, the rename (P1→G1, B2r→G3, preset ids), the alias list, the Testland proof and any label or number that had to change (there should be none besides the renames).
- `README.md` (root): a short "Architecture: rules as data" section (concepts → instruments → instances → profiles → engine) and the roadmap table from §10.
- Don't write or edit the candidate's one-pager or submission doc.
