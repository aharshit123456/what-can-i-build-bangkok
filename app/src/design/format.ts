// bkk-design v1: the one interchange format for presets, the editor, imports, the agent and exports.
// A design is a list of bands; a band is a stack of identical floors (outline + optional holes) from z0.
// The validator is hand-written so its errors can name the band and the point the user has to fix.
import type { Vec2 } from '../geo/projection';
import { distPointSegment, pointInPolygon, pointInRing, segmentsIntersect, signedArea } from '../geo/polygon';
import { MAX_VERTICES } from '../geo/importPlot';
import { USE_ORDER, type BuildingUse } from '../rules/uses';

export const DESIGN_FORMAT = 'bkk-design';
export const DESIGN_CRS = ['EPSG:4326', 'EPSG:32647', 'EPSG:24047', 'local'] as const;
export type DesignCrs = (typeof DESIGN_CRS)[number];
export const BAND_USES = ['residential', 'parking', 'retail'] as const;
export type BandUse = (typeof BAND_USES)[number];

export const LIMITS = { maxVertices: MAX_VERTICES, maxBands: 60, maxNameLength: 120, maxFloors: 150, maxTotalFloors: 200, minFloorHeight: 2.4, maxFloorHeight: 8, minUnitSize: 10, maxUnitSize: 1000 };

export interface BandSpec {
  name: string;
  outline: [number, number][];
  holes?: [number, number][][];
  z0: number;
  floors: number;
  floorHeight: number;
  use: BandUse;
}

export interface DesignFile {
  format: 'bkk-design';
  version: 1;
  name: string;
  source: string;
  crs: DesignCrs;
  /** required iff crs = local: the drawing origin on the map; +x of the drawing is rotated ccw from east */
  anchor: { lng: number; lat: number; rotationDeg: number } | null;
  plot: [number, number][] | null;
  use?: BuildingUse;
  unitSize?: number;
  basementParking: 'auto' | number;
  bands: BandSpec[];
  notes?: string;
}

export type ValidateResult = { ok: true; file: DesignFile } | { ok: false; errors: string[] };

/** `Twin bars, 7 storeys` → `twin-bars-7-storeys.bkk-design.json` (keeps Thai and other letters). */
export function designFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return `${slug || 'design'}.${DESIGN_FORMAT}.json`;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const fmt = (v: unknown) => (v === undefined ? 'missing' : JSON.stringify(v)?.slice(0, 40) ?? String(v));

/** Approximate metres per coordinate unit, so geometry tolerances mean the same thing in every crs (an affine map keeps crossings and overlaps). */
function metricMap(crs: DesignCrs | null, ref: Vec2): (p: Vec2) => Vec2 {
  if (crs === 'EPSG:4326') {
    const kx = 111320 * Math.cos((ref[1] * Math.PI) / 180), ky = 110574;
    return (p) => [(p[0] - ref[0]) * kx, (p[1] - ref[1]) * ky];
  }
  return (p) => [p[0] - ref[0], p[1] - ref[1]];
}

/** Read an array of [x, y] pairs; drop a closing duplicate and repeated points. `idx` maps back to the input index. */
function readRing(v: unknown, label: string, errors: string[]): { pts: Vec2[]; idx: number[] } | null {
  if (!Array.isArray(v)) { errors.push(`${label}: expected an array of [x, y] points, got ${fmt(v)}`); return null; }
  const bad: number[] = [];
  v.forEach((p, i) => { if (!Array.isArray(p) || p.length !== 2 || !isNum(p[0]) || !isNum(p[1])) bad.push(i); });
  if (bad.length) {
    errors.push(`${label}[${bad[0]}]: expected [x, y] with two finite numbers, got ${fmt(v[bad[0]])}` + (bad.length > 1 ? ` (and ${bad.length - 1} more bad point(s))` : ''));
    return null;
  }
  const same = (a: Vec2, b: Vec2) => Math.abs(a[0] - b[0]) <= 1e-9 && Math.abs(a[1] - b[1]) <= 1e-9;
  const pts: Vec2[] = [], idx: number[] = [];
  (v as Vec2[]).forEach((p, i) => { if (!pts.length || !same(pts[pts.length - 1], p)) { pts.push([p[0], p[1]]); idx.push(i); } });
  while (pts.length > 1 && same(pts[0], pts[pts.length - 1])) { pts.pop(); idx.pop(); }
  return { pts, idx };
}

