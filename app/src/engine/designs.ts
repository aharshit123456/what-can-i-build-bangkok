// Spec §5: two parametric concept designs placed inside their envelopes + pass/fail checklists.
import type { CrossSection } from 'manifold-3d';
import type { Vec2 } from '../geo/projection';
import { distPointSegment } from '../geo/polygon';
import { Y10 } from '../rules/y10';
import { Scope, area, cs, emptyCS, unionCS, extrudeAt, halfPlane, meshOf, toPolys, unionM, type MeshData, type Polys } from './geometry';
import { fmt, openShare, openSpace, requiredStalls } from './limits';
import { USES, eiaCheck, useGate, type BuildingUse } from '../rules/uses';
import type { SiteResult, SkyPlane } from './types';

export interface DesignParams {
  ftfLow: number; // A floor-to-floor
  podiumFloors: number; // B
  ftfPodium: number;
  ftfTower: number;
  towerPlate: number; // target tower floor plate, m²
  unitSize: number; // uniform gross unit size, m² (B6 N_condo, B7)
}
export const DEFAULT_DESIGN_PARAMS: DesignParams = { ftfLow: 2.9, podiumFloors: 4, ftfPodium: 3.0, ftfTower: 3.1, towerPlate: 750, unitSize: Y10.defaultUnitSize };

export interface Floor {
  z0: number;
  h: number;
  polys: Polys;
  area: number;
  use: 'residential' | 'parking' | 'retail';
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

export interface DesignResult {
  id: 'A' | 'B';
  name: string;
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

function dOf(sky: SkyPlane, p: Vec2): number {
  return (p[0] - sky.a[0]) * sky.u[0] + (p[1] - sky.a[1]) * sky.u[1];
}
function minD(sky: SkyPlane, polys: Polys): number {
  let m = Infinity;
  for (const r of polys) for (const p of r) m = Math.min(m, dOf(sky, p));
  return m;
}
/** d at which the sky plane allows a top at height z: z ≤ k(W + d) → d ≥ z/k − W */
function dForHeight(sky: SkyPlane, z: number): number {
  return z / sky.k - sky.W;
}

/** Shrink a footprint uniformly until its area ≤ target (coverage limit). */
function shrinkTo(S: Scope, c: CrossSection, target: number): CrossSection {
  if (area(c) <= target) return c;
  let lo = 0, hi = 40;
  let best = emptyCS(S);
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const s = S.t(c.offset(-mid, 'Miter', 2));
    if (area(s) > target) lo = mid;
    else { hi = mid; best = s; }
  }
  return best;
}

/** Rear part of c with area ≈ target (cut by a line parallel to the frontage). */
/**
 * Z4 diagnostics: the largest footprint (uniform inward offset of `base`) whose permeable ground meets the
 * planted requirement. Permeable = plot − footprint − (paved 6 m fire ring around it, if `paved6`).
 * `needFor(footprintArea)` lets the requirement depend on the footprint (R18 'provided' base).
 * Returns an empty section if no footprint works. Used only to explain a failure; it doesn't change the design.
 */
function largestFootprintForPlanting(
  S: Scope, base: CrossSection, plotRing: Vec2[], plotArea: number, paved6: boolean, needFor: (footprint: number) => number,
): CrossSection {
  const ok = (g: CrossSection) => {
    const fa = area(g);
    let paved = 0;
    if (paved6 && fa > 0) paved = area(S.t(S.t(S.t(g.offset(Y10.h4FireRoad, 'Round')).intersect(cs(S, plotRing))).subtract(g)));
    return plotArea - fa - paved + 1e-6 >= needFor(fa);
  };
  if (ok(base)) return base;
  let lo = 0, hi = 40;
  let best = emptyCS(S);
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    const g = S.t(base.offset(-mid, 'Miter', 2));
    if (area(g) < 1) { hi = mid; continue; }
    if (ok(g)) { hi = mid; best = g; } else lo = mid;
  }
  return best;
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

