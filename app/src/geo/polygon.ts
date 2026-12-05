// Small pure 2D polygon helpers (metres or degrees; no projection assumptions).
import type { Vec2 } from './projection';

export function signedArea(ring: Vec2[]): number {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

/** Drop a duplicated closing vertex if present. */
export function openRing<T extends number[]>(ring: T[]): T[] {
  if (ring.length > 1) {
    const a = ring[0];
    const b = ring[ring.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1);
  }
  return ring.slice();
}

export function centroid(ring: Vec2[]): Vec2 {
  if (!ring.length) return [NaN, NaN];
  // relative to the first vertex: on raw lng/lat (100.x, 13.x) the shoelace terms cancel catastrophically
  // (a 121 m² plot's centre was off by tens of metres, a tiny triangle's by kilometres)
  const [ox, oy] = ring[0];
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const x1 = ring[i][0] - ox, y1 = ring[i][1] - oy;
    const x2 = ring[(i + 1) % n][0] - ox, y2 = ring[(i + 1) % n][1] - oy;
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-18) {
    const s = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]] as Vec2, [0, 0] as Vec2);
    return [s[0] / ring.length, s[1] / ring.length];
  }
  return [ox + cx / (3 * a), oy + cy / (3 * a)];
}

/** Ray-casting point-in-ring (ring open or closed). */
export function pointInRing(p: Vec2, ring: Vec2[]): boolean {
  let inside = false;
  const [x, y] = p;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Polygon = [outer, ...holes]. */
export function pointInPolygon(p: Vec2, poly: Vec2[][]): boolean {
  if (!poly.length || !pointInRing(p, poly[0])) return false;
  for (let k = 1; k < poly.length; k++) if (pointInRing(p, poly[k])) return false;
  return true;
}

function orient(a: Vec2, b: Vec2, c: Vec2): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
export function segmentsIntersect(p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2): boolean {
  const d1 = orient(p3, p4, p1);
  const d2 = orient(p3, p4, p2);
  const d3 = orient(p1, p2, p3);
  const d4 = orient(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** True if any two non-adjacent edges of the (open) ring cross or touch: a proper crossing, or a corner lying on
 *  (or coinciding with) an edge it isn't part of, as in a pinched "hourglass" plot. */
export function isSelfIntersecting(input: Vec2[]): boolean {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of input) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const eps = Math.hypot(x1 - x0, y1 - y0) * 1e-7; // scale-free: ~1 cm on a 100 m plot, in metres or degrees
  // a repeated corner (consecutive, or first = last) is a zero-length edge, not a pinch: drop it first
  const ring = input.filter((p, i) => { const q = input[(i + 1) % input.length]; return input.length < 2 || Math.hypot(p[0] - q[0], p[1] - q[1]) >= eps; });
  const n = ring.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a1 = ring[i], a2 = ring[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
      const b1 = ring[j], b2 = ring[(j + 1) % n];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
      if (distPointSegment(a1, b1, b2) < eps || distPointSegment(a2, b1, b2) < eps
        || distPointSegment(b1, a1, a2) < eps || distPointSegment(b2, a1, a2) < eps) return true;
    }
  }
  return false;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export function distPointSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function perimeter(ring: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) s += dist(ring[i], ring[(i + 1) % ring.length]);
  return s;
}