/** Shape checks on a cleaned ring; `toM` maps to approximate metres. */
function checkRing(r: { pts: Vec2[]; idx: number[] }, label: string, toM: (p: Vec2) => Vec2, errors: string[]): boolean {
  const n = r.pts.length;
  if (n < 3) { errors.push(`${label}: needs at least 3 distinct points, got ${n}`); return false; }
  if (n > LIMITS.maxVertices) { errors.push(`${label}: ${n} points; the limit is ${LIMITS.maxVertices}`); return false; }
  const m = r.pts.map(toM);
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue;
      if (segmentsIntersect(m[i], m[(i + 1) % n], m[j], m[(j + 1) % n])) {
        const e = (k: number) => `${r.idx[k]}→${r.idx[(k + 1) % n]}`;
        errors.push(`${label}: edges ${e(i)} and ${e(j)} cross each other; list the points in order around the shape`);
        return false;
      }
    }
  }
  if (Math.abs(signedArea(m)) < 0.01) { errors.push(`${label}: encloses no area (the points are in a line)`); return false; }
  return true;
}

/**
 * True if some region of positive area satisfies `inside`. Works for any simple rings, concave or with holes:
 * every face of the arrangement formed by the rings is bounded by pieces of their edges, so testing a point just
 * either side of the middle of every piece (edges split where other rings cross or touch them) visits every face.
 * Points exactly on an edge are never tested, so rings that only touch along an edge or at a point don't count.
 */
export function someFace(rings: Vec2[][], inside: (p: Vec2) => boolean): boolean {
  const EPS = 1e-5, TOL = 1e-7;
  for (let a = 0; a < rings.length; a++) {
    const R = rings[a];
    for (let i = 0; i < R.length; i++) {
      const p = R[i], q = R[(i + 1) % R.length];
      const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy;
      if (L2 < 1e-18) continue;
      const ts = [0, 1];
      for (let b = 0; b < rings.length; b++) {
        if (b === a) continue;
        const S = rings[b];
        for (let j = 0; j < S.length; j++) {
          const c = S[j], d = S[(j + 1) % S.length];
          if (distPointSegment(c, p, q) < TOL) ts.push(((c[0] - p[0]) * dx + (c[1] - p[1]) * dy) / L2);
          const ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-12) continue;
          const t = ((c[0] - p[0]) * ey - (c[1] - p[1]) * ex) / den, u = ((c[0] - p[0]) * dy - (c[1] - p[1]) * dx) / den;
          if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
        }
      }
      ts.sort((x, y) => x - y);
      const L = Math.sqrt(L2), nx = -dy / L, ny = dx / L;
      for (let k = 0; k + 1 < ts.length; k++) {
        if ((ts[k + 1] - ts[k]) * L < 1e-6) continue;
        const t = (ts[k] + ts[k + 1]) / 2, mx = p[0] + t * dx, my = p[1] + t * dy;
        if (inside([mx + EPS * nx, my + EPS * ny]) || inside([mx - EPS * nx, my - EPS * ny])) return true;
      }
    }
  }
  return false;
}

/** Do two polygons ([outer, ...holes]) overlap with positive area? Touching edges or corners don't count. */
export function polygonsOverlap(a: Vec2[][], b: Vec2[][]): boolean {
  return someFace([...a, ...b], (p) => pointInPolygon(p, a) && pointInPolygon(p, b));
}

