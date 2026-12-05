// Area limits (spec §4 step 5) and parking (B6). Pure arithmetic, no geometry kernel.
import { Y10 } from '../rules/y10';
import type { EngineOptions, RegimeLimits } from './types';
import { USES, perUseStalls } from '../rules/uses';

/** B3/H6 share of the plot that must stay open: 30% residential, 10% other buildings (rules/uses.ts). */
export const openShare = (opts: Pick<EngineOptions, 'use'>) => USES[opts.use ?? 'condo'].openSpaceShare;

export function gfaMaxPlan(plotArea: number, farBonus: number): number {
  return Y10.far * (1 + farBonus) * plotArea; // Z1 / Z2
}

/** Open-space requirement and resulting maximum coverage for a given GFA (B3/H6 vs Z3; R1 toggle). */
export function openSpace(plotArea: number, gfa: number, opts: EngineOptions) {
  const openReqZ3 = Y10.osrOfGfa * gfa;
  let openReqB3: number;
  let coverageMax: number;
  if (opts.openSpaceBase === 'plot') {
    openReqB3 = openShare(opts) * plotArea;
    coverageMax = plotArea - Math.max(openReqB3, openReqZ3);
  } else {
    // R1 alternative: open ≥ 30% of the largest floor; assume largest floor = ground coverage c.
    // A − c ≥ 0.3·c  →  c ≤ A / 1.3
    const cB3 = plotArea / (1 + openShare(opts));
    openReqB3 = plotArea - cB3;
    coverageMax = Math.min(cB3, plotArea - openReqZ3);
  }
  const openReq = Math.max(openReqB3, openReqZ3);
  const openBinding: 'B3' | 'Z3' = openReqZ3 > openReqB3 ? 'Z3' : 'B3';
  return { openReqB3, openReqZ3, openReq, openBinding, coverageMax };
}

export function regimeLimits(
  regime: 'LOW' | 'HIGH',
  plotArea: number,
  W: number,
  footprintArea: number,
  opts: EngineOptions,
): RegimeLimits {
  const plan = gfaMaxPlan(plotArea, opts.farBonus);
  let gfaCap = plan;
  let gfaCapBy = opts.farBonus > 0 ? 'Z2' : 'Z1';
  let gfaCapNote = `FAR ${(Y10.far * (1 + opts.farBonus)).toFixed(1)} × ${fmt(plotArea, Math.abs(plotArea - Math.round(plotArea)) < 0.05 ? 0 : 1)} m²`;
  if (regime === 'LOW' && Y10.elbGfa < gfaCap) {
    gfaCap = Y10.elbGfa;
    gfaCapBy = 'C2';
    gfaCapNote = 'must stay below 10,000 m² to remain LOW (C2)';
  }
  if (regime === 'HIGH') {
    const h5 = Y10.h5FarCap * plotArea;
    if (h5 < gfaCap) {
      gfaCap = h5;
      gfaCapBy = 'H5';
      gfaCapNote = 'MR 33 FAR 10 cap';
    }
    if (W < Y10.h1MinRoadLarge && Y10.h1LargeGfa < gfaCap) {
      gfaCap = Y10.h1LargeGfa;
      gfaCapBy = 'H1';
      gfaCapNote = `road W = ${W.toFixed(1)} m < 18 m → GFA ≤ 30,000 m² (H1)`;
    }
  }
  const os = openSpace(plotArea, gfaCap, opts);
  const coverageEffective = Math.max(0, Math.min(footprintArea, os.coverageMax));
  const coverageBinding: RegimeLimits['coverageBinding'] = footprintArea <= os.coverageMax ? 'geometry' : os.openBinding;
  return { gfaCap, gfaCapBy, gfaCapNote, ...os, footprintArea, coverageEffective, coverageBinding };
}

export interface ParkingResult {
  stalls: number;
  parkingArea: number;
  nonParkingArea: number;
}

