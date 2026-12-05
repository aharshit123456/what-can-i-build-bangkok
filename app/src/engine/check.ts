// One checker for any design (spec §2): every checklist row is computed from the placed floors' geometry,
// whatever produced them (generator, preset, editor, import, agent). The regime follows from the design itself.
import type { CrossSection } from 'manifold-3d';
import type { Vec2 } from '../geo/projection';
import { distPointSegment } from '../geo/polygon';
import { Y10 } from '../rules/y10';
import { Scope, area, cs, unionCS, extrudeAt, insetPerEdge, meshOf, toPolys, unionM, type MeshData, type Polys } from './geometry';
import { fmt, openShare, openSpace, requiredStalls } from './limits';
import { USES, eiaCheck, useGate, type BuildingUse } from '../rules/uses';
import type { SiteResult, SkyPlane } from './types';
import { dOf, minD, largestFootprintForPlanting } from './shapes';

export interface Floor {
  z0: number;
  h: number;
  polys: Polys;
  area: number;
  use: 'residential' | 'parking' | 'retail';
  /** name of the band (stack of identical floors) this floor belongs to, for messages */
  band?: string;
}

export type CheckStatus = 'pass' | 'fail' | 'info' | 'flag';
export interface CheckRow {
  id: string;
  label: string;
  actual: string;
  limit: string;
  status: CheckStatus;
  binding?: boolean;
}

/** Area limits are checked to 0.05 m² (shown to 1 m²), so a design file's coordinate rounding can't flip a check. */
export const AREA_TOL = 0.05;

export interface DesignResult {
  /** 'A' and 'B' are today's generated designs; presets and user designs use their own ids */
  id: string;
  name: string;
  /** the basement-parking input it was checked with ('auto', or a number of stalls) */
  basementSpec: 'auto' | number;
  regime: 'LOW' | 'HIGH';
  feasible: boolean;
  floors: Floor[];
  mesh: MeshData | null;
  aboveGround: number;
  basementParking: number;
  totalFloorArea: number;
  countedGfa: number;
  /** floor area of the main use (residential, office, retail, hotel) */
  residential: number;
  /** mixed: ground-floor retail area (0 otherwise) */
  retail: number;
  /** building type the design was generated for */
  useId: BuildingUse;
  slabHeight: number;
  topHeight: number;
  coverage: number;
  bindingRule: string;
  bindingNote: string;
  checklist: CheckRow[];
  /** Z4 explanation for the inspector (null if nothing was generated). */
  openSpace: OpenSpaceBreakdown | null;
  /** Display-only summary (derived from the values above; no rule logic). */
  stats: DesignStats;
}

export interface DesignStats {
  podiumFloors: number;
  towerFloors: number;
  units: number;
  parkingRequired: number;
  parkingProvided: number;
  parkingArea: number;
  /** where the parking is and whether "provided" is an assumption */
  parkingNote: string;
  /** counted GFA / plot area */
  far: number;
}

/** Everything the inspector needs to explain Z4 (planted open space). Display data; the pass/fail is the Z4 row. */
export interface OpenSpaceBreakdown {
  plotArea: number;
  footprint: number;
  openProvided: number;
  openReqZ3: number;
  openReqB3: number;
  openRequired: number;
  openBinding: 'Z3' | 'B3';
  paved: number;
  permeable: number;
  plantedBase: 'provided' | 'required';
  plantedRequired: number;
  shortfall: number;
  passes: boolean;
  fixLandscaping: { resolves: boolean; note: string };
  fixFootprint: { resolves: boolean; note: string; footprint?: number; reduction?: number; stallsLost?: number };
}

