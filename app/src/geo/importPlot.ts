// Bring a real plot boundary in: pasted corner coordinates (lat/lng or UTM 47N), GeoJSON, or KML.
// Every source goes through the same validation, so an import can never hand the engine a plot the
// map editor would have refused.
import type { LngLat } from './projection';
import { LocalFrame } from './projection';
import { isSelfIntersecting, signedArea } from './polygon';
import { utm47ToLngLat, type UtmDatum } from './utm';

export const MAX_VERTICES = 120;
/** Generous Bangkok-metropolitan box: catches swapped axes, wrong zone or a wrong datum guess early. */
export const BKK_BOUNDS = { w: 100.3, e: 100.95, s: 13.45, n: 14.0 };

export interface ImportResult {
  ring: LngLat[] | null;
  /** what was detected and any cleaning applied */
  notes: string[];
  error: string | null;
}

const ok = (ring: LngLat[], notes: string[]): ImportResult => {
  const v = validatePlot(ring);
  return v.error ? { ring: null, notes: [...notes, ...v.notes], error: v.error } : { ring: v.ring, notes: [...notes, ...v.notes], error: null };
};
const fail = (error: string, notes: string[] = []): ImportResult => ({ ring: null, notes, error });

/** Clean and check a lng/lat ring. Drops a closing duplicate and repeated points; rejects bad shapes. */
export function validatePlot(input: LngLat[]): ImportResult {
  const notes: string[] = [];
  let ring = input.filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]] as LngLat);
  // a corner that isn't a number changes the shape: say so instead of quietly using what's left
  if (ring.length !== input.length) notes.push(`dropped ${input.length - ring.length} corner(s) that weren't numbers: check the plot's shape`);
  if (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring = ring.slice(0, -1);
  const dedup: LngLat[] = [];
  for (const p of ring) { const q = dedup[dedup.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 1e-9 || Math.abs(q[1] - p[1]) > 1e-9) dedup.push(p); }
  if (dedup.length > 1 && Math.abs(dedup[0][0] - dedup[dedup.length - 1][0]) < 1e-9 && Math.abs(dedup[0][1] - dedup[dedup.length - 1][1]) < 1e-9) dedup.pop();
  if (dedup.length !== ring.length) notes.push(`removed ${ring.length - dedup.length} repeated point(s)`);
  ring = dedup;
  if (ring.length < 3) return fail(`need at least 3 distinct corners, got ${ring.length}`, notes);
  if (ring.length > MAX_VERTICES) return fail(`${ring.length} corners; the limit is ${MAX_VERTICES}`, notes);
  const out = ring.filter(([x, y]) => x < BKK_BOUNDS.w || x > BKK_BOUNDS.e || y < BKK_BOUNDS.s || y > BKK_BOUNDS.n);
  if (out.length) return fail(`${out.length} point(s) fall outside Bangkok (first: ${out[0][1].toFixed(5)}, ${out[0][0].toFixed(5)}). Check the coordinate order, the UTM zone (47N) or the datum.`, notes);
  if (isSelfIntersecting(ring)) return fail('the edges cross each other. List the corners in order around the plot.', notes);
  const c: LngLat = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  const f = new LocalFrame(c);
  const A = Math.abs(signedArea(ring.map((p) => f.toLocal(p))));
  if (A < 20) return fail(`the plot is only ${A.toFixed(1)} m²`, notes);
  if (A > 1_000_000) return fail(`the plot is ${(A / 1e6).toFixed(2)} km²; that is not a single building plot`, notes);
  notes.push(`${ring.length} corners, ${Math.round(A).toLocaleString('en-US')} m²`);
  return { ring, notes, error: null };
}

