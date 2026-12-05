// Architectural massing for a concept design, built from the engine's floor plates.
// Nothing here may extend a design beyond what the engine checked: every band is the floor plate
// itself or an inward offset of it, the parapet is the 1.2 m the sky-plane check already includes,
// and the roof plant box is clipped so its top stays under the sky plane (B2).
// Output is plain arrays (vertex-coloured triangles + line segments) so the three.js layer can
// build and dispose BufferGeometries cheaply on every parameter change.
import * as THREE from 'three';
import type { Vec2 } from '../geo/projection';
import { pointInRing } from '../geo/polygon';
import { Scope, cs, halfPlane, toPolys, unionCS, type Polys } from '../engine/geometry';
import type { DesignResult } from '../engine/designs';
import type { SkyPlane } from '../engine/types';
import { Y10 } from '../rules/y10';

export interface Palette {
  slab: string;
  spandrel: string;
  glass: string;
  lobby: string;
  podium: string;
  podiumSlab: string;
  podiumOpening: string;
  parapet: string;
  plant: string;
}

/** A: low-rise residential block — warm white slabs, timber-tone spandrels, blue-grey glass. */
export const PALETTE_A: Palette = {
  slab: '#f3efe6', spandrel: '#c9a27a', glass: '#7f9fb6', lobby: '#3e5869',
  podium: '#b9a68c', podiumSlab: '#d8cbb6', podiumOpening: '#4a4e55', parapet: '#ece6da', plant: '#9aa1a8',
};
/** B: sandstone parking podium, white-and-glass tower. */
export const PALETTE_B: Palette = {
  slab: '#f6f5f1', spandrel: '#dad9d3', glass: '#6f93ad', lobby: '#3a5566',
  podium: '#b59c7e', podiumSlab: '#d9c9b1', podiumOpening: '#3f434a', parapet: '#efece6', plant: '#9aa1a8',
};

export interface MassingData {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** crease lines (slab edges, corners) as segment pairs */
  edges: Float32Array;
  /** vertical mullions on glazing bands */
  mullions: Float32Array;
  /** ground projection of the whole building */
  footprint: Polys;
  /** highest drawn point (top of parapet or plant box) */
  topZ: number;
  /** height of the plant box above the roof slab (0 if none fits) */
  plantHeight: number;
}

export const PLANT_BOX_HEIGHT = 2.4;
const SLAB = 0.35;

type V3 = [number, number, number];

