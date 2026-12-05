// Thin wrapper around manifold-3d (WASM). CrossSection = Clipper2 polygon booleans/offsets;
// Manifold = solid CSG. All WASM objects are freed through a Scope so live dragging does not leak.
import Module from 'manifold-3d';
import type { CrossSection as CS, Manifold as MF, ManifoldToplevel } from 'manifold-3d';
import type { Vec2 } from '../geo/projection';

let wasm: ManifoldToplevel | null = null;
let pending: Promise<void> | null = null;

/** Initialise manifold once. In the browser pass the URL of manifold.wasm (Vite `?url` import). */
export function initGeometry(wasmUrl?: string): Promise<void> {
  if (wasm) return Promise.resolve();
  if (!pending) {
    pending = (async () => {
      const m = await (wasmUrl ? Module({ locateFile: () => wasmUrl }) : Module());
      m.setup();
      wasm = m;
    })();
  }
  return pending;
}

export function geometryReady(): boolean {
  return wasm !== null;
}

function W(): ManifoldToplevel {
  if (!wasm) throw new Error('geometry kernel not initialised: await initGeometry() first');
  return wasm;
}

export type Ring = Vec2[];
export type Polys = Ring[]; // a set of simple polygons (outer CCW, holes CW), as manifold returns them

/** Tracks WASM objects created during one computation and deletes them in free(). */
export class Scope {
  private items: { delete(): void }[] = [];
  t<T extends { delete(): void }>(x: T): T {
    this.items.push(x);
    return x;
  }
  free(): void {
    for (const it of this.items) {
      try {
        it.delete();
      } catch {
        /* already freed */
      }
    }
    this.items = [];
  }
}

export function cs(S: Scope, polys: Ring[] | Ring): CS {
  if (!polys.length) return emptyCS(S);
  const p = (Array.isArray(polys[0]?.[0]) ? polys : [polys]) as Ring[];
  return S.t(new (W().CrossSection)(p as never, 'NonZero'));
}

export function emptyCS(S: Scope): CS {
  return S.t(new (W().CrossSection)([[]] as never, 'NonZero'));
}

export function circle(S: Scope, c: Vec2, r: number, segs = 40): CS {
  const base = S.t(W().CrossSection.circle(r, segs));
  return S.t(base.translate(c[0], c[1]));
}

/** Region within distance d of segment a–b (rectangle + round caps): exact Euclidean distance. */
export function segmentBuffer(S: Scope, a: Vec2, b: Vec2, d: number): CS | null {
  if (d <= 0) return null;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  if (L < 1e-9) return circle(S, a, d);
  const nx = (-dy / L) * d, ny = (dx / L) * d;
  const rect = cs(S, [
    [a[0] + nx, a[1] + ny],
    [a[0] - nx, a[1] - ny],
    [b[0] - nx, b[1] - ny],
    [b[0] + nx, b[1] + ny],
  ]);
  return S.t(S.t(rect.add(circle(S, a, d))).add(circle(S, b, d)));
}

/** plot minus the per-edge buffers: points at distance ≥ d_i from every edge i. Exact for concave plots. */
export function insetPerEdge(S: Scope, plot: CS, ring: Ring, d: number[]): CS {
  const bufs: CS[] = [];
  for (let i = 0; i < ring.length; i++) {
    const b = segmentBuffer(S, ring[i], ring[(i + 1) % ring.length], d[i]);
    if (b) bufs.push(b);
  }
  if (!bufs.length) return plot;
  const cut = S.t(W().CrossSection.union(bufs));
  return S.t(plot.subtract(cut));
}

/** Half-plane { p : u·(p − a) ≥ dMin } as a large polygon (u = unit inward normal). */
export function halfPlane(S: Scope, a: Vec2, u: Vec2, dMin: number, R = 5000): CS {
  const t: Vec2 = [-u[1], u[0]];
  const o: Vec2 = [a[0] + u[0] * dMin, a[1] + u[1] * dMin];
  const ring: Ring = [
    [o[0] - t[0] * R, o[1] - t[1] * R],
    [o[0] + t[0] * R, o[1] + t[1] * R],
    [o[0] + t[0] * R + u[0] * 2 * R, o[1] + t[1] * R + u[1] * 2 * R],
    [o[0] - t[0] * R + u[0] * 2 * R, o[1] - t[1] * R + u[1] * 2 * R],
  ];
  return cs(S, ring); // NonZero fill rule: winding does not matter
}

export function toPolys(c: CS): Polys {
  return c.toPolygons().map((r) => r.map((p) => [p[0], p[1]] as Vec2));
}

export function area(c: CS): number {
  return c.area();
}

export function extrudeAt(S: Scope, c: CS, z0: number, h: number): MF {
  const m = S.t(c.extrude(h));
  return z0 === 0 ? m : S.t(m.translate(0, 0, z0));
}

export function unionM(S: Scope, ms: MF[]): MF {
  if (!ms.length) return S.t(new (W().Manifold)({ numProp: 3, vertProperties: new Float32Array(), triVerts: new Uint32Array() } as never));
  if (ms.length === 1) return ms[0];
  return S.t(W().Manifold.union(ms));
}

export function unionCS(S: Scope, cs2: CS[]): CS {
  if (!cs2.length) return emptyCS(S);
  if (cs2.length === 1) return cs2[0];
  return S.t(W().CrossSection.union(cs2));
}

export interface MeshData {
  positions: Float32Array;
  indices: Uint32Array;
}

export function meshOf(m: MF): MeshData | null {
  if (m.isEmpty()) return null;
  const mesh = m.getMesh();
  const np = mesh.numProp;
  const nv = mesh.vertProperties.length / np;
  const positions = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    positions[i * 3] = mesh.vertProperties[i * np];
    positions[i * 3 + 1] = mesh.vertProperties[i * np + 1];
    positions[i * 3 + 2] = mesh.vertProperties[i * np + 2];
  }
  return { positions, indices: new Uint32Array(mesh.triVerts) };
}

/** Keep the part of m below the sky plane z ≤ k·(W + u·(p − a)). */
export function trimSkyPlane(S: Scope, m: MF, a: Vec2, u: Vec2, W0: number, k: number): MF {
  // k·u·p − z ≥ k·u·a − k·W  → normal (k·u, −1), offset (k·u·a − k·W), normalised
  const len = Math.hypot(k * u[0], k * u[1], 1);
  const n: [number, number, number] = [(k * u[0]) / len, (k * u[1]) / len, -1 / len];
  const off = (k * (u[0] * a[0] + u[1] * a[1]) - k * W0) / len;
  return S.t(m.trimByPlane(n, off));
}
