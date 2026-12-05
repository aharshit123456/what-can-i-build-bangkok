// Rule profile for (plan 2013, zone ย.10), condominium. Encoded from research/00-rules-spec.md.
// Rules are keyed by (plan, zone) per the decisions log, so other zones can be added as sibling files.
// Numbers here are the single place the engine reads its constants from.

export type Confidence = 'T' | 'S' | 'A';
export type RuleScope = 'plan' | 'both' | 'LOW' | 'HIGH' | 'class' | 'overlay';

export interface RuleDef {
  id: string;
  title: string;
  value: string; // human-readable value as written in the spec
  source: string; // legal clause
  conf: Confidence;
  scope: RuleScope;
  oq?: string; // open-question id
  note?: string;
}

export const PROFILE = { plan: '2013', planName: 'Bangkok Comprehensive Plan B.E. 2556', zone: 'ย.10', building: 'condo' } as const;

/** Numeric constants used by the engine. Keep them next to the rule ids they implement. */
export const Y10 = {
  // Z1 / Z2 / Z3 / Z4
  far: 8, // Z1
  farBonusMax: 0.2, // Z2 (+20% total, off by default)
  osrOfGfa: 0.04, // Z3
  plantedShareOfOsr: 0.5, // Z4
  // C1 / C2 / C3
  highRiseSlab: 23.0, // C1, metres ground → roof slab
  elbGfa: 10000, // C2
  largeGfa: 2000, // C3
  largeGfaIfOver15m: 1000, // C3
  // B1 road setback
  b1: (W: number): number => (W < 10 ? 6 - W / 2 : W <= 20 ? W / 10 : 2),
  // B2 sky plane
  skyPlaneSlope: 2, // H ≤ 2·(W + d)
  // B3 / H6
  openSpaceOfPlot: 0.3,
  // B5 canal
  canal: { narrow: 3, wide: 6, lake: 12 },
  // B6 parking
  parkingGfaPerStall: 120,
  parkingAreaPerStall: 30, // rule of thumb incl. aisles (A)
  // B7 EIA
  eiaUnits: 80,
  eiaArea: 4000,
  // L1–L3 (LOW): uniform 3 m for a 9–23 m building (MR 55 ข้อ 50; R19)
  lowNeighbour: 3,
  lowNeighbourIfUnder9m: 2, // L1 for buildings ≤ 9 m (not used by the envelope)
  // B8 front open space
  b8MinStoreysForSpace: 3, // required if > 3 storeys and not on the public way
  b8MaxRoadDistance: 20,
  // B9 corner chamfer
  b9MinCut: 4,
  l2: (H: number): number => (H <= 15 ? 1 : 2),
  // H1–H5 (HIGH)
  h1MinFrontage: 12,
  h1MinRoad: 10,
  h1MinRoadLarge: 18,
  h1LargeGfa: 30000,
  h2CorridorWidth: 12,
  h3Boundary: 6,
  h4FireRoad: 6,
  h5FarCap: 10,
  h8DeepZone: 12,
  // Assumptions (A) used by the designs
  parapet: 1.2, // highest point above the top slab, for the sky-plane check (R5)
  defaultUnitSize: 45, // m² per unit (gross), uniform unit mix (A)
} as const;