  // Fix 2: a smaller footprint (the podium for B), keeping everything else the same
  let fixFootprint: OpenSpaceBreakdown['fixFootprint'];
  if (passes) fixFootprint = { resolves: true, note: 'Not needed.' };
  else if (!footprint) fixFootprint = { resolves: false, note: 'No footprint generated.' };
  else {
    const g = largestFootprintForPlanting(S, footprint, site.ring, A, paved > 0, needFor);
    const fa = area(g);
    if (fa < 1) fixFootprint = { resolves: false, note: 'No footprint size works: even a minimal footprint leaves too little permeable ground once the paved fire ring is subtracted.' };
    else {
      const reduction = coverage - fa;
      const stallsLost = podiumFloors > 0 ? Math.floor((reduction * podiumFloors) / Y10.parkingAreaPerStall) : 0;
      const towerNote = towerPlate && fa < towerPlate ? ` The tower plate (${m2(towerPlate)}) would also have to shrink to fit.` : '';
      const parkNote = podiumFloors > 0 ? ` That loses about ${stallsLost} podium parking stalls (${podiumFloors} floors × ${m2(reduction)} ÷ 30 m²/car), which would then need a basement or would fail B6.` : '';
      fixFootprint = {
        resolves: true, footprint: fa, reduction, stallsLost,
        note: `Shrinking the ${podiumFloors > 0 ? 'podium' : 'footprint'} from ${m2(coverage)} to about ${m2(fa)} (−${m2(reduction)}) leaves enough permeable ground.${parkNote}${towerNote}`,
      };
    }
  }

  return {
    plotArea: A, footprint: coverage, openProvided: open, openReqZ3: os.openReqZ3, openReqB3: b3, openRequired,
    openBinding: os.openReqZ3 > b3 ? 'Z3' : 'B3', paved, permeable, plantedBase: opts.plantedBase, plantedRequired,
    shortfall, passes, fixLandscaping, fixFootprint,
  };
}

function rearPart(S: Scope, c: CrossSection, sky: SkyPlane, target: number): CrossSection {
  if (area(c) <= target) return c;
  let lo = 0, hi = sky.dMax;
  let best = c;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const s = S.t(c.intersect(halfPlane(S, sky.a, sky.u, mid)));
    if (area(s) >= target) { lo = mid; best = s; } else hi = mid;
  }
  return best;
}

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

/** B8 (spec rev. 2, both regimes): test the whole building's plan outline (union of all floors). */
function b8Row(S: Scope, site: SiteResult, floors: Floor[]): CheckRow {
  const label = 'Front open space (B8, R14)';
  if (!floors.length) return { id: 'B8', label, actual: '—', limit: '—', status: 'info' };
  const height = floors[floors.length - 1].z0 + floors[floors.length - 1].h;
  if (floors.length <= 2 && height <= 8) return { id: 'B8', label, actual: `${floors.length} storeys, ${height.toFixed(1)} m`, limit: 'applies only > 2 storeys or > 8 m', status: 'pass' };
  const outline = toPolys(unionCS(S, floors.map((f) => cs(S, f.polys))));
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
    { id: cap.by, label: `FAR (${cap.by === 'Z2' || opts.farBonus > 0 ? 'Z1 + Z2 bonus' : cap.by === 'Z1' ? 'Z1' : 'Z1 / ' + cap.by})`, actual: `${m2(d.counted)} (FAR ${(d.counted / A).toFixed(2)})`, limit: `≤ ${m2(cap.value)}`, status: d.counted <= cap.value + 1e-6 ? 'pass' : 'fail' },
    { id: 'Z3', label: 'Plan OSR 4% of GFA (Z3)', actual: m2(open), limit: `≥ ${m2(os.openReqZ3)}`, status: open + 1e-6 >= os.openReqZ3 ? 'pass' : 'fail' },
    (() => {
      const base = opts.plantedBase === 'provided' ? open : Math.max(os.openReqZ3, b3Req);
      const need = Y10.plantedShareOfOsr * base;
      const permeable = Math.max(0, open - d.paved);
      return {
        id: 'Z4', label: `Planted ≥ 50% of open space ${opts.plantedBase === 'provided' ? 'provided' : 'required'} (Z4, R18)`,
        actual: `${m2(permeable)} permeable available${d.paved > 0 ? ` (open ${fmt(open)} − paved 6 m fire ring ${fmt(d.paved)})` : ''}`,
        limit: `≥ ${m2(need)} planted`, status: (permeable + 1e-6 >= need ? 'pass' : 'fail') as CheckStatus,
      };
    })(),
    useRow(site, d.residential, d.retail, d.unitSize),
    { id: 'B3', label: `Open space ${Math.round(share * 100)}% of ${opts.openSpaceBase === 'plot' ? 'plot' : 'largest floor'} (B3/H6, R1; ${prof.label.toLowerCase()})`, actual: `${m2(open)} (${pct(open / A)})`, limit: `≥ ${m2(b3Req)}`, status: open + 1e-6 >= b3Req ? 'pass' : 'fail' },
    { id: 'B7', label: 'EIA (B7)', actual: eia.actual, limit: eia.limit, status: eia.flag ? 'flag' : 'pass' },
    { id: 'O1', label: 'Height overlays (O1)', actual: 'none found', limit: 'checked: Rattanakosin, Chitralada, Chao Phraya, Suvarnabhumi', status: 'info' },
    { id: 'O2', label: 'Arterial frontage strips (O2)', actual: 'unchecked', limit: 'R10', status: 'info' },
  ];
}