function ringArea(r: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Group rings into (outer, holes[]) shapes by orientation and containment. */
function shapesOf(polys: Polys): { outer: Vec2[]; holes: Vec2[][] }[] {
  const outers = polys.filter((r) => r.length >= 3 && ringArea(r) > 1e-6);
  const holes = polys.filter((r) => r.length >= 3 && ringArea(r) < -1e-6);
  const shapes = outers.map((outer) => ({ outer, holes: [] as Vec2[][] }));
  for (const h of holes) {
    const s = shapes.find((x) => pointInRing(h[0], x.outer));
    if (s) s.holes.push(h);
  }
  return shapes;
}

class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  edges: number[] = [];
  mull: number[] = [];
  private cache = new Map<string, THREE.Color>();

  private color(hex: string): THREE.Color {
    let c = this.cache.get(hex);
    if (!c) { c = new THREE.Color(hex); this.cache.set(hex, c); } // linear working space
    return c;
  }

  tri(a: V3, b: V3, c: V3, hex: string): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1;
    nx /= L; ny /= L; nz /= L;
    const col = this.color(hex);
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nrm.push(nx, ny, nz);
      this.col.push(col.r, col.g, col.b);
    }
  }

  seg(a: V3, b: V3, into: number[] = this.edges): void {
    into.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  }

  /** Extrude polys (outer CCW, holes CW) between z0 and z1. Walls face outward; caps optional. */
  prism(polys: Polys, z0: number, z1: number, hex: string, o: { top?: string | false; bottom?: boolean; rings?: boolean; corners?: boolean } = {}): void {
    if (z1 - z0 < 1e-4) return;
    for (const r of polys) {
      const n = r.length;
      if (n < 3) continue;
      for (let i = 0; i < n; i++) {
        const p = r[i], q = r[(i + 1) % n];
        // outward normal = right of p→q for CCW outers and CW holes
        this.tri([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], hex);
        this.tri([p[0], p[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], hex);
        if (o.rings !== false) {
          this.seg([p[0], p[1], z1], [q[0], q[1], z1]);
          this.seg([p[0], p[1], z0], [q[0], q[1], z0]);
        }
        if (o.corners !== false) {
          const prev = r[(i - 1 + n) % n];
          const ax = p[0] - prev[0], ay = p[1] - prev[1], bx = q[0] - p[0], by = q[1] - p[1];
          const cos = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1);
          if (cos < Math.cos((25 * Math.PI) / 180)) this.seg([p[0], p[1], z0], [p[0], p[1], z1]);
        }
      }
    }
    if (o.top === false && !o.bottom) return;
    for (const s of shapesOf(polys)) {
      const contour = s.outer.map((p) => new THREE.Vector2(p[0], p[1]));
      const holes = s.holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
      const all = [s.outer, ...s.holes].flat();
      const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
      for (const [i, j, k] of faces) {
        const a = all[i], b = all[j], c = all[k];
        const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
        if (o.top !== false) {
          const [p, q] = ccw ? [b, c] : [c, b];
          this.tri([a[0], a[1], z1], [p[0], p[1], z1], [q[0], q[1], z1], o.top ?? hex);
        }
        if (o.bottom) {
          const [p, q] = ccw ? [c, b] : [b, c];
          this.tri([a[0], a[1], z0], [p[0], p[1], z0], [q[0], q[1], z0], hex);
        }
      }
    }
  }

  /** Vertical mullions roughly every `spacing` m along the outer rings, nudged outward. */
  mullions(polys: Polys, z0: number, z1: number, spacing = 3.0, out = 0.05): void {
    for (const r of polys) {
      if (ringArea(r) <= 0) continue;
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const n = Math.floor(L / spacing);
        if (n < 2) continue;
        const nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L;
        for (let k = 1; k < n; k++) {
          const t = k / n;
          const x = p[0] + (q[0] - p[0]) * t + nx * out, y = p[1] + (q[1] - p[1]) * t + ny * out;
          this.seg([x, y, z0], [x, y, z1], this.mull);
        }
      }
    }
  }
}

function inset(S: Scope, polys: Polys, d: number): Polys {
  return toPolys(S.t(cs(S, polys).offset(-d, 'Miter', 2)));
}

/** Largest inset (≥ minInset) that brings the area down to ≤ target. */
function insetToArea(S: Scope, polys: Polys, minInset: number, target: number): Polys {
  let lo = minInset, hi = minInset + 30;
  let best = inset(S, polys, minInset);
  if (polysArea(best) <= target) return best;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const p = inset(S, polys, mid);
    if (polysArea(p) > target) lo = mid;
    else { hi = mid; best = p; }
  }
  return best;
}

export function polysArea(polys: Polys): number {
  return polys.reduce((s, r) => s + ringArea(r), 0);
}

/**
 * Build the architectural massing of a design.
 * Per floor: a slab band flush with the plate (the visible floor line), then — set back inside the
 * plate — a recessed glazed lobby (ground floor), parking upstand + dark openings (podium), or a
 * spandrel band + glazing with mullions (residential). Parapets on every exposed roof edge, a plant
 * box on the top roof.
 */
export function buildMassing(d: DesignResult, sky: SkyPlane, pal: Palette): MassingData | null {
  // a pure function of its arguments: the 3D view asks again for the same design whenever only its verdict object
  // is new (a dragged corner, a new road width before the designs follow), so the last result per design is kept
  const hit = lastMassing.get(d);
  if (hit && hit.sky === sky && hit.pal === pal) return hit.m;
  const m = buildMassingNow(d, sky, pal);
  lastMassing.set(d, { sky, pal, m });
  return m;
}
const lastMassing = new WeakMap<DesignResult, { sky: SkyPlane; pal: Palette; m: MassingData | null }>();

