// Site data helpers: zone lookup, road width estimate, frontage pick, building heights. Pure.
import type { LngLat, Vec2 } from '../geo/projection';
import { LocalFrame } from '../geo/projection';
import { centroid, distPointSegment, pointInPolygon } from '../geo/polygon';

// ---------------------------------------------------------------- zoning
export interface ZoneFeature {
  properties: { zone: string; category?: string };
  geometry: { type: 'Polygon'; coordinates: LngLat[][] } | { type: 'MultiPolygon'; coordinates: LngLat[][][] };
}

function polysOf(f: ZoneFeature): LngLat[][][] {
  return f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
}

// Bounding-box index, built once per zoning array: the ray-cast test only runs on the few polygons whose
// box contains the point, not on all ~500 (that full scan made plot dragging stutter: profiled 2026-12-05).
interface ZonePoly { f: ZoneFeature; poly: Vec2[][]; w: number; s: number; e: number; n: number }
const zoneIndex = new WeakMap<ZoneFeature[], ZonePoly[]>();
function indexOf(features: ZoneFeature[]): ZonePoly[] {
  let idx = zoneIndex.get(features);
  if (idx) return idx;
  idx = [];
  for (const f of features) {
    for (const poly of polysOf(f)) {
      let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
      for (const [x, y] of poly[0] ?? []) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
      idx.push({ f, poly: poly as Vec2[][], w, s, e, n });
    }
  }
  zoneIndex.set(features, idx);
  return idx;
}

export function zoneAt(p: LngLat, features: ZoneFeature[]): ZoneFeature | null {
  const [x, y] = p;
  for (const z of indexOf(features)) {
    if (x < z.w || x > z.e || y < z.s || y > z.n) continue;
    if (pointInPolygon(p as Vec2, z.poly)) return z.f;
  }
  return null;
}

export interface ZoneCheck {
  zone: string | null;
  category: string | null;
  crossesBoundary: boolean;
  otherZones: string[];
}

/** Zone at the plot centroid; flags a boundary crossing if any vertex/edge sample falls in another zone. */
export function checkZone(plot: LngLat[], features: ZoneFeature[]): ZoneCheck {
  const c = centroid(plot as Vec2[]) as LngLat;
  const f = zoneAt(c, features);
  const zone = f?.properties.zone ?? null;
  const others = new Set<string>();
  const n = plot.length;
  for (let i = 0; i < n; i++) {
    const a = plot[i], b = plot[(i + 1) % n];
    for (let k = 0; k < 4; k++) {
      const t = k / 4;
      const p: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const z = zoneAt(p, features)?.properties.zone ?? '(unzoned)';
      if (z !== zone) others.add(z);
    }
  }
  return { zone, category: f?.properties.category ?? null, crossesBoundary: others.size > 0, otherZones: [...others] };
}

// ---------------------------------------------------------------- roads
export interface RoadProps {
  id: string;
  highway: string;
  name?: string;
  'name:en'?: string;
  width?: string;
  lanes?: string;
  oneway?: string;
}
export interface RoadFeature {
  properties: RoadProps;
  geometry: { type: 'LineString'; coordinates: LngLat[] };
}

export const CLASS_DEFAULT_W: Record<string, number> = {
  motorway: 40, trunk: 40, primary: 30, secondary: 20, tertiary: 12, unclassified: 8, residential: 6, living_street: 4, service: 4, road: 6, pedestrian: 4,
};

export interface WidthEstimate {
  W: number;
  method: 'width' | 'lanes' | 'class';
  detail: string;
}

/** Spec §7 / P5: OSM width → lanes × 3.25 + 4 → class default. Always "estimated". */
export function estimateRoadWidth(p: RoadProps): WidthEstimate {
  const cls = p.highway.replace(/_link$/, '');
  const w = parseFloat(String(p.width ?? '').replace(',', '.'));
  if (Number.isFinite(w) && w > 0) return { W: w, method: 'width', detail: `OSM width=${p.width} (carriageway; may under-report the right-of-way)` };
  const lanes = parseInt(String(p.lanes ?? ''), 10);
  if (Number.isFinite(lanes) && lanes > 0) {
    const W = Math.ceil(lanes * 3.25 + 4);
    return { W, method: 'lanes', detail: `lanes=${lanes} × 3.25 + 4 m footpaths${p.oneway === 'yes' ? ' (oneway: one carriageway only)' : ''}` };
  }
  return { W: CLASS_DEFAULT_W[cls] ?? 6, method: 'class', detail: `class default for highway=${p.highway}` };
}

export function roadName(p: RoadProps): string {
  return p['name:en'] || p.name || `unnamed ${p.highway}`;
}

const DRIVABLE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road)(_link)?$/;