/**
 * B6 (R8 working assumption): N = ceil(GFA excluding parking / 120), ~30 m² of floor per car.
 * `parkingInside = true`: `area` is a total floor-area budget that must also hold the parking
 * (R2: parking counts toward FAR). Solves N = ceil((area − 30N) / 120) for the smallest N.
 * `parkingInside = false`: `area` is the non-parking floor area; parking is added on top.
 */
export function parkingFor(area: number, parkingInside: boolean): ParkingResult {
  const per = Y10.parkingAreaPerStall, base = Y10.parkingGfaPerStall;
  if (area <= 0) return { stalls: 0, parkingArea: 0, nonParkingArea: 0 };
  if (!parkingInside) {
    const stalls = Math.ceil(area / base - 1e-9);
    return { stalls, parkingArea: stalls * per, nonParkingArea: area };
  }
  let n = Math.max(0, Math.floor(area / (base + per)) - 1);
  while (n < Math.ceil((area - per * n) / base - 1e-9)) n++;
  return { stalls: n, parkingArea: n * per, nonParkingArea: area - n * per };
}

export interface ParkingRequirement {
  stalls: number;
  byArea: number; // ceil(areaBasis / 120)
  byUnits: number; // per-use spaces (condo units, office 1/60 m², retail 1/20 m², hotel room bands)
  perUseNote: string;
  basisArea: number;
  units: number;
  unitsCounted: number;
}

/**
 * B6 (spec rev.): N = max(ceil(areaBasis / 120), N_condo).
 * - areaBasis: 'gfa_excluding_parking' → nonParking; 'total_gfa' → nonParking + parkingArea.
 * - N_condo: 'units_ge_60' → units of ≥ 60 m² only; 'all_units' → every unit.
 * Units are modelled as `units` of uniform size `unitSize` (simplification, see NOTES.md).
 * If `parkingArea` is undefined the parking is sized to the requirement (30 m² per car, a
 * planning estimate), which matters only for the 'total_gfa' basis (circular, solved iteratively).
 */
export function requiredStalls(
  nonParking: number,
  units: number,
  unitSize: number,
  opts: Pick<EngineOptions, 'condoUnitInterpretation' | 'areaBasis'> & Partial<Pick<EngineOptions, 'use'>>,
  parkingArea?: number,
  retailArea = 0,
): ParkingRequirement {
  const use = opts.use ?? 'condo';
  const residentialUnits = use === 'condo' || use === 'apartment' || use === 'mixed';
  const unitsCounted = !residentialUnits ? 0 : opts.condoUnitInterpretation === 'all_units' ? units : unitSize >= 60 ? units : 0;
  const perUse = perUseStalls(use, nonParking - retailArea, units, unitsCounted, retailArea);
  const per = Y10.parkingAreaPerStall, base = Y10.parkingGfaPerStall;
  const calc = (pa: number) => {
    const basisArea = opts.areaBasis === 'total_gfa' ? nonParking + pa : nonParking;
    const byArea = Math.ceil(basisArea / base - 1e-9);
    return { basisArea, byArea, stalls: Math.max(byArea, perUse.stalls) };
  };
  if (parkingArea !== undefined) {
    const c = calc(parkingArea);
    return { ...c, byUnits: perUse.stalls, perUseNote: perUse.note, units, unitsCounted };
  }
  // Parking sized to the requirement. With the total-area basis the ratio is circular:
  // N = ceil((A_other + a_car·N) / 120)  →  N = ceil(A_other / (120 − a_car))  (spec B6).
  const byArea = opts.areaBasis === 'total_gfa' ? Math.ceil(nonParking / (base - per) - 1e-9) : Math.ceil(nonParking / base - 1e-9);
  const stalls = Math.max(byArea, perUse.stalls);
  const basisArea = opts.areaBasis === 'total_gfa' ? nonParking + stalls * per : nonParking;
  return { stalls, byArea, basisArea, byUnits: perUse.stalls, perUseNote: perUse.note, units, unitsCounted };
}

const NF = new Map<number, Intl.NumberFormat>();
export function fmt(x: number, digits = 0): string {
  let f = NF.get(digits);
  if (!f) { f = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }); NF.set(digits, f); }
  return f.format(x);
}