function buildMassingNow(d: DesignResult, sky: SkyPlane, pal: Palette): MassingData | null {
  if (!d.floors.length) return null;
  const B = new Builder();
  const S = new Scope();
  try {
    const floors = d.floors;
    for (let k = 0; k < floors.length; k++) {
      const f = floors[k];
      const next = floors[k + 1];
      const z0 = f.z0, zt = f.z0 + f.h;
      const slab = Math.min(SLAB, f.h * 0.15);
      const zs = zt - slab;
      const parking = f.use === 'parking';
      if (k === 0) {
        // recessed, fully glazed ground floor (lobby / entrance)
        const lobby = inset(S, f.polys, 1.2);
        B.prism(lobby, z0, zs, pal.lobby, { top: false, rings: false });
        B.mullions(lobby, z0, zs, 4.0, 0.05);
      } else if (parking) {
        const up = inset(S, f.polys, 0.15);
        B.prism(up, z0, z0 + 1.1, pal.podium, { top: false, rings: false });
        B.prism(inset(S, f.polys, 0.7), z0 + 1.1, zs, pal.podiumOpening, { top: false, rings: false, corners: false });
      } else {
        const sp = inset(S, f.polys, 0.2);
        B.prism(sp, z0, z0 + 0.9, pal.spandrel, { top: false, rings: false });
        const gl = inset(S, f.polys, 0.35);
        B.prism(gl, z0 + 0.9, zs, pal.glass, { top: false, rings: false, corners: false });
        B.mullions(gl, z0 + 0.9, zs);
      }
      // slab band, flush with the plate: the floor line
      B.prism(f.polys, zs, zt, parking ? pal.podiumSlab : pal.slab, { bottom: true, top: parking ? pal.podiumSlab : pal.slab });
      // parapet on the roof edge not covered by the floor above (terraces, podium roof, main roof)
      const ringCS = S.t(cs(S, f.polys).subtract(cs(S, inset(S, f.polys, 0.3))));
      const exposed = next ? S.t(ringCS.subtract(cs(S, next.polys))) : ringCS;
      const par = toPolys(exposed);
      if (polysArea(par) > 0.3) B.prism(par, zt, zt + Y10.parapet, pal.parapet, { rings: true, corners: false });
    }
    // roof plant box on the top roof: ~12% of the roof, ≥ 3 m in from the edge, clipped by the sky plane
    const top = floors[floors.length - 1];
    const roofZ = top.z0 + top.h;
    let plantHeight = 0;
    const roofA = polysArea(top.polys);
    if (roofA > 120) {
      const box = insetToArea(S, top.polys, 3, 0.12 * roofA);
      const dMin = (roofZ + PLANT_BOX_HEIGHT) / sky.k - sky.W; // B2: top ≤ k·(W + d)
      const clipped = toPolys(S.t(cs(S, box).intersect(halfPlane(S, sky.a, sky.u, dMin))));
      if (polysArea(clipped) > 8) {
        B.prism(clipped, roofZ, roofZ + PLANT_BOX_HEIGHT, pal.plant);
        plantHeight = PLANT_BOX_HEIGHT;
      }
    }
    const footprint = toPolys(unionCS(S, floors.map((f) => cs(S, f.polys))));
    return {
      positions: new Float32Array(B.pos), normals: new Float32Array(B.nrm), colors: new Float32Array(B.col),
      edges: new Float32Array(B.edges), mullions: new Float32Array(B.mull), footprint,
      topZ: roofZ + Math.max(Y10.parapet, plantHeight), plantHeight,
    };
  } finally {
    S.free();
  }
}

/** Diagonal hatch lines clipped to polys (even-odd scanline), as segment pairs at height z. */
export function hatch(polys: Polys, z: number, spacing = 2.0, angleDeg = 45): Float32Array {
  const a = (angleDeg * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  // rotate into (u, v) where hatch lines are v = const
  const rot = (p: Vec2): Vec2 => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
  const inv = (u: number, v: number): Vec2 => [u * c - v * s, u * s + v * c];
  const rings = polys.map((r) => r.map(rot));
  let v0 = Infinity, v1 = -Infinity;
  for (const r of rings) for (const p of r) { v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }
  const out: number[] = [];
  for (let v = Math.ceil(v0 / spacing) * spacing; v <= v1; v += spacing) {
    const xs: number[] = [];
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        if ((p[1] <= v && q[1] > v) || (q[1] <= v && p[1] > v)) xs.push(p[0] + ((v - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
    }
    xs.sort((x, y) => x - y);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const A = inv(xs[i], v), Bp = inv(xs[i + 1], v);
      out.push(A[0], A[1], z, Bp[0], Bp[1], z);
    }
  }
  return new Float32Array(out);
}
