// Starter library (spec §3): 20 deterministic preset designs, built for whatever plot is loaded and each
// checked with evaluateDesign. Same plot, same output. Presets only place floors; they never decide a verdict.
import { canonicalId } from './ids';
import type { CrossSection } from 'manifold-3d';
import { Scope, area, cs, emptyCS, halfPlane, insetPerEdge, toPolys, unionCS, type Polys } from '../engine/geometry';
import { evaluateDesign, type DesignResult, type Floor } from '../engine/check';
import { designA, designB, type DesignParams } from '../engine/designs';
import { dForHeight, dOf, shrinkTo, rearPart, largestFootprintForPlanting } from '../engine/shapes';
import { requiredStalls, openShare } from '../engine/limits';
import { USES, useGate } from '../rules/uses';
import { Y10 } from '../rules/y10';
import type { SiteResult } from '../engine/types';
import type { Vec2 } from '../geo/projection';

/** A band in local metres: `polys` may hold several parts and holes (manifold orientation). */
export interface LocalBand {
  name: string;
  polys: Polys;
  z0: number;
  floors: number;
  floorHeight: number;
  use: Floor['use'];
}

export type Family = 'low' | 'high' | 'lesson';

export interface PresetDesign {
  bands: LocalBand[];
  basementParking: 'auto' | number;
  binding?: { rule: string; note: string };
  regimeHint?: 'LOW' | 'HIGH';
  towerPlate?: number | null;
  notes?: string;
}

export interface Preset {
  id: string;
  alias?: string;
  name: string;
  family: Family;
  intent: string;
  build(c: Ctx): PresetDesign | { result: DesignResult } | { notApplicable: string };
}

export interface PresetResult {
  id: string;
  name: string;
  family: Family;
  intent: string;
  design: DesignResult | null;
  bands: LocalBand[];
  notes: string;
  notApplicable?: string;
  error?: string;
}

interface Ctx {
  S: Scope;
  site: SiteResult;
  dp: DesignParams;
  /** build the 3D mesh (only for designs that will be drawn) */
  withMesh?: boolean;
}

// ------------------------------------------------------------------------------------------------ helpers

const MIN_PLATE = 30;

/** Floors of a list of bands, bottom-up. */
export function floorsOf(bands: LocalBand[]): Floor[] {
  const S = new Scope();
  try {
    const out: Floor[] = [];
    for (const b of bands) {
      const a = area(cs(S, b.polys));
      for (let i = 0; i < b.floors; i++) out.push({ z0: b.z0 + i * b.floorHeight, h: b.floorHeight, polys: b.polys, area: a, use: b.use, band: b.name });
    }
    return out.sort((x, y) => x.z0 - y.z0);
  } finally {
    S.free();
  }
}

/** Bands from per-floor results (consecutive floors with the same plate merge into one band). */
export function bandsFromFloors(floors: Floor[], names: (f: Floor, i: number) => string = (f) => f.use): LocalBand[] {
  const out: LocalBand[] = [];
  floors.forEach((f, i) => {
    // any band that ends where this floor starts, with the same plate and use (bands side by side interleave in z order)
    const open = out.find((b) => b.use === f.use && Math.abs(b.floorHeight - f.h) < 1e-9 && Math.abs(b.z0 + b.floors * b.floorHeight - f.z0) < 1e-6 && samePolys(b.polys, f.polys));
    if (open) open.floors++;
    else out.push({ name: names(f, i), polys: f.polys, z0: f.z0, floors: 1, floorHeight: f.h, use: f.use });
  });
  // name repeated bands distinctly
  const seen = new Map<string, number>();
  for (const b of out) { const n = (seen.get(b.name) ?? 0) + 1; seen.set(b.name, n); if (n > 1) b.name = `${b.name} · step ${n}`; }
  return out;
}

function samePolys(a: Polys, b: Polys): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) return false;
    for (let j = 0; j < a[i].length; j++) if (Math.abs(a[i][j][0] - b[i][j][0]) > 1e-6 || Math.abs(a[i][j][1] - b[i][j][1]) > 1e-6) return false;
  }
  return true;
}

