// Envelope algorithm, spec §4. Pure TypeScript + manifold-3d; no UI imports.
import type { Vec2 } from '../geo/projection';
import { distPointSegment, perimeter as ringPerimeter, signedArea } from '../geo/polygon';
import { Y10 } from '../rules/y10';
import {
  Scope, area, cs, extrudeAt, insetPerEdge, meshOf, toPolys, trimSkyPlane, unionM, type Polys,
} from './geometry';
import type { CrossSection } from 'manifold-3d';
import { gfaMaxPlan, regimeLimits } from './limits';
import type { FootprintBand, OutlineSeg, RegimeResult, SiteInput, SiteResult, SkyPlane } from './types';

export function b1Setback(W: number): { value: number; case: string } {
  const value = Y10.b1(W);
  const c = W < 10 ? `W < 10 → 6 m from centreline = 6 − W/2` : W <= 20 ? `10 ≤ W ≤ 20 → W/10` : `W > 20 → 2 m`;
  return { value, case: c };
}

function frontGeometry(ring: Vec2[], fe: number, ccw: boolean, W: number): SkyPlane {
  const a = ring[fe];
  const b = ring[(fe + 1) % ring.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const t: Vec2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  // inward normal: left of edge for CCW rings, right for CW
  const u: Vec2 = ccw ? [-t[1], t[0]] : [t[1], -t[0]];
  let dMax = 0, tMin = 0, tMax = L;
  for (const p of ring) {
    const rx = p[0] - a[0], ry = p[1] - a[1];
    dMax = Math.max(dMax, rx * u[0] + ry * u[1]);
    const tt = rx * t[0] + ry * t[1];
    tMin = Math.min(tMin, tt);
    tMax = Math.max(tMax, tt);
  }
  const farEdge: [Vec2, Vec2] = [
    [a[0] - u[0] * W, a[1] - u[1] * W],
    [b[0] - u[0] * W, b[1] - u[1] * W],
  ];
  return { k: Y10.skyPlaneSlope, W, a, t, u, farEdge, dMax, tMin, tMax };
}

/** Colour each footprint boundary segment by the plot edge (and so the rule) that produced it. */
function classifyOutline(polys: Polys, ring: Vec2[], d: number[], keyOf: (edge: number) => string, extra?: (m: Vec2) => string | null): OutlineSeg[] {
  const out: OutlineSeg[] = [];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const m: Vec2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      let best = -1, bestErr = Infinity;
      for (let e = 0; e < ring.length; e++) {
        const err = Math.abs(distPointSegment(m, ring[e], ring[(e + 1) % ring.length]) - d[e]);
        if (err < bestErr) { bestErr = err; best = e; }
      }
      let rule = bestErr < 0.15 ? keyOf(best) : 'other';
      if (rule === 'other' && extra) rule = extra(m) ?? 'other';
      out.push({ a: p, b: q, rule });
    }
  }
  return out;
}

function computeLow(S: Scope, input: SiteInput, ring: Vec2[], plotCS: CrossSection, sky: SkyPlane, b1: number, A: number): RegimeResult {
  const fe = input.frontEdge;
  // L1 (rev.): MR 55 ข้อ 50 keys on whole-building height; a 9–23 m building needs 3 m at every level.
  const d = ring.map((_, i) => (i === fe ? b1 : Y10.lowNeighbour));
  const F = insetPerEdge(S, plotCS, ring, d);
  const cap = Y10.highRiseSlab; // C1: slab must stay below 23 m
  let env = F.isEmpty() ? unionM(S, []) : extrudeAt(S, F, 0, cap);
  env = trimSkyPlane(S, env, sky.a, sky.u, sky.W, sky.k);
  const pF = toPolys(F);
  const bands: FootprintBand[] = [
    { label: `all levels: B1 ${b1.toFixed(2)} m on the frontage, ${Y10.lowNeighbour} m on neighbour edges (L1/L3)`, zFrom: 0, zTo: cap, polys: pF, area: area(F) },
  ];
  const outline = classifyOutline(pF, ring, d, (e) => (e === fe ? 'B1' : 'L1'));
  const bb = env.isEmpty() ? null : env.boundingBox();
  const limits = regimeLimits('LOW', A, sky.W, area(F), input.options);
  return {
    regime: 'LOW', allowed: !F.isEmpty(), bands, outline,
    mesh: meshOf(env), volume: env.volume(), heightCap: cap, topHeight: bb ? bb.max[2] : 0, limits, designBase: pF,
  };
}