export const RULES: RuleDef[] = [
  // Classification
  { id: 'C1', title: 'High-rise threshold', value: 'slab height ≥ 23 m (ground → roof slab)', source: 'MR 33 ข้อ 1', conf: 'T', scope: 'class', oq: 'R5' },
  { id: 'C2', title: 'Extra-large building', value: 'GFA ≥ 10,000 m² in one building', source: 'MR 33 ข้อ 1', conf: 'T', scope: 'class' },
  { id: 'C3', title: 'Large building', value: 'GFA > 2,000 m², or H ≥ 15 m and GFA > 1,000 m²', source: 'MR 55 ข้อ 1', conf: 'T', scope: 'class' },
  // Plan
  { id: 'Z1', title: 'Max FAR', value: '8 : 1', source: 'Plan 2556 ข้อ 17', conf: 'T', scope: 'plan' },
  { id: 'Z2', title: 'FAR bonus', value: 'up to +20% total (→ 9.6); off by default', source: 'Plan 2556 ข้อ 52, 55–57', conf: 'T', scope: 'plan', oq: 'R4' },
  { id: 'Z3', title: 'Min open space ratio (OSR)', value: '≥ 4% of GFA', source: 'Plan 2556 ข้อ 17', conf: 'T', scope: 'plan' },
  { id: 'Z4', title: 'Planted open space', value: '≥ 50% of the open space, permeable & planted (base toggle: provided = default, or required). The paved HIGH fire ring is not permeable', source: 'Plan 2556 ข้อ 17(2)', conf: 'T', scope: 'plan', oq: 'R18' },
  { id: 'Z5', title: 'Use allowed (condo / apartment)', value: 'not banned in ย.10, any size', source: 'Plan 2556 ข้อ 17', conf: 'T', scope: 'plan' },
  { id: 'Z6', title: 'Use gates (hotel, office, retail)', value: 'hotel > 80 rooms, office > 10,000 m², retail > 5,000 m²: road ≥ 12 m (retail > 10,000 m²: ≥ 16 m) or within 500 m of a station platform', source: 'Plan 2556 ข้อ 17(8)–(10), 36, 37', conf: 'T', scope: 'plan', note: 'Station distance is user-confirmed in v1 (no station data). Retail is measured as operating area; the engine uses floor area.' },
  // Both regimes
  { id: 'B1', title: 'Road setback', value: 'W<10: 6 m from centreline · 10≤W≤20: W/10 · W>20: 2 m', source: 'Bylaw 2544 ข้อ 50; MR 55 ข้อ 41', conf: 'T', scope: 'both' },
  { id: 'B2', title: 'Sky plane', value: 'H ≤ 2 · dist⊥(p, far boundary of ONE governing road) = 2·(W + d) — the public road nearest the building', source: 'Bylaw ข้อ 49; MR 55 ข้อ 44–46', conf: 'T', scope: 'both', oq: 'R5, R6', note: 'Parallel-road / corner relief (MR 55 ข้อ 45–46) and the 80 m road rule (ข้อ 49 ¶2) are flags only in v1.' },
  { id: 'B3', title: 'Building-control open space', value: '≥ 30% of plot (R1 toggle: of largest floor)', source: 'Bylaw ข้อ 52; MR 33 ข้อ 6', conf: 'T', scope: 'both', oq: 'R1' },
  { id: 'B4', title: 'Open space definition', value: 'unroofed or ≤ 1.20 m high; open-air parking counts', source: 'MR 55; bylaw ข้อ 5(36)', conf: 'T', scope: 'both' },
  { id: 'B5', title: 'Canal setback', value: '<10 m wide: 3 m · ≥10 m: 6 m · lake 12 m', source: 'MR 55 ข้อ 42', conf: 'T', scope: 'both', oq: 'R12', note: 'No water edges are tagged in v1.' },
  { id: 'B6', title: 'Parking', value: 'N = max(ceil(areaBasis / 120), N_condo); areaBasis and N_condo are assumption toggles. 30 m²/car is a planning estimate, not a legal test', source: 'Bylaw ข้อ 83–86', conf: 'T', scope: 'both', oq: 'R2, R8' },
  { id: 'B8', title: 'Front open space (Bangkok)', value: 'buildings > 2 storeys / 8 m: onPublicWay = road-facing side > P/8 AND ≤ 20 m from road; if not, and > 3 storeys → 12 m wide connected open space (≥ P/6, 6 m drive). Whole building tested', source: 'Bylaw ข้อ 52(6), 53', conf: 'T', scope: 'both', oq: 'R14' },
  { id: 'B9', title: 'Corner chamfer', value: 'public roads 3–8 m wide meeting at < 135°: no building part inside a ≥ 4 m corner cut', source: 'Bylaw ข้อ 51', conf: 'T', scope: 'both', note: 'Not applied in v1 (one governing road).' },
  { id: 'B7', title: 'EIA', value: '≥ 80 units or ≥ 4,000 m² usable area → EIA', source: 'MNRE item 31', conf: 'S', scope: 'both', oq: 'S5' },
  // LOW
  { id: 'L1', title: 'Openings near private land', value: 'whole-building height: H ≤ 9 m → 2 m · 9 < H < 23 m → 3 m at every level (not stepped)', source: 'MR 55 ข้อ 50; bylaw ข้อ 54', conf: 'T', scope: 'LOW', oq: 'R19' },
  { id: 'L2', title: 'Open space all round', value: 'H ≤ 15 m: 1 m · H > 15 m: 2 m', source: 'Bylaw ข้อ 55', conf: 'T', scope: 'LOW' },
  { id: 'L3', title: 'Practical design assumption', value: 'openings on every side → uniform 3 m (blank walls could use 2 m under L2; not modelled)', source: 'assumption', conf: 'A', scope: 'LOW' },
  // HIGH
  { id: 'H1', title: 'Access gate', value: 'frontage ≥ 12 m on a road ≥ 10 m (≥ 18 m if GFA > 30,000 m²)', source: 'MR 33 ข้อ 2 (am. MR 50)', conf: 'T', scope: 'HIGH' },
  { id: 'H2', title: 'Access corridor', value: '12 m clear strip from frontage to building', source: 'MR 33 ข้อ 2 ¶3', conf: 'T', scope: 'HIGH', oq: 'R7' },
  { id: 'H3', title: 'Boundary distance', value: '6 m from every boundary, above and below ground', source: 'MR 33 ข้อ 4', conf: 'T', scope: 'HIGH' },
  { id: 'H4', title: 'Fire road', value: '6 m unroofed ring around the building; no podium overhang', source: 'MR 33 ข้อ 3', conf: 'T', scope: 'HIGH', oq: 'R7' },
  { id: 'H5', title: 'FAR cap', value: '≤ 10 : 1 (does not bind in ย.10)', source: 'MR 33 ข้อ 5', conf: 'T', scope: 'HIGH', oq: 'R13' },
  { id: 'H6', title: 'Open space', value: '≥ 30% of plot (same as B3)', source: 'MR 33 ข้อ 6(1)', conf: 'T', scope: 'HIGH' },
  { id: 'H7', title: 'No dwellings below ground', value: 'basements = parking/plant only', source: 'MR 33 ข้อ 7', conf: 'T', scope: 'HIGH' },

  // Overlays
  { id: 'O1', title: 'Height overlays', value: 'No height overlay found (checked: Rattanakosin, Chitralada, Chao Phraya, Suvarnabhumi)', source: 'flag only', conf: 'S', scope: 'overlay', oq: 'R11' },
  { id: 'O2', title: 'Arterial-road frontage strips', value: 'unchecked (15 m strips along arterials)', source: 'flag only', conf: 'A', scope: 'overlay', oq: 'R10' },
];

export const RULE_BY_ID: Record<string, RuleDef> = Object.fromEntries(RULES.map((r) => [r.id, r]));

/** Ground-line colours per rule (used by the map and the legend). */
export const RULE_COLORS: Record<string, string> = {
  B1: '#e63946',
  L1: '#f4a261',
  H3: '#7b2cbf',
  H2: '#4361ee',
  far: '#1d3557',
  plot: '#111111',
};