export interface RoadLocal {
  props: RoadProps;
  pts: Vec2[];
  bbox: [number, number, number, number];
}

export function projectRoads(roads: RoadFeature[], frame: LocalFrame): RoadLocal[] {
  const out: RoadLocal[] = [];
  for (const r of roads) {
    if (!DRIVABLE.test(r.properties.highway)) continue;
    const pts = r.geometry.coordinates.map((c) => frame.toLocal(c));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    out.push({ props: r.properties, pts, bbox: [x0, y0, x1, y1] });
  }
  return out;
}

export interface FrontageCandidate {
  edge: number;
  road: RoadLocal;
  distance: number; // edge midpoint → road centreline, m
  angleDeg: number; // between edge and nearest road segment
  score: number;
}

/**
 * For each plot edge, find the best road: distance from edge midpoint to the road centreline plus a
 * non-parallelism penalty; service ways are penalised, named ways favoured. Returns candidates sorted
 * best-first (one per edge).
 */
export function rankFrontage(plot: Vec2[], roads: RoadLocal[], maxDist = 80): FrontageCandidate[] {
  const n = plot.length;
  const res: FrontageCandidate[] = [];
  for (let e = 0; e < n; e++) {
    const a = plot[e], b = plot[(e + 1) % n];
    const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1) continue;
    const ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L;
    let best: FrontageCandidate | null = null;
    for (const r of roads) {
      if (m[0] < r.bbox[0] - maxDist || m[0] > r.bbox[2] + maxDist || m[1] < r.bbox[1] - maxDist || m[1] > r.bbox[3] + maxDist) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const p = r.pts[i - 1], q = r.pts[i];
        const d = distPointSegment(m, p, q);
        if (d > maxDist) continue;
        const sl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const cos = Math.abs(((q[0] - p[0]) * ex + (q[1] - p[1]) * ey) / sl);
        const angleDeg = (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
        let score = d + 30 * (1 - cos);
        if (/^service/.test(r.props.highway)) score += 15;
        if (!r.props.name && !r.props['name:en']) score += 5;
        if (!best || score < best.score) best = { edge: e, road: r, distance: d, angleDeg, score };
      }
    }
    if (best) res.push(best);
  }
  return res.sort((x, y) => x.score - y.score);
}

// ---------------------------------------------------------------- buildings
export type HeightSource = 'height' | 'levels' | 'default';

/** Spec §7 fallback: height → levels × 3.3 → default by building type. */
export function buildingHeight(tags: Record<string, string | undefined>): { h: number; src: HeightSource } {
  const hs = tags.height;
  if (hs) {
    const m = /^\s*([\d.]+)\s*(m|ft|')?\s*$/i.exec(hs);
    if (m) {
      const v = parseFloat(m[1]) * (m[2] && /ft|'/i.test(m[2]) ? 0.3048 : 1);
      if (Number.isFinite(v) && v > 0) return { h: v, src: 'height' };
    }
  }
  const lv = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(lv) && lv > 0) return { h: lv * 3.3, src: 'levels' };
  const t = tags.building ?? 'yes';
  const def: Record<string, number> = {
    house: 7, detached: 7, residential: 12, apartments: 12, commercial: 12, retail: 12, office: 15, hotel: 15,
    roof: 3, carport: 3, garage: 3, shed: 3, yes: 9,
  };
  return { h: def[t] ?? 9, src: 'default' };
}

// ---------------------------------------------------------------- dual carriageways and corner plots
// Reality check (NOTES 2026-12-05): OSM maps Sukhumvit as two one-way ways, so one carriageway (3 lanes → 14 m) was
// taken as the whole road (~30 m), and on corner plots the nearest road (often the narrow soi) was picked.

const LANE_M = 3.25;
const FOOTPATHS_M = 4;

function nearestOnPolyline(p: Vec2, pts: Vec2[]): { d: number; q: Vec2; dir: Vec2 } | null {
  let best: { d: number; q: Vec2; dir: Vec2 } | null = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (L2 < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    const q: Vec2 = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || d < best.d) { const L = Math.sqrt(L2); best = { d, q, dir: [dx / L, dy / L] }; }
  }
  return best;
}

/** The other carriageway of a dual carriageway: a one-way way with the same name, parallel, across a median
 *  (5–60 m centreline to centreline, measured square to the road at `near`). */