/** Plate of `base` that clears the sky plane for a floor whose top (with parapet) is at ztop. */
function skyPlate(c: Ctx, base: CrossSection, ztop: number): CrossSection {
  return c.S.t(base.intersect(halfPlane(c.S, c.site.sky.a, c.site.sky.u, dForHeight(c.site.sky, ztop + Y10.parapet))));
}

/** Strip of `base` between distances d0 and d1 from the frontage line. */
function strip(c: Ctx, base: CrossSection, d0: number, d1: number): CrossSection {
  const { a, u } = c.site.sky;
  return c.S.t(c.S.t(base.intersect(halfPlane(c.S, a, u, d0))).subtract(halfPlane(c.S, a, u, d1)));
}

/** Strip of `base` across the frontage direction t: t-coordinate between t0 and t1 (relative to sky.a). */
function sideStrip(c: Ctx, base: CrossSection, t0: number, t1: number): CrossSection {
  const { a, t } = c.site.sky;
  return c.S.t(c.S.t(base.intersect(halfPlane(c.S, a, t, t0))).subtract(halfPlane(c.S, a, t, t1)));
}

function range(c: Ctx, polys: Polys, axis: Vec2): [number, number] {
  if (!polys.length) return [0, 0];
  let lo = Infinity, hi = -Infinity;
  for (const r of polys) for (const p of r) {
    const v = (p[0] - c.site.sky.a[0]) * axis[0] + (p[1] - c.site.sky.a[1]) * axis[1];
    lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  return [lo, hi];
}

/** Front part of `cs0` (towards the road) with area ≈ target. */
function frontPart(c: Ctx, cs0: CrossSection, target: number): CrossSection {
  if (area(cs0) <= target) return cs0;
  const [lo0, hi0] = range(c, toPolys(cs0), c.site.sky.u);
  let lo = lo0, hi = hi0, best = cs0;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const s = strip(c, cs0, lo0 - 1, mid);
    if (area(s) >= target) { hi = mid; best = s; } else lo = mid;
  }
  return best;
}

/** Which caps a running total breaks (LOW or HIGH rules), using the same arithmetic as evaluateDesign. */
function budget(c: Ctx, regime: 'LOW' | 'HIGH', res: number, ret: number, park: number, slab: number, basement: 'auto' | number): string | null {
  const { site, dp } = c, opts = site.options;
  const prof = USES[opts.use];
  const units = prof.unit ? Math.floor(res / dp.unitSize) : 0;
  const nonParking = res + ret;
  let bs: number;
  if (basement === 'auto' && park === 0) bs = requiredStalls(nonParking, units, dp.unitSize, opts, undefined, ret).stalls;
  else if (basement === 'auto') {
    bs = 0;
    const floorStalls = Math.floor(park / Y10.parkingAreaPerStall + 1e-9);
    for (let i = 0; i < 8; i++) {
      const need = Math.max(0, requiredStalls(nonParking, units, dp.unitSize, opts, park + bs * Y10.parkingAreaPerStall, ret).stalls - floorStalls);
      if (need === bs) break;
      bs = need;
    }
  } else bs = basement;
  const total = nonParking + park + bs * Y10.parkingAreaPerStall;
  const counted = opts.parkingCountsTowardFAR ? total : nonParking;
  const gate = useGate(opts.use, site.W, opts.nearStation, dp.unitSize);
  const gated = opts.use === 'mixed' ? ret : res;
  if (gated > gate.cap + 1e-6) return 'Z6';
  if (regime === 'LOW') {
    if (slab >= Y10.highRiseSlab) return 'C1';
    if (total >= Y10.elbGfa) return 'C2';
    if (counted > site.gfaMaxPlan + 1e-6) return opts.farBonus > 0 ? 'Z2' : 'Z1';
  } else {
    if (counted > site.high.limits.gfaCap + 1e-6) return site.high.limits.gfaCapBy;
    if (site.W < Y10.h1MinRoadLarge && total > Y10.h1LargeGfa) return 'H1';
  }
  return null;
}