function openSpaceBreakdown(
  S: Scope, site: SiteResult, counted: number, coverage: number, paved: number,
  footprint: CrossSection | null, podiumFloors: number, towerPlate: number | null,
): OpenSpaceBreakdown {
  const A = site.plotArea, opts = site.options;
  const open = A - coverage;
  const os = openSpace(A, counted, opts);
  const b3 = opts.openSpaceBase === 'plot' ? openShare(opts) * A : openShare(opts) * coverage;
  const openRequired = Math.max(os.openReqZ3, b3);
  const share = Y10.plantedShareOfOsr;
  const needFor = (fp: number) => share * (opts.plantedBase === 'provided' ? A - fp : openRequired);
  const plantedRequired = needFor(coverage);
  const permeable = Math.max(0, open - paved);
  const shortfall = Math.max(0, plantedRequired - permeable);
  const passes = shortfall <= 1e-6;

  // Fix 1: more landscaping on the open ground we already have
  let fixLandscaping: OpenSpaceBreakdown['fixLandscaping'];
  if (passes) fixLandscaping = { resolves: true, note: 'Not needed: the permeable ground already meets the requirement.' };
  else if (paved <= 1e-6) fixLandscaping = { resolves: false, note: `All ${m2(open)} of open ground is already counted as plantable, so more landscaping can't close a ${m2(shortfall)} gap.` };
  else {
    const withPavers = open + 1e-6 >= plantedRequired;
    fixLandscaping = {
      resolves: false,
      note: `The rest of the open ground (${m2(paved)}) is the 6 m fire road, a paved traffic surface (MR 33 ข้อ 3), so it can't be planted. ` +
        `Only if the authority accepted grass-block pavers on the fire lane as permeable (unverified, R18) would permeable ground rise to ${m2(open)}, which ` +
        (withPavers ? 'would pass.' : `would still be ${m2(plantedRequired - open)} short.`) +
        ' A planted podium roof does not count: it is not ground and not permeable.',
    };
  }

  // Fix 2: a smaller footprint (the podium for B), keeping everything else the same. The search (a 32-step
  // bisection of offsets and booleans) is only needed when the inspector or an export shows it, so a failing design
  // computes it on first read, from a copy of its footprint outline (the scope's sections are freed by then).
  type Fix = OpenSpaceBreakdown['fixFootprint'];
  const fixOf = (S2: Scope, fp: CrossSection): Fix => {
    const g = largestFootprintForPlanting(S2, fp, site.ring, A, paved > 0, needFor);
    const fa = area(g);
    if (fa < 1) return { resolves: false, note: 'No footprint size works: even a minimal footprint leaves too little permeable ground once the paved fire ring is subtracted.' };
    const reduction = coverage - fa;
    const stallsLost = podiumFloors > 0 ? Math.floor((reduction * podiumFloors) / Y10.parkingAreaPerStall) : 0;
    const towerNote = towerPlate && fa < towerPlate ? ` The tower plate (${m2(towerPlate)}) would also have to shrink to fit.` : '';
    const parkNote = podiumFloors > 0 ? ` That loses about ${stallsLost} podium parking stalls (${podiumFloors} floors × ${m2(reduction)} ÷ 30 m²/car), which would then need a basement or would fail B6.` : '';
    return {
      resolves: true, footprint: fa, reduction, stallsLost,
      note: `Shrinking the ${podiumFloors > 0 ? 'podium' : 'footprint'} from ${m2(coverage)} to about ${m2(fa)} (−${m2(reduction)}) leaves enough permeable ground.${parkNote}${towerNote}`,
    };
  };
  let fixFootprint: Fix | undefined;
  let lazyFix: (() => Fix) | null = null;
  if (passes) fixFootprint = { resolves: true, note: 'Not needed.' };
  else if (!footprint) fixFootprint = { resolves: false, note: 'No footprint generated.' };
  else if (EAGER_Z4_FIX.on) fixFootprint = fixOf(S, footprint);
  else {
    const outline = toPolys(footprint);
    lazyFix = () => {
      const S2 = new Scope();
      try { return fixOf(S2, cs(S2, outline)); } finally { S2.free(); }
    };
  }

  const out = {
    plotArea: A, footprint: coverage, openProvided: open, openReqZ3: os.openReqZ3, openReqB3: b3, openRequired,
    openBinding: (os.openReqZ3 > b3 ? 'Z3' : 'B3') as OpenSpaceBreakdown['openBinding'], paved, permeable, plantedBase: opts.plantedBase, plantedRequired,
    shortfall, passes, fixLandscaping,
    get fixFootprint(): Fix {
      if (!fixFootprint && lazyFix) { fixFootprint = lazyFix(); lazyFix = null; }
      return fixFootprint!;
    },
  };
  return out;
}