function skyRows(site: SiteResult, floors: Floor[], minRoad: number, minRoadRule: string, minSide: number, sideRule: string, sideLimit: number): CheckRow[] {
  const sky = site.sky;
  let worst = Infinity;
  for (const f of floors) {
    const top = f.z0 + f.h + Y10.parapet;
    const dm = minD(sky, f.polys);
    worst = Math.min(worst, sky.k * (sky.W + dm) - top);
  }
  return [
    { id: 'B1', label: `Road setback (${minRoadRule})`, actual: floors.length ? `${minRoad.toFixed(2)} m` : '—', limit: `≥ ${(minRoadRule === 'B1' ? site.b1 : Y10.h3Boundary).toFixed(2)} m`, status: !floors.length ? 'info' : minRoad + 1e-3 >= (minRoadRule === 'B1' ? site.b1 : Y10.h3Boundary) ? 'pass' : 'fail' },
    { id: 'B2', label: 'Sky plane, worst point (B2, incl. parapet)', actual: floors.length ? `margin ${worst.toFixed(2)} m` : '—', limit: 'margin ≥ 0', status: !floors.length || worst >= -1e-3 ? 'pass' : 'fail' },
    { id: sideRule, label: `Boundary distance (${sideRule})`, actual: Number.isFinite(minSide) ? `${minSide.toFixed(2)} m` : '—', limit: `≥ ${sideLimit} m`, status: !Number.isFinite(minSide) || minSide + 1e-3 >= sideLimit ? 'pass' : 'fail' },
  ];
}