interface StackOpts {
  regime: 'LOW' | 'HIGH';
  ftf: number;
  basement: 'auto' | number;
  /** plate for storey k (1-based) given its top height; null/empty = stop */
  plate: (k: number, ztop: number) => CrossSection;
  use?: (k: number) => Floor['use'];
  name?: (k: number) => string;
  z0?: number;
  maxFloors?: number;
  minArea?: number;
  /** floors already placed below (count toward the budget) */
  below?: { res: number; ret: number; park: number };
}

/** Stack storeys while the plate is big enough and no cap is broken. Returns per-floor bands + why it stopped. */
function stack(c: Ctx, o: StackOpts): { bands: LocalBand[]; binding: { rule: string; note: string } } {
  const bands: LocalBand[] = [];
  let res = o.below?.res ?? 0, ret = o.below?.ret ?? 0, park = o.below?.park ?? 0;
  const z0 = o.z0 ?? 0;
  const maxN = o.maxFloors ?? (o.regime === 'LOW' ? Math.floor((Y10.highRiseSlab - 1e-6 - z0) / o.ftf) : 150);
  let binding = { rule: o.regime === 'LOW' ? 'C1' : 'cap', note: o.regime === 'LOW' ? `${maxN} storeys fit under the 23 m slab limit` : `${maxN} storeys` };
  for (let k = 1; k <= maxN; k++) {
    const ztop = z0 + k * o.ftf;
    const p = o.plate(k, ztop);
    const ar = area(p);
    if (ar < (o.minArea ?? MIN_PLATE)) { binding = { rule: 'B2', note: `the plate falls below ${fmt0(o.minArea ?? MIN_PLATE)} m² at storey ${k} (sky plane)` }; break; }
    const use = o.use?.(k) ?? 'residential';
    const nr = res + (use === 'residential' ? ar : 0), nt = ret + (use === 'retail' ? ar : 0), np = park + (use === 'parking' ? ar : 0);
    const broke = budget(c, o.regime, nr, nt, np, ztop, o.basement);
    if (broke) { binding = { rule: broke, note: `storey ${k} would break ${broke}` }; break; }
    bands.push({ name: o.name?.(k) ?? use, polys: toPolys(p), z0: ztop - o.ftf, floors: 1, floorHeight: o.ftf, use });
    res = nr; ret = nt; park = np;
  }
  return { bands: compress(bands), binding };
}
const fmt0 = (x: number) => Math.round(x).toLocaleString('en-US');

function compress(bands: LocalBand[]): LocalBand[] {
  return bandsFromFloors(floorsOf(bands), (f) => f.band ?? f.use);
}

function lowBase(c: Ctx): CrossSection {
  return shrinkTo(c.S, cs(c.S, c.site.low.designBase), c.site.low.limits.coverageMax);
}
function highBase(c: Ctx): CrossSection {
  return shrinkTo(c.S, cs(c.S, c.site.high.designBase), c.site.high.limits.coverageMax);
}
function lowUnavailable(c: Ctx): string | null {
  if (!c.site.low.designBase.length || area(lowBase(c)) < 50) return 'nothing usable is left of the plot after the low-rise setbacks';
  return null;
}
function highUnavailable(c: Ctx): string | null {
  if (!c.site.high.designBase.length || area(highBase(c)) < 100) return 'nothing is left of the plot after the 6 m high-rise setbacks (H3)';
  if (!c.site.high.allowed) return `high-rise not allowed here: ${c.site.high.reason?.replace(/^H1 fails: /, '') ?? 'H1'} (H1)`;
  return null;
}

/** Largest footprint (inset of base) whose permeable ground meets Z4 with a paved 6 m fire ring (HIGH). */
function z4Footprint(c: Ctx, base: CrossSection, paved: boolean): CrossSection {
  const { site } = c, A = site.plotArea, opts = site.options;
  const need = (fp: number) => Y10.plantedShareOfOsr * (opts.plantedBase === 'provided' ? A - fp : openShare(opts) * A) * 1.02;
  return largestFootprintForPlanting(c.S, base, site.ring, A, paved, need);
}

// ------------------------------------------------------------------------------------------------ presets