/** Tests only: compute the Z4 footprint fix eagerly, from the footprint section itself (the pre-lazy path). */
export const EAGER_Z4_FIX = { on: false };
/** Tests only: off = memoise per plate array only (the path before the performance pass). */
export const PLATE_VALUE_MEMO = { on: true };

function minBoundaryDistance(site: SiteResult, polys: Polys, includeFront: boolean): number {
  const ring = site.ring, n = ring.length;
  let m = Infinity;
  for (let e = 0; e < n; e++) {
    if (!includeFront && e === site.frontEdge) continue;
    const a = ring[e], b = ring[(e + 1) % n];
    for (const r of polys) {
      for (const p of r) m = Math.min(m, distPointSegment(p, a, b));
      for (let i = 0; i < r.length; i++) {
        m = Math.min(m, distPointSegment(a, r[i], r[(i + 1) % r.length]));
      }
    }
  }
  return m;
}

function perimeterOf(polys: Polys): number {
  let s = 0;
  for (const r of polys) for (let i = 0; i < r.length; i++) s += Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]);
  return s;
}

/** Length of the footprint boundary that faces the road (outward normal within ~45° of −u) and lies within 20 m. */
function roadFacingLength(sky: SkyPlane, polys: Polys): number {
  let s = 0;
  for (const r of polys) {
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 1e-6) continue;
      // manifold outers are CCW → outward normal = right of direction
      const nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L;
      const facing = -(nx * sky.u[0] + ny * sky.u[1]);
      const mid: Vec2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (facing > 0.7 && dOf(sky, mid) <= 20) s += L;
    }
  }
  return s;
}

/** Distinct plates (floors of a band share one polys array): geometry is computed once per plate. */
function plates(floors: Floor[]): Polys[] {
  return [...new Set(floors.map((f) => f.polys))];
}
/** memoised per-plate value */
function perPlate<T>(f: (p: Polys) => T): (p: Polys) => T {
  const m = new Map<Polys, T>();
  return (p) => { if (!m.has(p)) m.set(p, f(p)); return m.get(p)!; };
}
/**
 * memoised per plate *value*: a generator that builds every storey's plate anew (design B's tower: one boolean per
 * storey) gives equal plates as separate arrays. `f` is a pure function of the coordinates, so equal plates share
 * one evaluation and the value is the same as computing it again.
 */
function perPlateValue<T>(f: (p: Polys) => T): (p: Polys) => T {
  if (!PLATE_VALUE_MEMO.on) return perPlate(f);
  const byValue = new Map<string, T>();
  return perPlate((p) => {
    const k = JSON.stringify(p);
    if (!byValue.has(k)) byValue.set(k, f(p));
    return byValue.get(k)!;
  });
}

/** B8 (spec rev. 2, both regimes): test the whole building's plan outline (union of all floors). */
function b8Row(S: Scope, site: SiteResult, floors: Floor[]): CheckRow {
  const label = 'Front open space (B8, R14)';
  if (!floors.length) return { id: 'B8', label, actual: '—', limit: '—', status: 'info' };
  const height = floors[floors.length - 1].z0 + floors[floors.length - 1].h;
  if (floors.length <= 2 && height <= 8) return { id: 'B8', label, actual: `${floors.length} storeys, ${height.toFixed(1)} m`, limit: 'applies only > 2 storeys or > 8 m', status: 'pass' };
  const outline = toPolys(unionCS(S, plates(floors).map((p) => cs(S, p))));
  const outers = outline.filter((r) => signedRingArea(r) > 0);
  const per = perimeterOf(outers);
  const facing = roadFacingLength(site.sky, outers);
  const onPublicWay = facing > per / 8;
  const storeys = floors.length;
  const needs = !onPublicWay && storeys > Y10.b8MinStoreysForSpace;
  return {
    id: 'B8', label,
    actual: `road-facing side within 20 m: ${facing.toFixed(1)} m vs P/8 = ${(per / 8).toFixed(1)} m · ${storeys} storeys`,
    limit: onPublicWay ? '"on the public way" → no 12 m space needed' : storeys > 3 ? 'not on the public way & > 3 storeys → 12 m connected open space (not modelled)' : '≤ 3 storeys → not required',
    status: needs ? 'flag' : 'pass',
  };
}

