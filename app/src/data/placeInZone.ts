// Move a plot, unchanged in shape and orientation, to the nearest spot inside a zone and the mapped area
// (undo-bin-rotate spec §10.5). Targets on a 20 m grid, nearest to the current centroid first; checkZone decides.
import type { LngLat } from '../geo/projection';
import { checkZone, zoneAt, type ZoneFeature } from './site';

export interface Bbox { s: number; w: number; n: number; e: number }
const M_LAT = 110540;
const mLng = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);

function centroidOf(r: LngLat[]): LngLat {
  let a = 0, cx = 0, cy = 0;
  const [ox, oy] = r[0];
  for (let i = 0; i < r.length; i++) {
    const x0 = r[i][0] - ox, y0 = r[i][1] - oy, x1 = r[(i + 1) % r.length][0] - ox, y1 = r[(i + 1) % r.length][1] - oy;
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-18) return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  return [ox + cx / (3 * a), oy + cy / (3 * a)];
}

export const placementOk = (plot: LngLat[], zoning: ZoneFeature[], zone: string, bbox: Bbox) => {
  if (plot.some(([x, y]) => x < bbox.w || x > bbox.e || y < bbox.s || y > bbox.n)) return false;
  if (zoneAt(centroidOf(plot), zoning)?.properties.zone !== zone) return false; // cheap reject before the edge samples
  const z = checkZone(plot, zoning);
  return z.zone === zone && !z.crossesBoundary;
};

export function placeInZone(plot: LngLat[], zoning: ZoneFeature[], zone: string, bbox: Bbox, stepM = 20): LngLat[] | null {
  if (plot.length < 3) return null;
  const [cx, cy] = centroidOf(plot);
  const kx = mLng(cy);
  // the plot's extent about its centroid, so every vertex stays inside the bbox
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of plot) { x0 = Math.min(x0, x - cx); x1 = Math.max(x1, x - cx); y0 = Math.min(y0, y - cy); y1 = Math.max(y1, y - cy); }
  const tw = bbox.w - x0, te = bbox.e - x1, ts = bbox.s - y0, tn = bbox.n - y1;
  if (tw > te || ts > tn) return null; // larger than the mapped area
  const cands: [number, number, number][] = [];
  const iMin = Math.ceil(((tw - cx) * kx) / stepM), iMax = Math.floor(((te - cx) * kx) / stepM);
  const jMin = Math.ceil(((ts - cy) * M_LAT) / stepM), jMax = Math.floor(((tn - cy) * M_LAT) / stepM);
  for (let i = iMin; i <= iMax; i++) for (let j = jMin; j <= jMax; j++) cands.push([i, j, i * i + j * j]);
  cands.sort((a, b) => a[2] - b[2]);
  for (const [i, j] of cands) {
    const dx = (i * stepM) / kx, dy = (j * stepM) / M_LAT;
    const moved = plot.map(([x, y]) => [x + dx, y + dy] as LngLat);
    if (placementOk(moved, zoning, zone, bbox)) return moved;
  }
  return null;
}
