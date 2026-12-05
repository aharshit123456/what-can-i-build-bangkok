// Guided editor state (design-library spec §5): a design as local bands, checked live; band operations; undo/redo.
// Pure functions: React only holds the History.
import { evaluateDesign, type DesignResult } from '../engine/check';
import type { SiteResult } from '../engine/types';
import { Scope, area, cs, toPolys, type Polys } from '../engine/geometry';
import type { Vec2 } from '../geo/projection';
import { isSelfIntersecting } from '../geo/polygon';
import { floorsOfBands, toBandSpecs } from '../design/bands';
import type { BandSpec, BandUse } from '../design/format';
import type { LocalBand } from '../design/presets';

export interface EditBand extends BandSpec {
  /** z0 follows the top of the band below (unlocked = typed by hand) */
  auto: boolean;
}

export interface EditDesign {
  name: string;
  /** what it was started from: 'preset:<id>', 'blank', 'mine:<id>', 'import' */
  from: string;
  bands: EditBand[];
  unitSize: number;
  basementParking: 'auto' | number;
}

export const top = (b: BandSpec) => b.z0 + b.floors * b.floorHeight;
const signed = (r: Vec2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** Recompute z0 of auto bands: each sits on the band before it in the list (the first auto band at ground). */
export function restack(bands: EditBand[]): EditBand[] {
  const out: EditBand[] = [];
  for (const b of bands) {
    if (!b.auto) { out.push(b); continue; }
    const prev = out[out.length - 1];
    const z0 = prev ? top(prev) : 0;
    out.push(Math.abs(z0 - b.z0) < 1e-9 ? b : { ...b, z0 });
  }
  return out;
}

/** Bands from preset/engine bands; a band counts as auto-stacked if it sits exactly on the band before it. */
export function editBandsOf(bands: BandSpec[]): EditBand[] {
  return bands.map((b, i) => ({ ...b, holes: b.holes?.length ? b.holes : undefined, auto: i > 0 && Math.abs(b.z0 - top(bands[i - 1])) < 1e-6 }));
}

export function editDesignOf(name: string, from: string, bands: LocalBand[], unitSize: number, basementParking: 'auto' | number): EditDesign {
  return { name, from, bands: editBandsOf(toBandSpecs(bands)), unitSize, basementParking };
}

/** One band = the largest piece of the low-rise design base, one floor. */
export function blankDesign(site: SiteResult, floorHeight: number, unitSize: number): EditDesign {
  const base = site.low.designBase.length ? site.low.designBase : site.high.designBase;
  const ring = largestOuter(base) ?? [];
  return {
    name: 'My design', from: 'blank', unitSize, basementParking: 'auto',
    bands: [{ name: 'Floors', outline: ring, z0: 0, floors: 1, floorHeight, use: 'residential', auto: false }],
  };
}

function largestOuter(polys: Polys): Vec2[] | null {
  let best: Vec2[] | null = null, ba = 0;
  for (const r of polys) { const a = signed(r as Vec2[]); if (a > ba) { ba = a; best = r as Vec2[]; } }
  return best;
}

/** Polys → one band outline (largest outer ring) and the holes inside it. Null if nothing is left. */
export function outlineOf(polys: Polys): { outline: Vec2[]; holes?: Vec2[][]; pieces: number } | null {
  const outers = polys.filter((r) => signed(r as Vec2[]) > 1e-6);
  const o = largestOuter(polys);
  if (!o || signed(o) < 1) return null;
  const inside = (p: Vec2, r: Vec2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const holes = polys.filter((r) => signed(r as Vec2[]) < -1e-6 && inside(r[0] as Vec2, o)) as Vec2[][];
  return { outline: o.map((p) => [p[0], p[1]] as Vec2), holes: holes.length ? holes.map((h) => h.map((p) => [p[0], p[1]] as Vec2)) : undefined, pieces: outers.length };
}

export const bandPolysOf = (b: BandSpec): Polys => {
  const o = signed(b.outline as Vec2[]) >= 0 ? b.outline : [...b.outline].reverse();
  const hs = (b.holes ?? []).map((h) => (signed(h as Vec2[]) <= 0 ? h : [...h].reverse()));
  return [o, ...hs] as Polys;
};
export const bandArea = (b: BandSpec): number => { const S = new Scope(); try { return area(cs(S, bandPolysOf(b))); } finally { S.free(); } };

/** Apply a CrossSection operation to a band's outline. Returns null when nothing is left. */
export function reshape(b: EditBand, op: (S: Scope, c: ReturnType<typeof cs>) => ReturnType<typeof cs>): { band: EditBand; pieces: number } | null {
  const S = new Scope();
  try {
    const r = outlineOf(toPolys(op(S, cs(S, bandPolysOf(b)))));
    if (!r) return null;
    return { band: { ...b, outline: r.outline, holes: r.holes }, pieces: r.pieces };
  } finally {
    S.free();
  }
}

/** The regime's design base: the area a floor may occupy before height limits (spec §5 "fit to envelope"). */
export const designBaseOf = (site: SiteResult, regime: 'LOW' | 'HIGH'): Polys => (regime === 'HIGH' ? site.high.designBase : site.low.designBase);

export const fitToBase = (site: SiteResult, b: EditBand, regime: 'LOW' | 'HIGH') =>
  reshape(b, (S, c) => S.t(c.intersect(cs(S, designBaseOf(site, regime)))));
export const insetBand = (b: EditBand, m: number) => reshape(b, (S, c) => S.t(c.offset(-m, 'Miter', 2)));

/** Area of the band outside the polygon set (m²). */
export function areaOutside(b: BandSpec, polys: Polys): number {
  const S = new Scope();
  try { return area(S.t(cs(S, bandPolysOf(b)).subtract(cs(S, polys)))); } finally { S.free(); }
}

export function validOutline(ring: Vec2[]): string | null {
  if (ring.length < 3) return 'An outline needs at least 3 corners.';
  if (isSelfIntersecting(ring)) return 'The outline crosses itself. Move a corner so the edges do not cross.';
  if (Math.abs(signed(ring)) < 1) return 'The outline has no area.';
  return null;
}

export function evaluateEdit(site: SiteResult, d: EditDesign, withMesh = true): DesignResult {
  const usable = d.bands.filter((b) => b.floors > 0 && b.outline.length >= 3);
  return evaluateDesign(site, {
    id: 'edit', name: d.name, floors: floorsOfBands(usable), unitSize: d.unitSize, basementParking: d.basementParking, withMesh,
  });
}

// ---------------------------------------------------------------------------------------------------- band list ops

const uniqueName = (bands: BandSpec[], base: string) => {
  const names = new Set(bands.map((b) => b.name));
  if (!names.has(base)) return base;
  for (let k = 2; ; k++) if (!names.has(`${base} ${k}`)) return `${base} ${k}`;
};

export function addBandAbove(d: EditDesign, i: number): EditDesign {
  const b = d.bands[i];
  const nb: EditBand = { ...b, name: uniqueName(d.bands, b.use === 'parking' ? 'Parking' : 'Floors'), floors: 1, auto: true, use: b.use === 'parking' ? 'residential' : b.use };
  return withBands(d, [...d.bands.slice(0, i + 1), nb, ...d.bands.slice(i + 1)]);
}
export const removeBand = (d: EditDesign, i: number): EditDesign => withBands(d, d.bands.filter((_, k) => k !== i));
export function moveBand(d: EditDesign, i: number, dir: -1 | 1): EditDesign {
  const j = i + dir;
  if (j < 0 || j >= d.bands.length) return d;
  const bs = [...d.bands];
  [bs[i], bs[j]] = [bs[j], bs[i]];
  return withBands(d, bs);
}
export const updateBand = (d: EditDesign, i: number, patch: Partial<EditBand>): EditDesign => withBands(d, d.bands.map((b, k) => (k === i ? { ...b, ...patch } : b)));
export function copyOutlineFromBelow(d: EditDesign, i: number): EditDesign {
  if (i <= 0) return d;
  const below = d.bands[i - 1];
  return updateBand(d, i, { outline: below.outline.map((p) => [p[0], p[1]] as [number, number]), holes: below.holes?.map((h) => h.map((p) => [p[0], p[1]] as [number, number])) });
}
export const withBands = (d: EditDesign, bands: EditBand[]): EditDesign => ({ ...d, bands: restack(bands) });

export const BAND_USE_LABEL: Record<BandUse, string> = { residential: 'main use', parking: 'parking', retail: 'shops' };

// ---------------------------------------------------------------------------------------------------- history

export interface History { past: EditDesign[]; present: EditDesign; future: EditDesign[] }
export const HISTORY_CAP = 50;
export const startHistory = (d: EditDesign): History => ({ past: [], present: d, future: [] });
export function push(h: History, d: EditDesign): History {
  if (d === h.present) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_CAP), present: d, future: [] };
}
export const undo = (h: History): History => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h);
export const redo = (h: History): History => (h.future.length ? { past: [...h.past, h.present].slice(-HISTORY_CAP), present: h.future[0], future: h.future.slice(1) } : h);
/** Replace the present without a new undo step (e.g. while a corner is being dragged). */
export const replace = (h: History, d: EditDesign): History => ({ ...h, present: d });
