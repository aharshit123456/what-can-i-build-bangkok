import type { Vec2 } from '../geo/projection';
import type { MeshData, Polys } from './geometry';
import type { BuildingUse } from '../rules/uses';

export type Regime = 'LOW' | 'HIGH';

export interface EngineOptions {
  /** Building type (rules/uses.ts): open-space share, parking, EIA and the Z6 use gate depend on it. */
  use: BuildingUse;
  /** Z6: the user confirms the site is within 500 m of a BTS/MRT platform edge (plan ข้อ 37). No station data in v1. */
  nearStation: boolean;
  /** R1: base of the 30% building-control open space. Working assumption: 'plot'. */
  openSpaceBase: 'plot' | 'largestFloor';
  /** R2: parking floor area counts toward FAR/GFA. Working assumption: true. */
  parkingCountsTowardFAR: boolean;
  /** Z2: FAR bonus fraction, 0 or 0.2. */
  farBonus: number;
  /** B6 / R8: which condo units need one space each. Default: only units ≥ 60 m². */
  condoUnitInterpretation: 'units_ge_60' | 'all_units';
  /** B6 / R8: floor-area basis of the 1-per-120 m² ratio. Default (spec rev. 2): total floor area incl. parking. */
  areaBasis: 'gfa_excluding_parking' | 'total_gfa';
  /** Z4 / R18: planted ≥ 50% of the open space provided (default, literal) or of the required minimum (toggle). */
  plantedBase: 'provided' | 'required';
}

export const DEFAULT_OPTIONS: EngineOptions = {
  use: 'condo',
  nearStation: false,
  openSpaceBase: 'plot',
  parkingCountsTowardFAR: true,
  farBonus: 0,
  condoUnitInterpretation: 'units_ge_60',
  areaBasis: 'total_gfa',
  plantedBase: 'provided', // R18: literal reading by default; toggle in the Z4 inspector switches to 'required'
};

export interface SiteInput {
  /** Plot ring in local metres (x east, y north), open (no closing duplicate), either winding. */
  plot: Vec2[];
  /** Index i of the frontage edge plot[i] → plot[i+1]. */
  frontEdge: number;
  /** Road right-of-way W in metres. */
  roadWidth: number;
  options: EngineOptions;
}

export interface OutlineSeg {
  a: Vec2;
  b: Vec2;
  /** colour key, see RULE_COLORS */
  rule: string;
}

export interface FootprintBand {
  label: string;
  zFrom: number;
  zTo: number;
  polys: Polys;
  area: number;
}

export interface RegimeLimits {
  gfaCap: number;
  gfaCapBy: string; // rule id that sets the cap
  gfaCapNote: string;
  openReqB3: number;
  openReqZ3: number;
  openReq: number;
  openBinding: 'B3' | 'Z3';
  coverageMax: number; // from open-space rules at gfaCap
  footprintArea: number; // geometric footprint (largest band)
  coverageEffective: number; // min of the two
  coverageBinding: 'geometry' | 'B3' | 'Z3';
}

export interface RegimeResult {
  regime: Regime;
  allowed: boolean;
  reason?: string; // why not allowed
  bands: FootprintBand[];
  outline: OutlineSeg[];
  corridor?: Polys;
  mesh: MeshData | null;
  volume: number;
  heightCap: number | null; // slab height cap (LOW: 23)
  topHeight: number; // highest z of the envelope
  limits: RegimeLimits;
  /** Raw footprint polygons used by the designs (the band designs should sit in). */
  designBase: Polys;
}

export interface SkyPlane {
  k: number;
  W: number;
  /** a point on the frontage line (road boundary near the plot) */
  a: Vec2;
  /** unit vector along the frontage edge */
  t: Vec2;
  /** unit inward normal (from road into plot) */
  u: Vec2;
  /** far road boundary, the frontage segment shifted outward by W */
  farEdge: [Vec2, Vec2];
  /** max distance d of any plot vertex from the frontage line */
  dMax: number;
  /** min distance along t of plot vertices relative to a (for drawing) */
  tMin: number;
  tMax: number;
}

export interface SiteResult {
  ring: Vec2[];
  ccw: boolean;
  plotArea: number;
  perimeter: number;
  frontEdge: number;
  frontageLength: number;
  W: number;
  b1: number;
  b1Case: string;
  sky: SkyPlane;
  gfaMaxPlan: number;
  low: RegimeResult;
  high: RegimeResult;
  options: EngineOptions;
  ms: number;
}

export function skyHeightAt(sky: SkyPlane, d: number): number {
  return sky.k * (sky.W + d);
}