export function designA(site: SiteResult, p: DesignParams): DesignResult {
  const S = new Scope();
  try {
    const sky = site.sky, low = site.low, lim = low.limits;
    const R2 = site.options.parkingCountsTowardFAR;
    const farCap = site.gfaMaxPlan;
    const base0 = cs(S, low.designBase);
    const nMax = Math.floor((Y10.highRiseSlab - 1e-6) / p.ftfLow);
    const use = site.options.use, prof = USES[use];
    const unitsOf = (a: number) => (prof.unit ? Math.floor(a / p.unitSize) : 0);
    const gate = useGate(use, site.W, site.options.nearStation, p.unitSize);
    const stack = (base: CrossSection) => {
      const floors: Floor[] = [];
      let above = 0, retail = 0;
      let binding = 'C1', note = `${nMax} storeys × ${p.ftfLow} m fit under the 23 m slab limit`;
      for (let k = 1; k <= nMax; k++) {
        const ztop = k * p.ftfLow;
        const plate = S.t(base.intersect(halfPlane(S, sky.a, sky.u, dForHeight(sky, ztop + Y10.parapet))));
        const ar = area(plate);
        if (ar < 30) { binding = 'B2'; note = `sky plane leaves < 30 m² at storey ${k}`; break; }
        const nextAbove = above + ar;
        const isRetail = prof.groundRetail && k === 1;
        const nextRetail = retail + (isRetail ? ar : 0);
        const gated = use === 'mixed' ? nextRetail : nextAbove;
        if (gated > gate.cap + 1e-6) { binding = 'Z6'; note = `storey ${k} would exceed the use gate: ${gate.limitText}`; break; }
        const req = requiredStalls(nextAbove, unitsOf(nextAbove - nextRetail), p.unitSize, site.options, undefined, nextRetail);
        const parkingArea = req.stalls * Y10.parkingAreaPerStall;
        const total = nextAbove + parkingArea;
        const counted = R2 ? total : nextAbove;
        if (total >= Y10.elbGfa) { binding = 'C2'; note = `storey ${k} would take total floor area (incl. ${m2(parkingArea)} basement parking) to ≥ 10,000 m²`; break; }
        if (counted > farCap) { binding = site.options.farBonus > 0 ? 'Z2' : 'Z1'; note = `storey ${k} would exceed FAR`; break; }
        floors.push({ z0: (k - 1) * p.ftfLow, h: p.ftfLow, polys: toPolys(plate), area: ar, use: isRetail ? 'retail' : 'residential' });
        above = nextAbove;
        retail = nextRetail;
      }
      return { floors, above, retail, binding, note };
    };
    let res = stack(shrinkTo(S, base0, lim.coverageMax));
    if (!res.floors.length && res.binding === 'C2') {
      // Large plot: even one storey at full coverage breaks the 10,000 m² low-rise limit. Use a smaller plate
      // instead of giving up: the largest above-ground area X with X + its parking < 10,000 m² (and within FAR),
      // spread over the storeys that fit under 23 m.
      const ok = (x: number) => {
        const pa = requiredStalls(x, unitsOf(x), p.unitSize, site.options).stalls * Y10.parkingAreaPerStall;
        return x + pa < Y10.elbGfa && (R2 ? x + pa : x) <= farCap;
      };
      let lo = 0, hi: number = Y10.elbGfa;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
      const plateTarget = (lo * 0.995) / nMax;
      res = stack(shrinkTo(S, base0, plateTarget));
      if (res.floors.length) res.note = `large plot: the plate is reduced to ≈ ${m2(plateTarget)} so the whole low-rise stays under 10,000 m² (C2); ${res.note}`;
    }
    const { floors, above, retail, binding, note } = res;
    const mainUse = above - retail;
    const preq = requiredStalls(above, unitsOf(mainUse), p.unitSize, site.options, undefined, retail);
    const park = { stalls: preq.stalls, parkingArea: preq.stalls * Y10.parkingAreaPerStall };
    const total = above + park.parkingArea;
    const counted = R2 ? total : above;
    const slab = floors.length * p.ftfLow;
    const coverage = floors[0]?.area ?? 0;
    const mesh = floors.length ? meshOf(unionM(S, floors.map((f) => extrudeAt(S, cs(S, f.polys), f.z0, f.h)))) : null;
    const allPolys = floors.flatMap((f) => f.polys);
    const minRoad = allPolys.length ? minD(sky, allPolys) : 0;
    const minSide = allPolys.length ? minBoundaryDistance(site, allPolys, false) : Infinity;
    const capBy = site.options.farBonus > 0 ? 'Z2' : 'Z1';
    const rows: CheckRow[] = [
      ...commonRows(site, { counted, total, coverage, residential: mainUse, unitSize: p.unitSize, paved: 0, retail, slab }, { value: farCap, by: capBy }),
      ...skyRows(site, floors, minRoad, 'B1', minSide, 'L1–L3', Y10.lowNeighbour),
      { id: 'C1', label: 'Stays LOW: slab < 23 m (C1)', actual: `${slab.toFixed(2)} m`, limit: '< 23.00 m', status: slab < Y10.highRiseSlab ? 'pass' : 'fail' },
      { id: 'C2', label: 'Stays LOW: total floor area < 10,000 m² (C2)', actual: m2(total), limit: '< 10,000 m²', status: total < Y10.elbGfa ? 'pass' : 'fail' },
      { id: 'B6', label: 'Parking (B6, R8)', actual: `${park.stalls} stalls ≈ ${m2(park.parkingArea)} basement @ 30 m²/car (planning estimate; assumed provided)`, limit: `max(ceil(${fmt(preq.basisArea)} / 120) = ${preq.byArea}, ${preq.perUseNote})`, status: 'info' },
      b8Row(S, site, floors),
    ];
    for (const r of rows) if (r.id === binding) r.binding = true;
    const osA = floors.length ? openSpaceBreakdown(S, site, counted, coverage, 0, cs(S, floors[0].polys), 0, null) : null;
    return {
      id: 'A', useId: site.options.use, openSpace: osA, name: 'A: low-rise block', regime: 'LOW', feasible: floors.length > 0, floors, mesh,
      aboveGround: above, basementParking: park.parkingArea, totalFloorArea: total, countedGfa: counted, residential: mainUse, retail,
      slabHeight: slab, topHeight: slab + (floors.length ? Y10.parapet : 0), coverage, bindingRule: binding, bindingNote: note, checklist: rows,
      stats: {
        podiumFloors: 0, towerFloors: floors.length, units: unitsOf(mainUse),
        parkingRequired: preq.stalls, parkingProvided: park.stalls, parkingArea: park.parkingArea,
        parkingNote: 'basement sized to the requirement; assumed provided', far: counted / site.plotArea,
      },
    };
  } finally {
    S.free();
  }
}