export function dualCarriageway(road: RoadLocal, roads: RoadLocal[], near: Vec2): { other: RoadLocal; spacing: number } | null {
  const name = road.props.name || road.props['name:en'];
  if (road.props.oneway !== 'yes' || !name) return null;
  const onA = nearestOnPolyline(near, road.pts);
  if (!onA) return null;
  let best: { other: RoadLocal; spacing: number } | null = null;
  for (const r of roads) {
    if (r === road || r.props.id === road.props.id || r.props.oneway !== 'yes') continue;
    if ((r.props.name || r.props['name:en']) !== name) continue;
    const onB = nearestOnPolyline(onA.q, r.pts);
    if (!onB || onB.d < 5 || onB.d > 60) continue;
    const ux = (onB.q[0] - onA.q[0]) / onB.d, uy = (onB.q[1] - onA.q[1]) / onB.d;
    if (Math.abs(ux * onA.dir[0] + uy * onA.dir[1]) > 0.35) continue; // not across the road: a continuation
    if (Math.abs(onA.dir[0] * onB.dir[0] + onA.dir[1] * onB.dir[1]) < 0.9) continue; // not parallel
    if (!best || onB.d < best.spacing) best = { other: r, spacing: onB.d };
  }
  return best;
}

const carriageway = (p: RoadProps) => {
  const n = parseInt(String(p.lanes ?? ''), 10);
  return (Number.isFinite(n) && n > 0 ? n : 2) * LANE_M;
};

/** Road width at a frontage: as `estimateRoadWidth`, but a one-way carriageway of a dual carriageway counts the
 *  whole road: centreline spacing + half of each carriageway + footpaths. */
export function estimateFrontWidth(road: RoadLocal, roads: RoadLocal[], near: Vec2): WidthEstimate {
  const one = estimateRoadWidth(road.props);
  if (one.method === 'width') return one;
  const dual = dualCarriageway(road, roads, near);
  if (!dual) return one;
  const W = Math.ceil(dual.spacing + carriageway(road.props) / 2 + carriageway(dual.other.props) / 2 + FOOTPATHS_M);
  if (W <= one.W) return one;
  const lanes = (p: RoadProps) => p.lanes ?? '2 (assumed)';
  return { W, method: 'lanes', detail: `dual carriageway: ${lanes(road.props)} + ${lanes(dual.other.props)} lanes, centrelines ${Math.round(dual.spacing)} m apart, + ${FOOTPATHS_M} m footpaths` };
}

/** A plot edge counts as a frontage when its road runs along it, close by. */
const isFrontage = (c: FrontageCandidate, W: number) => c.angleDeg <= 25 && c.distance <= W / 2 + 15;

export const CORNER_MAX_ALONG_NARROW_M = 60;

export interface AutoFrontage {
  edge: number;
  /** corner: MR 55 ข้อ 46, the wider of two roads meeting at the plot governs */
  reason: 'nearest' | 'corner';
  /** the narrower road and the plot's length along it, when reason is corner */
  narrow?: { name: string; W: number; along: number };
}

/** The automatic frontage: the nearest road (ข้อ 49), or on a corner plot the wider road (MR 55 ข้อ 46) when the
 *  plot's side on the narrower road is at most 60 m long (the building can't be longer along it than the plot). */
export function autoFrontage(plot: Vec2[], cands: FrontageCandidate[], roads: RoadLocal[]): AutoFrontage | null {
  if (!cands.length) return null;
  const n = plot.length;
  const mid = (e: number): Vec2 => { const a = plot[e], b = plot[(e + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const len = (e: number) => { const a = plot[e], b = plot[(e + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const dir = (e: number): Vec2 => { const a = plot[e], b = plot[(e + 1) % n], L = len(e) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const near = cands[0];
  const wOf = (c: FrontageCandidate) => estimateFrontWidth(c.road, roads, mid(c.edge)).W;
  const W0 = wOf(near);
  if (!isFrontage(near, W0)) return { edge: near.edge, reason: 'nearest' };
  const roadKey = (c: FrontageCandidate) => c.road.props.name || c.road.props['name:en'] || c.road.props.id;
  let best: { c: FrontageCandidate; W: number } | null = null;
  for (const c of cands.slice(1)) {
    if (roadKey(c) === roadKey(near)) continue;
    const W = wOf(c);
    if (W <= W0 || !isFrontage(c, W)) continue;
    const a = dir(near.edge), b = dir(c.edge);
    if (Math.abs(a[0] * b[0] + a[1] * b[1]) > 0.7) continue; // parallel sides: front and back, not a corner (ข้อ 45)
    if (!best || W > best.W) best = { c, W };
  }
  if (!best) return { edge: near.edge, reason: 'nearest' };
  // the plot's length along the narrower road: every edge that fronts it
  const along = cands.filter((c) => roadKey(c) === roadKey(near) && isFrontage(c, W0)).reduce((s, c) => s + len(c.edge), 0);
  if (along > CORNER_MAX_ALONG_NARROW_M) return { edge: near.edge, reason: 'nearest' };
  return { edge: best.c.edge, reason: 'corner', narrow: { name: roadName(near.road.props), W: W0, along } };
}
