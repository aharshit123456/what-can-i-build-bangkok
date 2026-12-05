// Spec §5: two parametric concept designs. They only place floors; every check is done by evaluateDesign.
import type { CrossSection } from 'manifold-3d';
import { Y10 } from '../rules/y10';
import { Scope, area, cs, halfPlane, toPolys } from './geometry';
import { requiredStalls } from './limits';
import { USES, useGate } from '../rules/uses';
import type { SiteResult } from './types';
import { evaluateDesign, type Floor, type DesignResult } from './check';
import { dForHeight, shrinkTo, rearPart } from './shapes';
import { fmt } from './limits';

export type { Floor, CheckStatus, CheckRow, DesignResult, DesignStats, OpenSpaceBreakdown, DesignInput } from './check';
export { evaluateDesign } from './check';

export interface DesignParams {
  ftfLow: number; // A floor-to-floor
  podiumFloors: number; // B
  ftfPodium: number;
  ftfTower: number;
  towerPlate: number; // target tower floor plate, m²
  unitSize: number; // uniform gross unit size, m² (B6 N_condo, B7)
}
export const DEFAULT_DESIGN_PARAMS: DesignParams = { ftfLow: 2.9, podiumFloors: 4, ftfPodium: 3.0, ftfTower: 3.1, towerPlate: 750, unitSize: Y10.defaultUnitSize };

const m2 = (x: number) => `${fmt(x)} m²`;

/**
 * Designs A and B are pure functions of (site, params): the app builds them for the cards and the 3D view, and the
 * starter library builds them again (presets 'A', 'B', 'mistake-over-far'). Remember the last few per site object so
 * the same design is not rebuilt on every edit. A design asked for without a mesh is the meshed one with
 * `mesh: null` (the mesh is the only field `withMesh` changes); a cached meshless one is rebuilt when a mesh is asked for.
 */
const memo = new WeakMap<SiteResult, Map<string, { mesh?: DesignResult; bare?: DesignResult }>>();
const MEMO_PER_SITE = 6;
function memoised(which: 'A' | 'B', site: SiteResult, p: DesignParams, withMesh: boolean, build: () => DesignResult): DesignResult {
  let bySite = memo.get(site);
  if (!bySite) memo.set(site, (bySite = new Map()));
  const key = `${which}|${p.ftfLow}|${p.podiumFloors}|${p.ftfPodium}|${p.ftfTower}|${p.towerPlate}|${p.unitSize}`;
  let e = bySite.get(key);
  if (!e) {
    if (bySite.size >= MEMO_PER_SITE) bySite.delete(bySite.keys().next().value!);
    bySite.set(key, (e = {}));
  }
  if (withMesh) return (e.mesh ??= build());
  return (e.bare ??= e.mesh ? { ...e.mesh, mesh: null } : build());
}

export function designA(site: SiteResult, p: DesignParams, withMesh = true): DesignResult {
  return memoised('A', site, p, withMesh, () => buildA(site, p, withMesh));
}
export function designB(site: SiteResult, p: DesignParams, withMesh = true): DesignResult {
  return memoised('B', site, p, withMesh, () => buildB(site, p, withMesh));
}

function buildA(site: SiteResult, p: DesignParams, withMesh: boolean): DesignResult {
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
    const { floors, binding, note } = res;
    return evaluateDesign(site, {
      id: 'A', name: 'Low-rise block', floors, unitSize: p.unitSize, basementParking: 'auto',
      binding: { rule: binding, note }, regimeHint: 'LOW', withMesh,
    });
  } finally {
    S.free();
  }
}

function buildB(site: SiteResult, p: DesignParams, withMesh: boolean): DesignResult {
  const S = new Scope();
  try {
    const sky = site.sky, high = site.high, lim = high.limits;
    const R2 = site.options.parkingCountsTowardFAR;
    const cap = lim.gfaCap;
    const floors: Floor[] = [];
    let binding = '', note = '';
    let podium = 0, tower = 0, retail = 0;
    const use = site.options.use, prof = USES[use];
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
    return evaluateDesign(site, {
      id: 'B', name: 'Tower on podium', floors, unitSize: p.unitSize, basementParking: 0,
      binding: { rule: binding, note }, regimeHint: 'HIGH', towerPlate: p.towerPlate, withMesh,
    });
  } finally {
    S.free();
  }
}