export function designB(site: SiteResult, p: DesignParams): DesignResult {
  const S = new Scope();
  try {
    const sky = site.sky, high = site.high, lim = high.limits;
    const R2 = site.options.parkingCountsTowardFAR;
    const cap = lim.gfaCap;
    const floors: Floor[] = [];
    let binding = '', note = '';
    let podium = 0, tower = 0, retail = 0;
    const use = site.options.use, prof = USES[use];
    const unitsOf = (a: number) => (prof.unit ? Math.floor(a / p.unitSize) : 0);
    const gate = useGate(use, site.W, site.options.nearStation, p.unitSize);
    if (!high.allowed || !high.designBase.length) {
      binding = 'H1';
      note = high.reason ?? 'HIGH regime not allowed';
    } else {
      const base = shrinkTo(S, cs(S, high.designBase), lim.coverageMax);
      // podium (parking), within inset(P, 6): no overhang into the fire-road band (H4)
      for (let k = 1; k <= p.podiumFloors; k++) {
        const ztop = k * p.ftfPodium;
        const plate = S.t(base.intersect(halfPlane(S, sky.a, sky.u, dForHeight(sky, ztop + Y10.parapet))));
        const ar = area(plate);
        if (ar < 30) break;
        const isRetail = prof.groundRetail && k === 1;
        floors.push({ z0: (k - 1) * p.ftfPodium, h: p.ftfPodium, polys: toPolys(plate), area: ar, use: isRetail ? 'retail' : 'parking' });
        if (isRetail) retail += ar; else podium += ar;
      }
      const z0Tower = floors.length * p.ftfPodium;
      const towerBase = rearPart(S, base, sky, p.towerPlate);
      binding = 'cap';
      for (let k = 1; k <= 150; k++) {
        const z0 = z0Tower + (k - 1) * p.ftfTower;
        const ztop = z0 + p.ftfTower;
        const plate = S.t(towerBase.intersect(halfPlane(S, sky.a, sky.u, dForHeight(sky, ztop + Y10.parapet))));
        const ar = area(plate);
        if (ar < Math.min(0.4 * p.towerPlate, 0.4 * area(towerBase))) { binding = 'B2'; note = `sky plane cuts the tower plate below 40% at storey ${k} (z = ${ztop.toFixed(1)} m)`; break; }
        const counted = R2 ? podium + retail + tower + ar : retail + tower + ar;
        if (use !== 'mixed' && tower + ar > gate.cap + 1e-6) { binding = 'Z6'; note = `next tower floor would exceed the use gate: ${gate.limitText}`; break; }
        // H1 large-building gate (MR 33 ข้อ 2): > 30,000 m² of total floor area, parking included whatever R2 says,
        // needs an 18 m road. limits.ts caps the *counted* GFA; this catches the R2-off case.
        if (site.W < Y10.h1MinRoadLarge && podium + retail + tower + ar > Y10.h1LargeGfa) {
          binding = 'H1'; note = `next floor would take total floor area (incl. parking) above 30,000 m² on a ${site.W.toFixed(1)} m road (< 18 m)`; break;
        }
        if (counted > cap) { binding = lim.gfaCapBy; note = `next tower floor would exceed the GFA cap (${lim.gfaCapNote})`; break; }
        floors.push({ z0, h: p.ftfTower, polys: toPolys(plate), area: ar, use: 'residential' });
        tower += ar;
      }
      if (binding === 'cap') { binding = 'B2'; note = '150-storey guard reached'; }
    }
    const total = podium + retail + tower;
    const counted = R2 ? total : tower + retail;
    const slab = floors.length ? floors[floors.length - 1].z0 + floors[floors.length - 1].h : 0;
    const coverage = floors[0]?.area ?? 0;
    const mesh = floors.length ? meshOf(unionM(S, floors.map((f) => extrudeAt(S, cs(S, f.polys), f.z0, f.h)))) : null;
    const allPolys = floors.flatMap((f) => f.polys);
    const minRoad = allPolys.length ? minD(sky, allPolys) : 0;
    const minSide = allPolys.length ? minBoundaryDistance(site, allPolys, true) : Infinity;
    const preq = requiredStalls(tower + retail, unitsOf(tower), p.unitSize, site.options, podium, retail);
    // H4: the 6 m fire road around the building is a paved traffic surface → open but not permeable (Z4)
    let paved = 0;
    if (floors.length) {
      const g = cs(S, floors[0].polys);
      const ring6 = S.t(S.t(S.t(g.offset(Y10.h4FireRoad, 'Round')).intersect(cs(S, site.ring))).subtract(g));
      paved = area(ring6);
    }
    const req = preq.stalls;
    const provided = Math.floor(podium / Y10.parkingAreaPerStall + 1e-9);
    const rows: CheckRow[] = [
      { id: 'H1', label: 'Access gate (H1)', actual: `frontage ${site.frontageLength.toFixed(1)} m, road ${site.W.toFixed(1)} m, total floor area ${m2(podium + tower)}`, limit: `≥ 12 m on a road ≥ 10 m (≥ 18 m if total > 30,000 m²)`, status: !high.allowed || (site.W < Y10.h1MinRoadLarge && podium + tower > Y10.h1LargeGfa + 1e-6) ? 'fail' : 'pass' },
      ...commonRows(site, { counted, total, coverage, residential: tower, unitSize: p.unitSize, paved, retail, slab }, { value: cap, by: lim.gfaCapBy }),
      ...skyRows(site, floors, minRoad, 'H3', minSide, 'H3', Y10.h3Boundary),
      { id: 'H4', label: 'Fire road 6 m, unroofed (H4)', actual: floors.length ? 'all floors ⊆ inset(P, 6), no overhang' : '—', limit: 'ring stays clear', status: floors.length ? 'pass' : 'info' },
      b8Row(S, site, floors),
      { id: 'C1', label: 'Regime (C1/C2)', actual: `slab ${slab.toFixed(1)} m, ${m2(total)}`, limit: 'HIGH if ≥ 23 m or ≥ 10,000 m²', status: slab >= Y10.highRiseSlab || total >= Y10.elbGfa ? 'pass' : floors.length ? 'flag' : 'info' },
      { id: 'B6', label: 'Parking in podium (B6, R8)', actual: `${provided} stalls (${m2(podium)} / 30 m² planning estimate)`, limit: `≥ ${req} = max(ceil(${fmt(preq.basisArea)} / 120) = ${preq.byArea}, ${preq.perUseNote})`, status: !floors.length ? 'info' : provided >= req ? 'pass' : 'fail' },
    ];
    for (const r of rows) if (r.id === binding || (binding === 'Z2' && r.id === 'Z1')) r.binding = true;
    const podiumN = floors.filter((f) => f.use === 'parking').length;
    const osB = floors.length ? openSpaceBreakdown(S, site, counted, coverage, paved, cs(S, floors[0].polys), podiumN, p.towerPlate) : null;
    return {
      id: 'B', useId: site.options.use, openSpace: osB, name: 'B: tower on podium', regime: 'HIGH', feasible: high.allowed && floors.length > 0, floors, mesh,
      aboveGround: total, basementParking: 0, totalFloorArea: total, countedGfa: counted, residential: tower, retail,
      slabHeight: slab, topHeight: slab + (floors.length ? Y10.parapet : 0), coverage, bindingRule: binding, bindingNote: note, checklist: rows,
      stats: {
        podiumFloors: floors.filter((f) => f.use !== 'residential').length, towerFloors: floors.filter((f) => f.use === 'residential').length,
        units: unitsOf(tower), parkingRequired: req, parkingProvided: provided, parkingArea: podium,
        parkingNote: 'podium floors at 30 m²/car (planning estimate)', far: counted / site.plotArea,
      },
    };
  } finally {
    S.free();
  }
}