const lowStack = (c: Ctx, base: CrossSection, extra: Partial<StackOpts> = {}) =>
  stack(c, { regime: 'LOW', ftf: c.dp.ftfLow, basement: 'auto', plate: (_k, z) => skyPlate(c, base, z), name: () => 'Floors', ...extra });

const highTower = (c: Ctx, plate: CrossSection, extra: Partial<StackOpts> = {}, minFrac = 0.4) =>
  stack(c, { regime: 'HIGH', ftf: c.dp.ftfTower, basement: 'auto', plate: (_k, z) => skyPlate(c, plate, z), minArea: Math.max(MIN_PLATE, minFrac * area(plate)), name: () => 'Tower', ...extra });

export { LEGACY_IDS, canonicalId } from './ids';
export const PRESETS: Preset[] = [
  {
    id: 'A', alias: 'low-slab', name: 'Low-rise block', family: 'low',
    intent: 'The largest low-rise block under 23 m and 10,000 m² (today’s design A).',
    build: (c) => ({ result: designA(c.site, c.dp, c.withMesh) }),
  },
  {
    id: 'low-terraced', name: 'Terraced low-rise', family: 'low',
    intent: 'Steps back 3 m every two storeys to follow the sky plane, with roof terraces facing the road.',
    build: (c) => {
      const lowWhy = lowUnavailable(c);
      if (lowWhy) return { notApplicable: lowWhy };
      const base = lowBase(c);
      const r = lowStack(c, base, {
        plate: (k, z) => { const g = Math.floor((k - 1) / 2); const tierTop = Math.min(Y10.highRiseSlab - 0.01, (g + 1) * 2 * c.dp.ftfLow); void z; return strip(c, skyPlate(c, base, tierTop), dMin(c, base) + 3 * g, 1e4); },
        name: (k) => `Terrace ${Math.floor((k - 1) / 2) + 1}`,
      });
      return { bands: r.bands, basementParking: 'auto', binding: r.binding, regimeHint: 'LOW' };
    },
  },
  {
    id: 'low-courtyard', name: 'Courtyard block', family: 'low',
    intent: 'A perimeter block around a planted courtyard (plates ≥ 9 m deep): more planted ground for Z4.',
    build: (c) => {
      const lowWhy = lowUnavailable(c);
      if (lowWhy) return { notApplicable: lowWhy };
      const base = lowBase(c);
      const hole = c.S.t(base.offset(-9, 'Miter', 2));
      if (area(hole) < 60) return { notApplicable: 'the plot is too small for a courtyard with 9 m deep plates' };
      const ring = c.S.t(base.subtract(hole));
      const r = lowStack(c, ring, { name: () => 'Perimeter' });
      return { bands: r.bands, basementParking: 'auto', binding: r.binding, regimeHint: 'LOW' };
    },
  },
  {
    id: 'low-twin-bars', name: 'Twin bars', family: 'low',
    intent: 'Two bars parallel to the frontage with a planted gap between them.',
    build: (c) => {
      const lowWhy = lowUnavailable(c);
      if (lowWhy) return { notApplicable: lowWhy };
      const base = lowBase(c);
      const [d0, d1] = range(c, toPolys(base), c.site.sky.u);
      const gap = 8, depth = (d1 - d0 - gap) / 2;
      if (depth < 9) return { notApplicable: 'the plot is too shallow for two 9 m bars and an 8 m gap' };
      const bw = Math.min(14, depth);
      const front = strip(c, base, d0, d0 + bw), rear = strip(c, base, d1 - bw, d1 + 1);
      const r = lowStack(c, c.S.t(front.add(rear)), { name: () => 'Bars' });
      return { bands: r.bands, basementParking: 'auto', binding: r.binding, regimeHint: 'LOW' };
    },
  },
  {
    id: 'low-l-shape', name: 'L-shaped block', family: 'low',
    intent: 'An L hugging the rear and one side, leaving an open corner at the front.',
    build: (c) => {
      const lowWhy = lowUnavailable(c);
      if (lowWhy) return { notApplicable: lowWhy };
      const base = lowBase(c);
      const polys = toPolys(base);
      const [, d1] = range(c, polys, c.site.sky.u);
      const [t0] = range(c, polys, c.site.sky.t);
      const rear = strip(c, base, d1 - 12, d1 + 1);
      const side = sideStrip(c, base, t0 - 1, t0 + 12);
      const L = c.S.t(rear.add(side));
      if (area(L) < 100) return { notApplicable: 'the plot is too small for a 12 m deep L' };
      const r = lowStack(c, L, { name: () => 'L' });
      return { bands: r.bands, basementParking: 'auto', binding: r.binding, regimeHint: 'LOW' };
    },
  },
  {
    id: 'low-retail-base', name: 'Low-rise over shops', family: 'low',
    intent: 'Ground-floor retail with the main use above (Z6 decides whether the shops are allowed).',
    build: (c) => {
      const lowWhy = lowUnavailable(c);
      if (lowWhy) return { notApplicable: lowWhy };
      const r = lowStack(c, lowBase(c), { use: (k) => (k === 1 ? 'retail' : 'residential'), name: (k) => (k === 1 ? 'Shops' : 'Floors') });
      return { bands: r.bands, basementParking: 'auto', binding: r.binding, regimeHint: 'LOW' };
    },
  },
  {
    id: 'B', alias: 'tower-podium', name: 'Tower on podium', family: 'high',
    intent: 'Today’s design B: a parking podium filling inset(P, 6) and a tower at the rear. It shows the Z4 problem.',
    build: (c) => ({ result: designB(c.site, c.dp, c.withMesh) }),
  },
  {
    id: 'H-podium-tower-z4', name: 'Tower on a smaller podium', family: 'high',
    intent: 'Design B with the podium shrunk to the largest footprint that passes Z4; the missing stalls go to a basement.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const fp = z4Footprint(c, highBase(c), true);
      if (area(fp) < 100) return { notApplicable: 'no podium size leaves enough planted ground (Z4)' };
      const pod = stack(c, { regime: 'HIGH', ftf: c.dp.ftfPodium, basement: 'auto', plate: (_k, z) => skyPlate(c, fp, z), maxFloors: c.dp.podiumFloors, use: () => 'parking', name: () => 'Podium' });
      const podFloors = floorsOf(pod.bands);
      const park = podFloors.reduce((s, f) => s + f.area, 0);
      const z0 = podFloors.length ? Math.max(...podFloors.map((f) => f.z0 + f.h)) : 0;
      const tw = highTower(c, rearPart(c.S, fp, c.site.sky, c.dp.towerPlate), { z0, below: { res: 0, ret: 0, park } });
      return { bands: [...pod.bands, ...tw.bands], basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH', towerPlate: c.dp.towerPlate };
    },
  },
  {
    id: 'tower-point', name: 'Point tower', family: 'high',
    intent: 'A slim tower with no podium and all parking in a basement: the most planted ground.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const plate = rearPart(c.S, shrinkTo(c.S, highBase(c), Math.min(c.dp.towerPlate, area(z4Footprint(c, highBase(c), true)))), c.site.sky, c.dp.towerPlate);
      const tw = highTower(c, plate);
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-slab', name: 'Slab tower', family: 'high',
    intent: 'A long, thin tower (≤ 15 m deep) parallel to the frontage, at the rear, with basement parking.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const base = highBase(c);
      const [, d1] = range(c, toPolys(base), c.site.sky.u);
      const slab = strip(c, base, d1 - 15, d1 + 1);
      if (area(slab) < 150) return { notApplicable: 'the high-rise base is too narrow for a slab' };
      const tw = highTower(c, slab, { name: () => 'Slab' });
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-terraced', name: 'Terraced tower', family: 'high',
    intent: 'A tower in three steps that follow the sky plane, for a road-facing plot.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const base = shrinkTo(c.S, highBase(c), area(z4Footprint(c, highBase(c), true)));
      // three tiers: each tier's plate is cut where the sky plane sits at that tier's top
      const tierH = 8 * c.dp.ftfTower;
      const tw = stack(c, {
        regime: 'HIGH', ftf: c.dp.ftfTower, basement: 'auto', minArea: 150,
        plate: (k, z) => { const tier = Math.floor((k - 1) / 8); return skyPlate(c, base, tier < 3 ? Math.max(z, (tier + 1) * tierH) : z); },
        name: (k) => `Step ${Math.min(3, Math.floor((k - 1) / 8) + 1)}`,
      });
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-max-height', name: 'Tallest tower', family: 'high',
    intent: 'The tallest tower the GFA cap allows, on the smallest viable plate (400 m²).',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const plate = rearPart(c.S, highBase(c), c.site.sky, 400);
      const tw = highTower(c, plate, {}, 0.6);
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-max-gfa', name: 'Most floor area that passes', family: 'high',
    intent: 'The largest GFA that passes: plate size swept and every candidate re-checked with the full checklist.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const fpMax = Math.min(area(z4Footprint(c, highBase(c), true)), area(highBase(c)));
      let best: { d: PresetDesign; gfa: number } | null = null;
      for (const f of [1, 0.85, 0.7, 0.55, 0.4]) {
        const target = Math.max(300, fpMax * f);
        const tw = highTower(c, rearPart(c.S, highBase(c), c.site.sky, target));
        if (!tw.bands.length) continue;
        const d = evaluateDesign(c.site, { id: 'probe', name: '', floors: floorsOf(tw.bands), unitSize: c.dp.unitSize, basementParking: 'auto', withMesh: false });
        if (d.checklist.some((r) => r.status === 'fail')) continue;
        if (!best || d.countedGfa > best.gfa) best = { d: { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' }, gfa: d.countedGfa };
      }
      return best ? best.d : { notApplicable: 'no plate size in the sweep passes every check here' };
    },
  },
  {
    id: 'tower-midrise', name: 'Mid-rise, just over 23 m', family: 'high',
    intent: 'About 8–10 storeys, just past the 23 m line: the cheapest structure in the HIGH regime.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const plate = z4Footprint(c, highBase(c), true);
      if (area(plate) < 150) return { notApplicable: 'no footprint leaves enough planted ground (Z4)' };
      const n = Math.ceil((Y10.highRiseSlab + 0.01) / c.dp.ftfTower) + 1;
      const tw = highTower(c, plate, { maxFloors: n, name: () => 'Block' }, 0.5);
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding.rule === 'cap' ? { rule: 'C1', note: `${n} storeys: just over the 23 m line` } : tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-front', name: 'Tower at the front', family: 'high',
    intent: 'The tower at the front of the plot instead of the rear, to show what the sky plane costs.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const plate = frontPart(c, highBase(c), Math.min(c.dp.towerPlate, area(z4Footprint(c, highBase(c), true))));
      const tw = highTower(c, plate);
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH' };
    },
  },
  {
    id: 'tower-retail-podium', name: 'Tower on a retail podium', family: 'high',
    intent: 'Shops on the ground floor of a podium sized to pass Z4, parking above, the tower on top.',
    build: (c) => {
      const why = highUnavailable(c);
      if (why) return { notApplicable: why };
      const base = z4Footprint(c, highBase(c), true);
      if (area(base) < 100) return { notApplicable: 'no podium size leaves enough planted ground (Z4)' };
      const pod = stack(c, {
        regime: 'HIGH', ftf: c.dp.ftfPodium, basement: 'auto', plate: (_k, z) => skyPlate(c, base, z), maxFloors: Math.max(1, c.dp.podiumFloors),
        use: (k) => (k === 1 ? 'retail' : 'parking'), name: (k) => (k === 1 ? 'Shops' : 'Podium'),
      });
      const pf = floorsOf(pod.bands);
      const below = { res: 0, ret: pf.filter((f) => f.use === 'retail').reduce((s, f) => s + f.area, 0), park: pf.filter((f) => f.use === 'parking').reduce((s, f) => s + f.area, 0) };
      const z0 = pf.length ? Math.max(...pf.map((f) => f.z0 + f.h)) : 0;
      const tw = highTower(c, rearPart(c.S, base, c.site.sky, c.dp.towerPlate), { z0, below });
      return { bands: [...pod.bands, ...tw.bands], basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH', towerPlate: c.dp.towerPlate };
    },
  },
  {
    id: 'mistake-no-setback', name: 'Mistake: no setbacks', family: 'lesson',
    intent: 'The whole plot extruded to the FAR cap, ignoring setbacks. It shows why the envelope exists.',
    build: (c) => {
      const plot = cs(c.S, c.site.ring);
      const n = Math.max(1, Math.floor(c.site.gfaMaxPlan / Math.max(1, c.site.plotArea)));
      return { bands: [{ name: 'Whole plot', polys: toPolys(plot), z0: 0, floors: Math.min(150, n), floorHeight: c.dp.ftfLow, use: 'residential' }], basementParking: 'auto', notes: 'Ignores road and boundary setbacks, open space and the sky plane on purpose.' };
    },
  },
  {
    id: 'mistake-tower-narrow-soi', name: 'Mistake: tower on a narrow soi', family: 'lesson',
    intent: 'A tower on this road even if it is under 10 m wide. It fails H1 wherever the road is too narrow.',
    build: (c) => {
      if (!c.site.high.designBase.length) return { notApplicable: 'nothing is left after the 6 m high-rise setbacks' };
      const base = shrinkTo(c.S, cs(c.S, c.site.high.designBase), c.site.high.limits.coverageMax);
      const tw = highTower(c, rearPart(c.S, base, c.site.sky, c.dp.towerPlate));
      const notes = c.site.W >= Y10.h1MinRoad ? `This road is ${c.site.W.toFixed(1)} m wide (≥ 10 m), so this mistake doesn’t apply here.` : `This road is ${c.site.W.toFixed(1)} m wide: a high-rise needs ≥ 10 m (H1).`;
      return { bands: tw.bands, basementParking: 'auto', binding: tw.binding, regimeHint: 'HIGH', notes };
    },
  },
  {
    id: 'mistake-podium-over-fire-lane', name: 'Mistake: podium over the fire lane', family: 'lesson',
    intent: 'The podium built out to the 3 m side line for more parking. It roofs the 6 m fire road (H4).',
    build: (c) => {
      const plotCS = cs(c.S, c.site.ring);
      const base3 = insetPerEdge(c.S, plotCS, c.site.ring, c.site.ring.map((_, i) => (i === c.site.frontEdge ? Math.max(3, c.site.b1) : 3)));
      if (area(base3) < 100) return { notApplicable: 'the plot is too small' };
      const pod = stack(c, { regime: 'HIGH', ftf: c.dp.ftfPodium, basement: 0, plate: (_k, z) => skyPlate(c, base3, z), maxFloors: c.dp.podiumFloors, use: () => 'parking', name: () => 'Wide podium' });
      const pf = floorsOf(pod.bands);
      const park = pf.reduce((s, f) => s + f.area, 0);
      const z0 = pf.length ? Math.max(...pf.map((f) => f.z0 + f.h)) : 0;
      const hb = c.site.high.designBase.length ? shrinkTo(c.S, cs(c.S, c.site.high.designBase), c.site.high.limits.coverageMax) : base3;
      const tw = highTower(c, rearPart(c.S, hb, c.site.sky, c.dp.towerPlate), { z0, basement: 0, below: { res: 0, ret: 0, park } });
      return { bands: [...pod.bands, ...tw.bands], basementParking: 0, binding: tw.binding, regimeHint: 'HIGH', notes: 'The wider podium adds parking but sits in the 6 m fire road and paves more ground.' };
    },
  },
  {
    id: 'mistake-over-far', name: 'Mistake: over the FAR cap', family: 'lesson',
    intent: 'Design A with floors added until it exceeds the FAR cap (Z1).',
    build: (c) => {
      const a = designA(c.site, c.dp, false);
      if (!a.floors.length) return { notApplicable: 'design A has no floors on this plot' };
      const top = a.floors[a.floors.length - 1];
      const plate = top.polys, pa = top.area;
      const cap = c.site.gfaMaxPlan;
      const R2 = c.site.options.parkingCountsTowardFAR;
      let counted = a.countedGfa, extra = 0;
      while (counted <= cap * 1.02 && extra < 120) { extra++; counted += pa * (R2 ? 1.25 : 1); }
      const bands = [...bandsFromFloors(a.floors, () => 'A'), { name: 'Extra floors', polys: plate, z0: top.z0 + top.h, floors: extra, floorHeight: top.h, use: 'residential' as const }];
      return { bands, basementParking: 'auto', notes: 'Floors are added on top of design A until the floor area passes the FAR cap.' };
    },
  },
];

function dMin(c: Ctx, base: CrossSection): number {
  let m = Infinity;
  for (const r of toPolys(base)) for (const p of r) m = Math.min(m, dOf(c.site.sky, p));
  return m;
}

/** Build and check every preset. A preset that throws is reported as an error; the others are unaffected. */
export function runPresets(site: SiteResult, dp: DesignParams, withMesh: (id: string) => boolean = () => false): PresetResult[] {
  return PRESETS.map((p) => runPreset(p, site, dp, withMesh));
}

/**
 * runPresets spread over several tasks, so the browser can paint between presets: all 20 in one task took
 * up to 164 ms after an edit (profiled 2026-12-05), a visible hitch. Each slice runs whole presets for about
 * `sliceMs`, then yields. Results arrive once, in preset order, through `done`. Returns a cancel function.
 * While `paused()` is true no preset runs.
 */
export function runPresetsSliced(
  site: SiteResult, dp: DesignParams, done: (res: PresetResult[]) => void,
  withMesh: (id: string) => boolean = () => false, sliceMs = 8, paused: () => boolean = () => false,
): () => void {
  let cancelled = false;
  let i = 0;
  const out: PresetResult[] = [];
  const step = () => {
    if (cancelled) return;
    // `paused` (a plot corner is held): look again in 100 ms, without running a preset
    if (paused()) { setTimeout(step, 100); return; }
    const t0 = performance.now();
    while (i < PRESETS.length && performance.now() - t0 < sliceMs) out.push(runPreset(PRESETS[i++], site, dp, withMesh));
    if (i < PRESETS.length) yieldThen(step);
    else done(out);
  };
  yieldThen(step);
  return () => { cancelled = true; };
}

/** Run `f` in a new task without setTimeout's 4 ms clamp. */
function yieldThen(f: () => void): void {
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { ch.port1.close(); f(); };
  ch.port2.postMessage(null);
}

function runPreset(p: Preset, site: SiteResult, dp: DesignParams, withMesh: (id: string) => boolean): PresetResult {
  const base = { id: p.id, name: p.name, family: p.family, intent: p.intent, design: null, bands: [] as LocalBand[], notes: '' };
  const S = new Scope();
  try {
    const out = p.build({ S, site, dp, withMesh: withMesh(p.id) });
    if ('notApplicable' in out) return { ...base, notApplicable: out.notApplicable };
    if ('result' in out) {
      const d = out.result;
      return { ...base, design: d, bands: bandsFromFloors(d.floors, (f) => (f.use === 'parking' ? 'Podium' : f.use === 'retail' ? 'Shops' : p.id === 'B' ? 'Tower' : 'Floors')) };
    }
    const floors = floorsOf(out.bands);
    const d = evaluateDesign(site, {
      id: p.id, name: p.name, floors, unitSize: dp.unitSize, basementParking: out.basementParking,
      binding: out.binding && out.binding.rule !== 'cap' ? out.binding : out.binding?.rule === 'cap' ? { rule: 'B2', note: '150-storey guard reached' } : undefined,
      regimeHint: out.regimeHint, towerPlate: out.towerPlate ?? null, withMesh: withMesh(p.id),
    });
    return { ...base, design: d, bands: out.bands, notes: out.notes ?? '' };
  } catch (e) {
    return { ...base, error: typeof e === 'number' ? `geometry kernel error (${e})` : (e as Error).message ?? String(e) };
  } finally {
    S.free();
  }
}

export const PRESET_IDS = PRESETS.map((p) => p.id);
export function presetById(id: string): Preset | undefined {
  const c = canonicalId(id);
  return PRESETS.find((p) => p.id === c || p.alias === c);
}

void emptyCS; void unionCS;
