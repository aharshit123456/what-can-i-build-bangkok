// Rotate bands in local metres (undo-bin-rotate spec §4.3). Degrees are counter-clockwise positive.
import type { Vec2 } from '../geo/projection';
import type { EditBand, EditDesign } from './editorState';

export function rotateRing(r: Vec2[], deg: number, pivot: Vec2): Vec2[] {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return r.map(([x, y]) => {
    const dx = x - pivot[0], dy = y - pivot[1];
    return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c] as Vec2;
  });
}

export const rotateBand = (b: EditBand, deg: number, pivot: Vec2): EditBand => ({
  ...b,
  outline: rotateRing(b.outline as Vec2[], deg, pivot),
  holes: b.holes?.map((h) => rotateRing(h as Vec2[], deg, pivot)),
});

/** area-weighted centroid of a ring (falls back to the vertex mean for a degenerate ring) */
export function centroid(r: Vec2[]): Vec2 {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) {
    const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length];
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-9) return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  return [cx / (3 * a), cy / (3 * a)];
}

const absArea = (r: Vec2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

/** One band turns about its own centroid; the whole building about the centroid of its largest ground-level band. */
export function pivotOf(d: EditDesign, sel: number | 'all'): Vec2 {
  if (sel !== 'all') return centroid(d.bands[sel].outline as Vec2[]);
  const ground = d.bands.filter((b) => b.z0 <= 1e-6 && b.z0 + b.floors * b.floorHeight > 0);
  const pool = ground.length ? ground : d.bands;
  let best = pool[0], ba = -1;
  for (const b of pool) { const a = absArea(b.outline as Vec2[]); if (a > ba) { ba = a; best = b; } }
  return centroid(best.outline as Vec2[]);
}

export function rotateBands(d: EditDesign, sel: number | 'all', deg: number, pivot = pivotOf(d, sel)): EditDesign {
  if (!d.bands.length || !deg) return d;
  return { ...d, bands: d.bands.map((b, i) => (sel === 'all' || sel === i ? rotateBand(b, deg, pivot) : b)) };
}

export const snapAngle = (deg: number, step = 15) => Math.round(deg / step) * step || 0;

/** bearing (degrees, CCW from +x) of p about the pivot */
export const bearingOf = (p: Vec2, pivot: Vec2) => (Math.atan2(p[1] - pivot[1], p[0] - pivot[0]) * 180) / Math.PI;
/** wrap to (-180, 180] */
export const wrapDeg = (a: number) => { let x = ((a + 180) % 360 + 360) % 360 - 180; if (x === -180) x = 180; return x; };