function computeHigh(S: Scope, input: SiteInput, ring: Vec2[], plotCS: CrossSection, sky: SkyPlane, frontLen: number, A: number): RegimeResult {
  const fe = input.frontEdge, W = input.roadWidth;
  const d6 = ring.map(() => Y10.h3Boundary); // H3: 6 m everywhere; on the road edge max(B1, 6) = 6
  const inset = insetPerEdge(S, plotCS, ring, d6);
  // H2 access corridor: 12 m wide strip from the frontage midpoint to the 6 m line (building face).
  const a = ring[fe], b = ring[(fe + 1) % ring.length];
  const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const hw = Y10.h2CorridorWidth / 2, depth = Y10.h3Boundary; // reaches exactly the 6 m line
  const { t, u } = sky;
  const corridorRaw = cs(S, [
    [mid[0] - t[0] * hw - u[0] * 0.01, mid[1] - t[1] * hw - u[1] * 0.01],
    [mid[0] + t[0] * hw - u[0] * 0.01, mid[1] + t[1] * hw - u[1] * 0.01],
    [mid[0] + t[0] * hw + u[0] * depth, mid[1] + t[1] * hw + u[1] * depth],
    [mid[0] - t[0] * hw + u[0] * depth, mid[1] - t[1] * hw + u[1] * depth],
  ]);
  const corridor = S.t(corridorRaw.intersect(plotCS));
  const F = S.t(inset.subtract(corridor));
  const pF = toPolys(F);
  const bands: FootprintBand[] = [{ label: 'all levels: 6 m from every boundary (H3) − access corridor (H2)', zFrom: 0, zTo: Infinity, polys: pF, area: area(F) }];
  const outline = classifyOutline(pF, ring, d6, () => 'H3');

  const reasons: string[] = [];
  if (frontLen < Y10.h1MinFrontage) reasons.push(`frontage ${frontLen.toFixed(1)} m < 12 m`);
  if (W < Y10.h1MinRoad) reasons.push(`road W ${W.toFixed(1)} m < 10 m`);
  if (F.isEmpty()) reasons.push('nothing left after 6 m setbacks (H3)');
  const allowed = reasons.length === 0;
  const limits = regimeLimits('HIGH', A, W, area(F), input.options);
  if (!allowed) {
    return { regime: 'HIGH', allowed, reason: `H1 fails: ${reasons.join('; ')}`, bands, outline, corridor: toPolys(corridor), mesh: null, volume: 0, heightCap: null, topHeight: 0, limits, designBase: pF };
  }
  const H = sky.k * (W + sky.dMax) + 1;
  let env = extrudeAt(S, F, 0, H);
  env = trimSkyPlane(S, env, sky.a, sky.u, sky.W, sky.k);
  const bb = env.isEmpty() ? null : env.boundingBox();
  return {
    regime: 'HIGH', allowed, bands, outline, corridor: toPolys(corridor), mesh: meshOf(env), volume: env.volume(),
    heightCap: null, topHeight: bb ? bb.max[2] : 0, limits, designBase: pF,
  };
}

export function computeSite(input: SiteInput): SiteResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ring = input.plot;
  if (ring.length < 3) throw new Error('plot needs at least 3 vertices');
  const sa = signedArea(ring);
  const ccw = sa > 0;
  const A = Math.abs(sa);
  const fe = ((input.frontEdge % ring.length) + ring.length) % ring.length;
  const inp: SiteInput = { ...input, frontEdge: fe };
  const W = input.roadWidth;
  const { value: b1, case: b1Case } = b1Setback(W);
  const sky = frontGeometry(ring, fe, ccw, W);
  const fa = ring[fe], fb = ring[(fe + 1) % ring.length];
  const frontLen = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);

  const S = new Scope();
  try {
    const plotCS = cs(S, ring);
    const low = computeLow(S, inp, ring, plotCS, sky, b1, A);
    const high = computeHigh(S, inp, ring, plotCS, sky, frontLen, A);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      ring, ccw, plotArea: A, perimeter: ringPerimeter(ring), frontEdge: fe, frontageLength: frontLen, W, b1, b1Case, sky,
      gfaMaxPlan: gfaMaxPlan(A, input.options.farBonus), low, high, options: input.options, ms: t1 - t0,
    };
  } finally {
    S.free();
  }
}
