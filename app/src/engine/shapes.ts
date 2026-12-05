// Shape helpers shared by the design generators, the presets and the checker (local metres).
import type { CrossSection } from 'manifold-3d';
import type { Vec2 } from '../geo/projection';
import { Y10 } from '../rules/y10';
import { Scope, area, cs, emptyCS, halfPlane, type Polys } from './geometry';
import type { SkyPlane } from './types';

export function dOf(sky: SkyPlane, p: Vec2): number {
  return (p[0] - sky.a[0]) * sky.u[0] + (p[1] - sky.a[1]) * sky.u[1];
}
export function minD(sky: SkyPlane, polys: Polys): number {
  let m = Infinity;
  for (const r of polys) for (const p of r) m = Math.min(m, dOf(sky, p));
  return m;
}
/** d at which the sky plane allows a top at height z: z ≤ k(W + d) → d ≥ z/k − W */
export function dForHeight(sky: SkyPlane, z: number): number {
  return z / sky.k - sky.W;
}

/** Shrink a footprint uniformly until its area ≤ target (coverage limit). */
export function shrinkTo(S: Scope, c: CrossSection, target: number): CrossSection {
  if (area(c) <= target) return c;
  let lo = 0, hi = 40;
  // very large plots need more than 40 m of inset: widen the bracket (unchanged result whenever 40 m suffices)
  while (hi < 5000 && area(S.t(c.offset(-hi, 'Miter', 2))) > target) { lo = hi; hi *= 2; }
  let best = emptyCS(S);
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const s = S.t(c.offset(-mid, 'Miter', 2));
    if (area(s) > target) lo = mid;
    else { hi = mid; best = s; }
  }
  return best;
}

/** Rear part of c with area ≈ target (cut by a line parallel to the frontage). */
export function rearPart(S: Scope, c: CrossSection, sky: SkyPlane, target: number): CrossSection {
  if (area(c) <= target) return c;
  let lo = 0, hi = sky.dMax;
  let best = c;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const s = S.t(c.intersect(halfPlane(S, sky.a, sky.u, mid)));
    if (area(s) >= target) { lo = mid; best = s; } else hi = mid;
  }
  return best;
}

/**
 * Z4 diagnostics: the largest footprint (uniform inward offset of `base`) whose permeable ground meets the
 * planted requirement. Permeable = plot − footprint − (paved 6 m fire ring around it, if `paved6`).
 * `needFor(footprintArea)` lets the requirement depend on the footprint (R18 'provided' base).
 * Returns an empty section if no footprint works. Used only to explain a failure; it doesn't change the design.
 */
export function largestFootprintForPlanting(
  S: Scope, base: CrossSection, plotRing: Vec2[], plotArea: number, paved6: boolean, needFor: (footprint: number) => number,
): CrossSection {
  const ok = (g: CrossSection) => {
    const fa = area(g);
    let paved = 0;
    if (paved6 && fa > 0) paved = area(S.t(S.t(S.t(g.offset(Y10.h4FireRoad, 'Round')).intersect(cs(S, plotRing))).subtract(g)));
    return plotArea - fa - paved + 1e-6 >= needFor(fa);
  };
  if (ok(base)) return base;
  let lo = 0, hi = 40;
  let best = emptyCS(S);
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    const g = S.t(base.offset(-mid, 'Miter', 2));
    if (area(g) < 1) { hi = mid; continue; }
    if (ok(g)) { hi = mid; best = g; } else lo = mid;
  }
  return best;
}