type Kind = 'latlng' | 'utm';
/** Recognise a number pair by magnitude (Bangkok only): lat ≈ 13.x, lng ≈ 100.x; UTM 47N N ≈ 1.5 M, E ≈ 0.6–0.7 M. */
function classify(a: number, b: number): { kind: Kind; x: number; y: number } | null {
  const isLat = (v: number) => v > 12 && v < 15.5, isLng = (v: number) => v > 99 && v < 102;
  const isN = (v: number) => v > 1_350_000 && v < 1_750_000, isE = (v: number) => v > 450_000 && v < 850_000;
  if (isLat(a) && isLng(b)) return { kind: 'latlng', x: b, y: a };
  if (isLng(a) && isLat(b)) return { kind: 'latlng', x: a, y: b };
  if (isE(a) && isN(b)) return { kind: 'utm', x: a, y: b };
  if (isN(a) && isE(b)) return { kind: 'utm', x: b, y: a };
  return null;
}

/**
 * Pasted corners, one per line (or separated by ";"). Separators: comma, space, tab. Extra columns such as a
 * point number or an elevation are ignored: each line uses the first adjacent pair that looks like Bangkok
 * lat/lng (either order) or UTM 47N (E/N either order). All lines must use the same system.
 */
export function parseCoordinates(text: string, datum: UtmDatum = 'WGS84'): ImportResult {
  const lines = text.split(/\r?\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return fail('paste at least 3 corner points');
  const pts: { kind: Kind; x: number; y: number }[] = [];
  const skipped: string[] = [];
  for (const line of lines) {
    if (/°/.test(line)) return fail(`degrees-minutes-seconds are not supported yet ("${line.slice(0, 30)}"). Use decimal degrees or UTM.`);
    const nums = (line.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    let hit: { kind: Kind; x: number; y: number } | null = null;
    for (let i = 0; i + 1 < nums.length && !hit; i++) hit = classify(nums[i], nums[i + 1]);
    if (hit) pts.push(hit); else skipped.push(line);
  }
  const notes: string[] = [];
  if (skipped.length) notes.push(`ignored ${skipped.length} line(s) without a Bangkok coordinate pair (e.g. "${skipped[0].slice(0, 40)}")`);
  if (pts.length < 3) return fail(`found ${pts.length} usable point(s); need at least 3. Expected decimal lat/lng (13.7…, 100.5…) or UTM 47N (E 6xx xxx, N 15xx xxx).`, notes);
  const kinds = new Set(pts.map((p) => p.kind));
  if (kinds.size > 1) return fail('mixed lat/lng and UTM lines; use one system', notes);
  const kind = pts[0].kind;
  const ring: LngLat[] = kind === 'latlng' ? pts.map((p) => [p.x, p.y]) : pts.map((p) => utm47ToLngLat(p.x, p.y, datum));
  notes.unshift(kind === 'latlng' ? 'read as decimal lat/lng (WGS 84)' : `read as UTM zone 47N, ${datum === 'WGS84' ? 'WGS 84' : 'Indian 1975 (shifted to WGS 84, ≈ 3 m)'}`);
  return ok(ring, notes);
}

interface Geom { type: string; coordinates?: unknown; geometries?: Geom[] }
/** GeoJSON (FeatureCollection, Feature or bare geometry). Uses the largest polygon's outer ring. */
export function parseGeoJSON(text: string): ImportResult {
  // a malformed file (null features, string coordinates…) must give a message, not an uncaught error
  try { return parseGeoJSONUnsafe(text); } catch { return fail('the GeoJSON is malformed (expected a Polygon, MultiPolygon, Feature or FeatureCollection with numeric coordinates)'); }
}

function parseGeoJSONUnsafe(text: string): ImportResult {
  let j: { type?: string; features?: { geometry: Geom }[]; geometry?: Geom; crs?: { properties?: { name?: string } } } & Geom;
  try { j = JSON.parse(text); } catch { return fail('not valid JSON'); }
  if (!j || typeof j !== 'object') return fail('no Polygon or MultiPolygon in the file (lines and points can\'t be a plot)');
  const rings: number[][][] = [];
  let holes = 0;
  const visit = (g: Geom | null | undefined) => {
    if (!g) return;
    if (g.type === 'Polygon') { const c = g.coordinates as number[][][]; if (c?.[0]) rings.push(c[0]); holes += Math.max(0, (c?.length ?? 1) - 1); }
    else if (g.type === 'MultiPolygon') for (const p of g.coordinates as number[][][][]) { if (p?.[0]) rings.push(p[0]); holes += Math.max(0, (p?.length ?? 1) - 1); }
    else if (g.type === 'GeometryCollection') g.geometries?.forEach(visit);
  };
  if (j.type === 'FeatureCollection') (Array.isArray(j.features) ? j.features : []).forEach((f) => visit(f?.geometry));
  else if (j.type === 'Feature') visit(j.geometry);
  else visit(j);
  if (!rings.length) return fail('no Polygon or MultiPolygon in the file (lines and points can\'t be a plot)');
  const notes: string[] = ['read as GeoJSON'];
  const crs = j.crs?.properties?.name ?? '';
  if (!rings.every((r) => Array.isArray(r) && r.every((p) => Array.isArray(p)))) return fail('the GeoJSON is malformed: each ring must be a list of [lng, lat] pairs');
  const looksProjected = Math.abs(Number(rings[0][0]?.[0])) > 1000;
  let toLL = (p: number[]): LngLat => [p[0], p[1]];
  if (/24047/.test(crs)) { toLL = (p) => utm47ToLngLat(p[0], p[1], 'Indian1975'); notes.push('CRS EPSG:24047 (Indian 1975 / UTM 47N)'); }
  else if (/32647/.test(crs) || looksProjected) { toLL = (p) => utm47ToLngLat(p[0], p[1], 'WGS84'); notes.push(/32647/.test(crs) ? 'CRS EPSG:32647 (WGS 84 / UTM 47N)' : 'coordinates look projected; assumed WGS 84 / UTM 47N'); }
  const cands = rings.map((r) => r.map(toLL));
  let best = cands[0];
  if (cands.length > 1) {
    const area = (r: LngLat[]) => { const f = new LocalFrame(r[0]); return Math.abs(signedArea(r.map((p) => f.toLocal(p)))); };
    best = cands.reduce((a, b) => (area(b) > area(a) ? b : a));
    notes.push(`${cands.length} polygons in the file; using the largest`);
  }
  if (holes) notes.push(`${holes} hole(s) ignored`);
  return ok(best, notes);
}

/** KML (e.g. a polygon drawn in Google Earth): the first Polygon's outer boundary. KMZ (zipped) is not read. */
export function parseKML(text: string): ImportResult {
  const polys = [...text.matchAll(/<Polygon\b[\s\S]*?<\/Polygon>/gi)].map((m) => m[0]);
  if (!polys.length) return fail('no <Polygon> in the KML (a path or placemark pin can\'t be a plot)');
  const outer = polys[0].match(/<outerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/i) ?? polys[0].match(/<coordinates>([\s\S]*?)<\/coordinates>/i);
  if (!outer) return fail('the Polygon has no <coordinates>');
  const ring = outer[1].trim().split(/\s+/).map((t) => t.split(',').map(Number)).filter((p) => p.length >= 2).map((p) => [p[0], p[1]] as LngLat);
  const notes = ['read as KML (lng,lat, WGS 84)'];
  const holes = (polys[0].match(/<innerBoundaryIs>/gi) ?? []).length;
  if (holes) notes.push(`${holes} hole(s) ignored`);
  if (polys.length > 1) notes.push(`${polys.length} polygons in the file; using the first`);
  return ok(ring, notes);
}

/** Dispatch on file name / content. */
export function parsePlotFile(name: string, text: string): ImportResult {
  const lower = name.toLowerCase();
  if (lower.endsWith('.kmz')) return fail('KMZ is a zipped KML; unzip it (or "Save Place As… → KML" in Google Earth) and drop the .kml');
  if (lower.endsWith('.kml') || /^\s*<\?xml|<kml\b/i.test(text)) return parseKML(text);
  if (lower.endsWith('.geojson') || lower.endsWith('.json') || /^\s*\{/.test(text)) return parseGeoJSON(text);
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) return parseCoordinates(text);
  return fail(`unsupported file type "${name}". Use .geojson, .json, .kml, .csv or .txt`);
}