export function validateDesignFile(json: unknown): ValidateResult {
  const errors: string[] = [];
  if (!isObj(json)) return { ok: false, errors: ['not a JSON object'] };
  const j = json;
  if (j.format !== DESIGN_FORMAT) errors.push(`format: expected "${DESIGN_FORMAT}", got ${fmt(j.format)}`);
  if (j.version !== 1) errors.push(`version: expected 1, got ${fmt(j.version)}`);
  if (errors.length) return { ok: false, errors };

  if (typeof j.name !== 'string' || !j.name.trim()) errors.push(`name: expected a non-empty string, got ${fmt(j.name)}`);
  if (typeof j.source !== 'string') errors.push(`source: expected a string (e.g. "editor", "import:json", "agent:…"), got ${fmt(j.source)}`);
  if (j.notes !== undefined && typeof j.notes !== 'string') errors.push(`notes: expected a string, got ${fmt(j.notes)}`);

  const crs = (DESIGN_CRS as readonly unknown[]).includes(j.crs) ? (j.crs as DesignCrs) : null;
  if (!crs) errors.push(`crs: expected one of ${DESIGN_CRS.join(', ')}, got ${fmt(j.crs)}`);

  let anchor: DesignFile['anchor'] = null;
  if (crs === 'local') {
    const a = j.anchor;
    if (!isObj(a)) errors.push('anchor: required when crs is "local": { "lng": …, "lat": …, "rotationDeg": … }');
    else if (!isNum(a.lng) || !isNum(a.lat) || Math.abs(a.lng) > 180 || Math.abs(a.lat) > 90) errors.push(`anchor: lng and lat must be decimal degrees, got ${fmt(a)}`);
    else if (a.rotationDeg !== undefined && !isNum(a.rotationDeg)) errors.push(`anchor.rotationDeg: expected a number, got ${fmt(a.rotationDeg)}`);
    else anchor = { lng: a.lng, lat: a.lat, rotationDeg: (a.rotationDeg as number | undefined) ?? 0 };
  } else if (crs && j.anchor !== undefined && j.anchor !== null) {
    errors.push(`anchor: must be null unless crs is "local" (crs is "${crs}")`);
  }

  let use: BuildingUse | undefined;
  if (j.use !== undefined) {
    if ((USE_ORDER as unknown[]).includes(j.use)) use = j.use as BuildingUse;
    else errors.push(`use: expected one of ${USE_ORDER.join(', ')}, got ${fmt(j.use)}`);
  }
  if (j.unitSize !== undefined && (!isNum(j.unitSize) || j.unitSize < LIMITS.minUnitSize || j.unitSize > LIMITS.maxUnitSize))
    errors.push(`unitSize: expected ${LIMITS.minUnitSize}–${LIMITS.maxUnitSize} m², got ${fmt(j.unitSize)}`);
  const bp = j.basementParking ?? 'auto';
  if (bp !== 'auto' && !(isNum(bp) && Number.isInteger(bp) && bp >= 0)) errors.push(`basementParking: expected "auto" or a whole number of stalls ≥ 0, got ${fmt(bp)}`);

  // Geometry tolerances are in metres; pick a reference point near the drawing for the metric map.
  const firstPt = (v: unknown): Vec2 | null => (Array.isArray(v) && Array.isArray(v[0]) && isNum(v[0][0]) && isNum(v[0][1]) ? [v[0][0], v[0][1]] : null);
  const bandsIn = Array.isArray(j.bands) ? j.bands : null;
  const ref = (bandsIn && isObj(bandsIn[0]) && firstPt(bandsIn[0].outline)) || firstPt(j.plot) || [0, 0];
  const toM = metricMap(crs, ref);
  // Catch a wrong crs label up front: otherwise every geometry error that follows would be misleading.
  const pairs: Vec2[] = [];
  const collect = (r: unknown) => { if (Array.isArray(r)) for (const p of r) if (Array.isArray(p) && isNum(p[0]) && isNum(p[1])) pairs.push([p[0], p[1]]); };
  collect(j.plot);
  bandsIn?.forEach((b) => { if (isObj(b)) { collect(b.outline); if (Array.isArray(b.holes)) b.holes.forEach(collect); } });
  const off = crs === 'EPSG:4326' ? pairs.find((p) => Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)
    : crs === 'EPSG:32647' || crs === 'EPSG:24047' ? pairs.find((p) => p[0] < 100_000 || p[0] > 900_000 || p[1] < 0 || p[1] > 10_000_000)
    : undefined;
  if (off) return { ok: false, errors: [crs === 'EPSG:4326'
    ? `crs is EPSG:4326 but ${fmt(off)} is not [lng, lat] in degrees; set crs to EPSG:32647, EPSG:24047 or local`
    : `crs is ${crs} but ${fmt(off)} is not a UTM 47N [easting, northing]; use "local" with an anchor for drawing coordinates`] };

  let plot: DesignFile['plot'] = null;
  if (j.plot !== undefined && j.plot !== null) {
    const r = readRing(j.plot, 'plot', errors);
    if (r && checkRing(r, 'plot', toM, errors)) plot = r.pts;
  }

  const bands: BandSpec[] = [];
  const geom: (Vec2[][] | null)[] = [];
  if (!bandsIn || !bandsIn.length) errors.push('bands: need at least one band');
  // a cap on bands keeps the pairwise overlap check fast (a 200-band file took a minute; real designs use 2–20)
  else if (bandsIn.length > LIMITS.maxBands) errors.push(`bands: ${bandsIn.length} bands; the limit is ${LIMITS.maxBands}`);
  else bandsIn.forEach((b, i) => {
    if (!isObj(b)) { errors.push(`bands[${i}]: expected an object, got ${fmt(b)}`); geom.push(null); return; }
    const named = typeof b.name === 'string' && b.name.trim() !== '';
    const L = named ? `bands[${i}] "${b.name}"` : `bands[${i}]`;
    const before = errors.length;
    if (!named) errors.push(`${L}: name: expected a non-empty string, got ${fmt(b.name)}`);
    if (!(BAND_USES as readonly unknown[]).includes(b.use)) errors.push(`${L}: use: expected one of ${BAND_USES.join(', ')}, got ${fmt(b.use)}`);
    if (!isNum(b.z0) || b.z0 < 0) errors.push(`${L}: z0: expected a number ≥ 0 (metres above ground), got ${fmt(b.z0)}`);
    if (!isNum(b.floors) || !Number.isInteger(b.floors) || b.floors < 1 || b.floors > LIMITS.maxFloors) errors.push(`${L}: floors: expected a whole number 1–${LIMITS.maxFloors}, got ${fmt(b.floors)}`);
    if (!isNum(b.floorHeight) || b.floorHeight < LIMITS.minFloorHeight || b.floorHeight > LIMITS.maxFloorHeight) errors.push(`${L}: floorHeight: expected ${LIMITS.minFloorHeight}–${LIMITS.maxFloorHeight} m, got ${fmt(b.floorHeight)}`);
    let poly: Vec2[][] | null = null;
    const outer = readRing(b.outline, `${L}: outline`, errors);
    if (outer && checkRing(outer, `${L}: outline`, toM, errors)) {
      poly = [outer.pts];
      const holesIn = b.holes ?? [];
      if (!Array.isArray(holesIn)) { errors.push(`${L}: holes: expected an array of rings, got ${fmt(holesIn)}`); poly = null; }
      else holesIn.forEach((h, k) => {
        const hl = `${L}: holes[${k}]`;
        const r = readRing(h, hl, errors);
        if (!r || !checkRing(r, hl, toM, errors)) { poly = null; return; }
        const hm = r.pts.map(toM), om = outer.pts.map(toM);
        if (someFace([om, hm], (p) => pointInRing(p, hm) && !pointInRing(p, om))) { errors.push(`${hl}: reaches outside the outline`); poly = null; return; }
        if (poly) {
          const clash = poly.slice(1).findIndex((o) => { const oo = o.map(toM); return someFace([oo, hm], (p) => pointInRing(p, oo) && pointInRing(p, hm)); });
          if (clash >= 0) { errors.push(`${hl}: overlaps holes[${clash}]`); poly = null; return; }
          poly.push(r.pts);
        }
      });
    }
    geom.push(poly);
    if (errors.length > before || !poly) return;
    const band: BandSpec = { name: b.name as string, outline: poly[0], z0: b.z0 as number, floors: b.floors as number, floorHeight: b.floorHeight as number, use: b.use as BandUse };
    if (b.holes !== undefined) band.holes = poly.slice(1);
    bands.push(band);
  });

  if (bandsIn) {
    const total = bandsIn.reduce((s: number, b) => s + (isObj(b) && isNum(b.floors) ? b.floors : 0), 0);
    if (total > LIMITS.maxTotalFloors) errors.push(`bands: ${total} floors in total; the limit is ${LIMITS.maxTotalFloors}`);
  }

  if (!errors.length) {
    // Bands may not share volume: overlapping z ranges [z0, z0 + floors × floorHeight) and overlapping outlines.
    const label = (i: number) => `bands[${i}] "${bands[i].name}"`;
    const polysM = geom.map((g) => g!.map((r) => r.map(toM)));
    const boxes = polysM.map((g) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of g[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; });
    for (let a = 0; a < bands.length; a++) {
      for (let b = a + 1; b < bands.length; b++) {
        const A = bands[a], B = bands[b];
        const a1 = A.z0 + A.floors * A.floorHeight, b1 = B.z0 + B.floors * B.floorHeight;
        if (!(A.z0 < b1 - 1e-6 && B.z0 < a1 - 1e-6)) continue;
        const ba = boxes[a], bb = boxes[b]; // outlines whose boxes don't overlap can't share area
        if (ba[0] >= bb[2] || bb[0] >= ba[2] || ba[1] >= bb[3] || bb[1] >= ba[3]) continue;
        if (polygonsOverlap(polysM[a], polysM[b]))
          errors.push(`${label(a)} and ${label(b)} overlap: both occupy z ${Math.max(A.z0, B.z0).toFixed(2)}–${Math.min(a1, b1).toFixed(2)} m and their outlines intersect. Move one outline, or stack the bands (a band above another starts at its z0 + floors × floorHeight)`);
      }
    }
  }

  if (errors.length) return { ok: false, errors };
  const file: DesignFile = { format: DESIGN_FORMAT, version: 1, name: (j.name as string).trim().slice(0, LIMITS.maxNameLength), source: j.source as string, crs: crs!, anchor, plot, basementParking: bp as 'auto' | number, bands };
  if (use) file.use = use;
  if (j.unitSize !== undefined) file.unitSize = j.unitSize as number;
  if (j.notes !== undefined) file.notes = j.notes as string;
  return { ok: true, file };
}