function signedRingArea(r: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const m2 = (x: number) => `${fmt(x)} m²`;

/** Z5/Z6: is this use allowed here at this size (plan ข้อ 17 use gates, road test ข้อ 36, station ข้อ 37)? */
function useRow(site: SiteResult, mainUse: number, retail: number, unitSize: number): CheckRow {
  const opts = site.options, prof = USES[opts.use];
  const gate = useGate(opts.use, site.W, opts.nearStation, unitSize);
  if (opts.use === 'condo' || opts.use === 'apartment') return { id: 'Z5', label: `Use allowed in ย.10: ${prof.label.toLowerCase()} (Z5)`, actual: 'not on the banned list', limit: 'no size limit', status: 'pass' };
  const gated = opts.use === 'mixed' ? retail : mainUse;
  const actual = opts.use === 'hotel' ? `~${Math.floor(gated / unitSize)} rooms (${m2(gated)})` : `${m2(gated)} ${opts.use === 'office' ? 'office' : 'retail'}`;
  return { id: 'Z6', label: `Use gate: ${prof.label.toLowerCase()} (Z6, plan ข้อ 17)`, actual, limit: gate.limitText, status: gated <= gate.cap + 1e-6 ? 'pass' : 'fail' };
}

function commonRows(site: SiteResult, d: { counted: number; total: number; coverage: number; residential: number; unitSize: number; paved: number; retail: number; slab: number }, cap: { value: number; by: string }): CheckRow[] {
  const A = site.plotArea, opts = site.options;
  const open = A - d.coverage;
  const os = openSpace(A, d.counted, opts);
  const share = openShare(opts);
  const b3Req = opts.openSpaceBase === 'plot' ? share * A : share * d.coverage;
  const prof = USES[opts.use];
  const units = prof.unit ? Math.floor(d.residential / d.unitSize) : 0;
  const eia = eiaCheck(opts.use, d.residential, units, d.slab, d.total, d.retail);
  return [
    { id: cap.by, label: `FAR (${cap.by === 'Z2' || opts.farBonus > 0 ? 'Z1 + Z2 bonus' : cap.by === 'Z1' ? 'Z1' : 'Z1 / ' + cap.by})`, actual: `${m2(d.counted)} (FAR ${(d.counted / A).toFixed(2)})`, limit: `≤ ${m2(cap.value)}`, status: d.counted <= cap.value + AREA_TOL ? 'pass' : 'fail' },
    { id: 'Z3', label: 'Plan OSR 4% of GFA (Z3)', actual: m2(open), limit: `≥ ${m2(os.openReqZ3)}`, status: open + AREA_TOL >= os.openReqZ3 ? 'pass' : 'fail' },
    (() => {
      const base = opts.plantedBase === 'provided' ? open : Math.max(os.openReqZ3, b3Req);
      const need = Y10.plantedShareOfOsr * base;
      const permeable = Math.max(0, open - d.paved);
      return {
        id: 'Z4', label: `Planted ≥ 50% of open space ${opts.plantedBase === 'provided' ? 'provided' : 'required'} (Z4, R18)`,
        actual: `${m2(permeable)} permeable available${d.paved > 0 ? ` (open ${fmt(open)} − paved 6 m fire ring ${fmt(d.paved)})` : ''}`,
        limit: `≥ ${m2(need)} planted`, status: (permeable + AREA_TOL >= need ? 'pass' : 'fail') as CheckStatus,
      };
    })(),
    useRow(site, d.residential, d.retail, d.unitSize),
    { id: 'B3', label: `Open space ${Math.round(share * 100)}% of ${opts.openSpaceBase === 'plot' ? 'plot' : 'largest floor'} (B3/H6, R1; ${prof.label.toLowerCase()})`, actual: `${m2(open)} (${pct(open / A)})`, limit: `≥ ${m2(b3Req)}`, status: open + AREA_TOL >= b3Req ? 'pass' : 'fail' },
    { id: 'B7', label: 'EIA (B7)', actual: eia.actual, limit: eia.limit, status: eia.flag ? 'flag' : 'pass' },
    { id: 'O1', label: 'Height overlays (O1)', actual: 'none found', limit: 'checked: Rattanakosin, Chitralada, Chao Phraya, Suvarnabhumi', status: 'info' },
    { id: 'O2', label: 'Arterial frontage strips (O2)', actual: 'unchecked', limit: 'R10', status: 'info' },
  ];
}

function skyRows(site: SiteResult, floors: Floor[], minRoad: number, minRoadRule: string, minSide: number, sideRule: string, sideLimit: number): CheckRow[] {
  const sky = site.sky;
  let worst = Infinity;
  const dOfPlate = perPlate((p) => minD(sky, p));
  for (const f of floors) {
    const top = f.z0 + f.h + Y10.parapet;
    const dm = dOfPlate(f.polys);
    worst = Math.min(worst, sky.k * (sky.W + dm) - top);
  }
  return [
    { id: 'B1', label: `Road setback (${minRoadRule})`, actual: floors.length ? `${minRoad.toFixed(2)} m` : '—', limit: `≥ ${(minRoadRule === 'B1' ? site.b1 : Y10.h3Boundary).toFixed(2)} m`, status: !floors.length ? 'info' : minRoad + 1e-3 >= (minRoadRule === 'B1' ? site.b1 : Y10.h3Boundary) ? 'pass' : 'fail' },
    { id: 'B2', label: 'Sky plane, worst point (B2, incl. parapet)', actual: floors.length ? `margin ${worst.toFixed(2)} m` : '—', limit: 'margin ≥ 0', status: !floors.length || worst >= -1e-3 ? 'pass' : 'fail' },
    { id: sideRule, label: `Boundary distance (${sideRule})`, actual: Number.isFinite(minSide) ? `${minSide.toFixed(2)} m` : '—', limit: `≥ ${sideLimit} m`, status: !Number.isFinite(minSide) || minSide + 1e-3 >= sideLimit ? 'pass' : 'fail' },
  ];
}


/** Solid mesh of a list of floors (for designs checked without one, e.g. presets, on export). */
export function meshOfFloors(floors: Floor[]): MeshData | null {
  if (!floors.length) return null;
  const S = new Scope();
  try { return meshOf(unionM(S, floors.map((f) => extrudeAt(S, cs(S, f.polys), f.z0, f.h)))); } finally { S.free(); }
}

// ---------------------------------------------------------------------------------------------- evaluateDesign

/** A design whose floors are already placed (local metres). */
export interface DesignInput {
  id: string;
  name: string;
  floors: Floor[];
  /** m² gross per unit / room (B6 N_condo, B7, Z6 hotel rooms) */
  unitSize: number;
  /** 'auto' = basement sized to the requirement (assumed provided); a number = stalls given; 0 = none */
  basementParking: 'auto' | number;
  /** a generator's account of why it stopped growing (marks the binding row) */
  binding?: { rule: string; note: string };
  /** regime to report when there are no floors to derive it from */
  regimeHint?: 'LOW' | 'HIGH';
  /** target tower plate, mentioned by the Z4 inspector's footprint fix */
  towerPlate?: number | null;
  /** build the 3D mesh (default true); presets ranked in a list skip it */
  withMesh?: boolean;
}

export const NO_BINDING = '—';

/** Spec §2.2: HIGH if the slab reaches 23 m or total floor area (incl. parking) reaches 10,000 m². */
export function regimeOf(slab: number, total: number): 'LOW' | 'HIGH' {
  return slab >= Y10.highRiseSlab || total >= Y10.elbGfa ? 'HIGH' : 'LOW';
}

const floorLabel = (f: Floor, i: number) => (f.band ? `band "${f.band}"` : `floor ${i + 1}`) + ` (z ${f.z0.toFixed(1)}–${(f.z0 + f.h).toFixed(1)} m)`;

/** Offending floors grouped: consecutive floors of one band (same plate) become one entry with their z range. */
function offenders(floors: Floor[], amount: (f: Floor) => number, what: string): string[] {
  const out: string[] = [];
  let run: { f: Floor; i: number; top: number; n: number; a: number } | null = null;
  const flush = () => {
    if (!run) return;
    const { f, i, top, n, a } = run;
    out.push(n === 1 ? `${floorLabel(f, i)}: ${m2(a)} ${what}` : `${f.band ? `band "${f.band}"` : `floors ${i + 1}–${i + n}`} (z ${f.z0.toFixed(1)}–${top.toFixed(1)} m, ${n} floors): ${m2(a)} ${what} on each`);
    run = null;
  };
  floors.forEach((f, i) => {
    const a = amount(f);
    if (a <= 0.01) { flush(); return; }
    if (run && f.band && run.f.band === f.band && run.f.polys === f.polys && Math.abs(run.top - f.z0) < 1e-6) { run.top = f.z0 + f.h; run.n++; return; }
    flush();
    run = { f, i, top: f.z0 + f.h, n: 1, a };
  });
  flush();
  return out;
}

export function evaluateDesign(site: SiteResult, input: DesignInput): DesignResult {
  const S = new Scope();
  try {
    const opts = site.options, sky = site.sky, A = site.plotArea;
    const R2 = opts.parkingCountsTowardFAR;
    const floors = [...input.floors].sort((a, b) => a.z0 - b.z0);
    const unitSize = input.unitSize;
    const prof = USES[opts.use];
    const unitsOf = (a: number) => (prof.unit ? Math.floor(a / unitSize) : 0);
    let residential = 0, retail = 0, parkFloors = 0;
    for (const f of floors) {
      if (f.use === 'residential') residential += f.area;
      else if (f.use === 'retail') retail += f.area;
      else parkFloors += f.area;
    }
    const nonParking = residential + retail;
    const above = nonParking + parkFloors;
    const slab = floors.reduce((m, f) => Math.max(m, f.z0 + f.h), 0);
    const units = unitsOf(residential);

    // ---- parking (B6): stalls in parking floors + basement
    const floorStalls = Math.floor(parkFloors / Y10.parkingAreaPerStall + 1e-9);
    const bp = input.basementParking;
    let basementStalls: number;
    let preq: ReturnType<typeof requiredStalls>;
    if (bp === 'auto' && parkFloors === 0) {
      preq = requiredStalls(nonParking, units, unitSize, opts, undefined, retail);
      basementStalls = preq.stalls;
    } else if (bp === 'auto') {
      // the requirement can depend on the parking area itself (area basis incl. parking): iterate to a fixed point
      basementStalls = 0;
      preq = requiredStalls(nonParking, units, unitSize, opts, parkFloors, retail);
      for (let i = 0; i < 8; i++) {
        const need = Math.max(0, preq.stalls - floorStalls);
        if (need === basementStalls) break;
        basementStalls = need;
        preq = requiredStalls(nonParking, units, unitSize, opts, parkFloors + basementStalls * Y10.parkingAreaPerStall, retail);
      }
    } else {
      basementStalls = Math.max(0, Math.floor(bp));
      preq = requiredStalls(nonParking, units, unitSize, opts, parkFloors + basementStalls * Y10.parkingAreaPerStall, retail);
    }
    const basementArea = basementStalls * Y10.parkingAreaPerStall;
    const provided = floorStalls + basementStalls;
    const total = above + basementArea;
    const counted = R2 ? total : nonParking;
    const regime = floors.length ? regimeOf(slab, total) : (input.regimeHint ?? 'LOW');
    const high = regime === 'HIGH';

    // ---- geometry: footprint = union of every floor projected to the ground (spec §2.3, R25)
    const footprintCS = floors.length ? unionCS(S, plates(floors).map((p) => cs(S, p))) : null;
    const coverage = footprintCS ? area(footprintCS) : 0;
    const plotCS = cs(S, site.ring);
    const allPolys = plates(floors).flat();
    const minRoad = allPolys.length ? minD(sky, allPolys) : 0;
    const minSide = allPolys.length ? minBoundaryDistance(site, allPolys, high) : Infinity;
    let paved = 0;
    if (high && footprintCS) paved = area(S.t(S.t(S.t(footprintCS.offset(Y10.h4FireRoad, 'Round')).intersect(plotCS)).subtract(footprintCS)));

    // G1: every floor inside the plot (geometry check, not a law)
    const outOfPlot = perPlateValue((p) => area(S.t(cs(S, p).subtract(plotCS))));
    const outside = offenders(floors, (f) => outOfPlot(f.polys), 'outside');
    const p1: CheckRow = {
      id: 'G1', label: 'Building inside the plot (G1)',
      actual: !floors.length ? '—' : outside.length ? outside.slice(0, 3).join('; ') + (outside.length > 3 ? ` (+${outside.length - 3} more)` : '') : 'every floor inside the plot',
      limit: 'no floor area outside the boundary', status: !floors.length ? 'info' : outside.length ? 'fail' : 'pass',
    };

    // ---- B6 row
    const reqText = `max(ceil(${fmt(preq.basisArea)} / 120) = ${preq.byArea}, ${preq.perUseNote})`;
    let b6: CheckRow;
    if (bp === 'auto' && parkFloors === 0) {
      b6 = { id: 'B6', label: 'Parking (B6, R8)', actual: `${preq.stalls} stalls ≈ ${m2(basementArea)} basement @ 30 m²/car (planning estimate; assumed provided)`, limit: reqText, status: 'info' };
    } else if (basementStalls === 0 && bp !== 'auto') {
      b6 = { id: 'B6', label: parkFloors > 0 ? 'Parking in podium (B6, R8)' : 'Parking (B6, R8)', actual: `${provided} stalls (${m2(parkFloors)} / 30 m² planning estimate)`, limit: `≥ ${preq.stalls} = ${reqText}`, status: !floors.length ? 'info' : provided >= preq.stalls ? 'pass' : 'fail' };
    } else {
      const auto = bp === 'auto';
      b6 = {
        id: 'B6', label: 'Parking (B6, R8)',
        actual: `${floorStalls} in parking floors (${m2(parkFloors)}) + ${basementStalls} basement (${m2(basementArea)})${auto ? ', basement sized to the requirement (assumed provided)' : ''}`,
        limit: `≥ ${preq.stalls} = ${reqText}`, status: !floors.length ? 'info' : auto ? 'info' : provided >= preq.stalls ? 'pass' : 'fail',
      };
    }

    const rows: CheckRow[] = [p1];
    if (high) {
      const lim = site.high.limits;
      const insetCS = insetPerEdge(S, plotCS, site.ring, site.ring.map(() => Y10.h3Boundary));
      const inRingOf = perPlateValue((p) => area(S.t(cs(S, p).subtract(insetCS))));
      const inRing = offenders(floors, (f) => inRingOf(f.polys), 'in the ring');
      rows.push(
        { id: 'H1', label: 'Access gate (H1)', actual: `frontage ${site.frontageLength.toFixed(1)} m, road ${site.W.toFixed(1)} m, total floor area ${m2(total)}`, limit: `≥ 12 m on a road ≥ 10 m (≥ 18 m if total > 30,000 m²)`, status: !site.high.allowed || (site.W < Y10.h1MinRoadLarge && total > Y10.h1LargeGfa + 1e-6) ? 'fail' : 'pass' },
        ...commonRows(site, { counted, total, coverage, residential, unitSize, paved, retail, slab }, { value: lim.gfaCap, by: lim.gfaCapBy }),
        ...skyRows(site, floors, minRoad, 'H3', minSide, 'H3', Y10.h3Boundary),
        { id: 'H4', label: 'Fire road 6 m, unroofed (H4)', actual: !floors.length ? '—' : inRing.length ? inRing.slice(0, 3).join('; ') + (inRing.length > 3 ? ` (+${inRing.length - 3} more)` : '') : 'all floors ⊆ inset(P, 6), no overhang', limit: 'ring stays clear', status: !floors.length ? 'info' : inRing.length ? 'fail' : 'pass' },
        b8Row(S, site, floors),
        { id: 'C1', label: 'Regime (C1/C2)', actual: `slab ${slab.toFixed(1)} m, ${m2(total)}`, limit: 'HIGH if ≥ 23 m or ≥ 10,000 m²', status: floors.length ? 'pass' : 'info' },
        b6,
      );
    } else {
      rows.push(
        ...commonRows(site, { counted, total, coverage, residential, unitSize, paved: 0, retail, slab }, { value: site.gfaMaxPlan, by: opts.farBonus > 0 ? 'Z2' : 'Z1' }),
        ...skyRows(site, floors, minRoad, 'B1', minSide, 'L1–L3', Y10.lowNeighbour),
        { id: 'C1', label: 'Stays LOW: slab < 23 m (C1)', actual: `${slab.toFixed(2)} m`, limit: '< 23.00 m', status: slab < Y10.highRiseSlab ? 'pass' : 'fail' },
        { id: 'C2', label: 'Stays LOW: total floor area < 10,000 m² (C2)', actual: m2(total), limit: '< 10,000 m²', status: total < Y10.elbGfa ? 'pass' : 'fail' },
        b6,
        b8Row(S, site, floors),
      );
    }
    const binding = input.binding?.rule ?? NO_BINDING;
    for (const r of rows) if (r.id === binding || (binding === 'Z2' && r.id === 'Z1')) r.binding = true;

    const parkingN = floors.filter((f) => f.use === 'parking').length;
    const os = footprintCS ? openSpaceBreakdown(S, site, counted, coverage, paved, footprintCS, parkingN, input.towerPlate ?? null) : null;
    const mesh = input.withMesh !== false && floors.length ? meshOf(unionM(S, floors.map((f) => extrudeAt(S, cs(S, f.polys), f.z0, f.h)))) : null;
    const hasParkingFloors = parkFloors > 0;
    return {
      id: input.id, name: input.name, basementSpec: input.basementParking, useId: opts.use as BuildingUse, openSpace: os, regime,
      feasible: floors.length > 0 && (!high || site.high.allowed), floors, mesh,
      aboveGround: above, basementParking: basementArea, totalFloorArea: total, countedGfa: counted, residential, retail,
      slabHeight: slab, topHeight: slab + (floors.length ? Y10.parapet : 0), coverage,
      bindingRule: binding, bindingNote: input.binding?.note ?? '', checklist: rows,
      stats: {
        podiumFloors: hasParkingFloors ? floors.filter((f) => f.use !== 'residential').length : 0,
        towerFloors: hasParkingFloors ? floors.filter((f) => f.use === 'residential').length : floors.length,
        units, parkingRequired: preq.stalls, parkingProvided: provided, parkingArea: parkFloors + basementArea,
        parkingNote: !hasParkingFloors && bp === 'auto' ? 'basement sized to the requirement; assumed provided'
          : basementStalls === 0 && bp !== 'auto' ? (floors.length && !hasParkingFloors ? 'no parking provided' : 'podium floors at 30 m²/car (planning estimate)')
          : `parking floors + basement at 30 m²/car${bp === 'auto' ? ' (basement assumed provided)' : ''}`,
        far: counted / A,
      },
    };
  } finally {
    S.free();
  }
}
