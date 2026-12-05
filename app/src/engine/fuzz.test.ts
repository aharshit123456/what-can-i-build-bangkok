// "We will try to break it": property tests over random and adversarial plots.
// The engine must never throw on a valid (non-self-intersecting) plot, never return NaN, and, above all,
// never let a design be shown as compliant when an independent re-check of the geometry says otherwise.
// Seeded, so a failure is reproducible: the case name carries the seed.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry, Scope, cs, area } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS, type DesignResult } from './designs';
import { designVerdict } from './verdict';
import { explainRules } from './explain';
import { DEFAULT_OPTIONS, type EngineOptions, type SiteResult } from './types';
import { Y10 } from '../rules/y10';
import { openShare } from './limits';
import { useGate } from '../rules/uses';
import { distPointSegment, isSelfIntersecting } from '../geo/polygon';
import type { Vec2 } from '../geo/projection';

beforeAll(async () => { await initGeometry(); });

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Gen = (r: () => number) => Vec2[];
const rect = (w: number, h: number, rot = 0): Vec2[] => {
  const c = Math.cos(rot), s = Math.sin(rot);
  return ([[0, 0], [w, 0], [w, h], [0, h]] as Vec2[]).map(([x, y]) => [x * c - y * s, x * s + y * c]);
};
const GENS: Record<string, Gen> = {
  convex: (r) => { const n = 3 + Math.floor(r() * 9), R = 10 + r() * 120; const a = Array.from({ length: n }, () => r() * 2 * Math.PI).sort((x, y) => x - y); return a.map((t) => [R * Math.cos(t), R * Math.sin(t) * (0.3 + r())]); },
  star: (r) => { const n = 5 + Math.floor(r() * 20), R = 20 + r() * 100; return Array.from({ length: 2 * n }, (_, i) => { const t = (i / (2 * n)) * 2 * Math.PI, rr = i % 2 ? R * (0.3 + 0.5 * r()) : R; return [rr * Math.cos(t), rr * Math.sin(t)] as Vec2; }); },
  rect: (r) => rect(5 + r() * 200, 5 + r() * 200, r() * Math.PI),
  sliver: (r) => rect(100 + r() * 400, 0.5 + r() * 8, r() * Math.PI),
  tiny: (r) => rect(1 + r() * 10, 1 + r() * 10, r()),
  huge: (r) => rect(300 + r() * 400, 300 + r() * 400, r()),
  L: (r) => { const a = 30 + r() * 80, b = 30 + r() * 80, t = 8 + r() * 25; return [[0, 0], [a, 0], [a, t], [t, t], [t, b], [0, b]]; },
  U: (r) => { const a = 40 + r() * 80, b = 30 + r() * 80, t = 6 + r() * 15; return [[0, 0], [a, 0], [a, b], [a - t, b], [a - t, t], [t, t], [t, b], [0, b]]; },
  many: (r) => { const n = 60 + Math.floor(r() * 200), R = 30 + r() * 60; return Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, rr = R * (1 + 0.08 * Math.sin(7 * t) + 0.02 * r()); return [rr * Math.cos(t), rr * Math.sin(t)] as Vec2; }); },
  collinear: (r) => { const w = 20 + r() * 60, h = 20 + r() * 60; return [[0, 0], [w / 3, 0], [(2 * w) / 3, 0], [w, 0], [w, h], [w / 2, h], [0, h]]; },
  duplicate: (r) => { const p = rect(20 + r() * 60, 20 + r() * 60, r()); return [p[0], p[0], p[1], p[2], p[2], p[3]]; },
  spike: (r) => { const w = 40 + r() * 40, h = 40 + r() * 40; return [[0, 0], [w, 0], [w, h], [w / 2 + 0.01, h], [w / 2, h + 80 + r() * 100], [w / 2 - 0.01, h], [0, h]]; },
  cw: (r) => rect(20 + r() * 60, 20 + r() * 60, r()).reverse(),
  triangle: (r) => [[0, 0], [20 + r() * 100, 0], [r() * 60, 20 + r() * 100]],
  farOrigin: (r) => rect(30 + r() * 40, 30 + r() * 40, r()).map(([x, y]) => [x + 4000, y - 3000] as Vec2),
};
const WS = [0.1, 3, 6, 9.99, 10, 12, 17.99, 18, 20, 20.01, 30, 60, 200];
const OPTS: EngineOptions[] = [
  DEFAULT_OPTIONS,
  { ...DEFAULT_OPTIONS, plantedBase: 'required' },
  { ...DEFAULT_OPTIONS, farBonus: 0.2, parkingCountsTowardFAR: false },
  { ...DEFAULT_OPTIONS, openSpaceBase: 'largestFloor', condoUnitInterpretation: 'all_units', areaBasis: 'gfa_excluding_parking' },
  { ...DEFAULT_OPTIONS, use: 'hotel' },
  { ...DEFAULT_OPTIONS, use: 'office', parkingCountsTowardFAR: false },
  { ...DEFAULT_OPTIONS, use: 'retail', nearStation: true },
  { ...DEFAULT_OPTIONS, use: 'mixed', plantedBase: 'required' },
  { ...DEFAULT_OPTIONS, use: 'apartment', farBonus: 0.2 },
];

const finite = (x: number) => Number.isFinite(x);
const TOL = 1e-3;

/** Independent re-checks of a design that the verdict would show as PASS or CONDITIONAL. */
function audit(site: SiteResult, d: DesignResult): string[] {
  const bad: string[] = [];
  const S = new Scope();
  try {
    const plot = cs(S, site.ring);
    const sky = site.sky;
    let prevTop = 0;
    for (const f of d.floors) {
      if (!(f.area > 0)) bad.push(`floor area ${f.area}`);
      if (f.z0 + 1e-6 < prevTop) bad.push(`floors overlap in z at ${f.z0}`);
      prevTop = f.z0 + f.h;
      const outside = area(S.t(cs(S, f.polys).subtract(plot)));
      if (outside > 0.5) bad.push(`floor at z=${f.z0} sticks out of the plot by ${outside.toFixed(2)} m²`);
      const top = f.z0 + f.h + Y10.parapet;
      for (const ring of f.polys) for (const p of ring) {
        const dd = (p[0] - sky.a[0]) * sky.u[0] + (p[1] - sky.a[1]) * sky.u[1];
        if (top > sky.k * (sky.W + dd) + TOL) bad.push(`sky plane: top ${top.toFixed(2)} > ${(sky.k * (sky.W + dd)).toFixed(2)} at d=${dd.toFixed(2)}`);
        const setback = d.regime === 'LOW' ? site.b1 : Y10.h3Boundary;
        if (dd + TOL < setback) bad.push(`road setback ${dd.toFixed(2)} < ${setback}`);
        if (d.regime === 'HIGH') {
          for (let i = 0; i < site.ring.length; i++) {
            const dist = distPointSegment(p, site.ring[i], site.ring[(i + 1) % site.ring.length]);
            if (dist + TOL < Y10.h3Boundary) { bad.push(`H3: vertex ${dist.toFixed(2)} m from boundary`); break; }
          }
        }
      }
    }
    const capPlan = site.gfaMaxPlan;
    if (d.countedGfa > capPlan + 1e-6) bad.push(`counted GFA ${d.countedGfa} > plan cap ${capPlan}`);
    if (d.countedGfa > Y10.h5FarCap * site.plotArea + 1e-6) bad.push(`counted GFA above building-control FAR 10`);
    if (d.regime === 'LOW') {
      if (d.slabHeight >= Y10.highRiseSlab) bad.push(`A slab ${d.slabHeight} ≥ 23 m`);
      if (d.totalFloorArea >= Y10.elbGfa) bad.push(`A total ${d.totalFloorArea} ≥ 10,000 m²`);
    } else {
      if (site.W < Y10.h1MinRoad) bad.push(`B shown with W ${site.W} < 10`);
      if (site.frontageLength < Y10.h1MinFrontage) bad.push(`B shown with frontage ${site.frontageLength} < 12`);
      if (d.totalFloorArea > 30000 && site.W < 18) bad.push(`B > 30,000 m² on a road < 18 m`);
    }
    const open = site.plotArea - d.coverage;
    if (open + 1e-6 < openShare(site.options) * site.plotArea && site.options.openSpaceBase === 'plot') bad.push(`open space ${open} < ${openShare(site.options) * 100}% of plot`);
    const g = useGate(site.options.use, site.W, site.options.nearStation, DEFAULT_DESIGN_PARAMS.unitSize);
    const gated = site.options.use === 'mixed' ? d.retail : d.residential;
    if (gated > g.cap + 1e-6) bad.push(`use gate: ${gated} > ${g.cap}`);
  } finally {
    S.free();
  }
  return bad;
}

interface Outcome { kind: string; seed: number; W: number; opt: number; ok: boolean; problems: string[] }

function runCase(kind: string, seed: number): Outcome[] {
  const r = rng(seed);
  const ring = GENS[kind](r);
  const out: Outcome[] = [];
  if (isSelfIntersecting(ring)) return out; // the app rejects these before the engine sees them
  const W = WS[Math.floor(r() * WS.length)];
  const oi = Math.floor(r() * OPTS.length);
  const fe = Math.floor(r() * ring.length);
  const problems: string[] = [];
  try {
    const site = computeSite({ plot: ring, frontEdge: fe, roadWidth: W, options: OPTS[oi] });
    for (const k of ['plotArea', 'perimeter', 'b1', 'gfaMaxPlan'] as const) if (!finite(site[k])) problems.push(`site.${k} = ${site[k]}`);
    const a = designA(site, DEFAULT_DESIGN_PARAMS);
    const b = designB(site, DEFAULT_DESIGN_PARAMS);
    explainRules(site, { A: a, B: b });
    for (const d of [a, b]) {
      for (const k of ['countedGfa', 'totalFloorArea', 'slabHeight', 'topHeight', 'coverage'] as const) if (!finite(d[k])) problems.push(`${d.id}.${k} = ${d[k]}`);
      const v = designVerdict(d, site, true);
      if (v.status === 'pass' && v.failing.length) problems.push(`${d.id} PASS with failing rows`);
      if (v.status !== 'fail') problems.push(...audit(site, d).map((m) => `${d.id} [${v.status}] ${m}`));
      if (d.id === 'B' && !site.high.allowed && (d.floors.length || v.status !== 'fail')) problems.push('B generated although HIGH not allowed');
      if (d.openSpace) {
        const o = d.openSpace;
        if (Math.abs(o.shortfall - Math.max(0, o.plantedRequired - o.permeable)) > 1e-6) problems.push(`${d.id} Z4 shortfall inconsistent`);
        const z4 = d.checklist.find((c) => c.id === 'Z4');
        if (z4 && (z4.status === 'pass') !== o.passes) problems.push(`${d.id} Z4 row ${z4.status} vs breakdown ${o.passes}`);
      }
    }
  } catch (e) {
    problems.push(`threw: ${(e as Error).message}`);
  }
  out.push({ kind, seed, W, opt: oi, ok: problems.length === 0, problems });
  return out;
}

describe('fuzz: random and adversarial plots', () => {
  const N = Number(process.env.FUZZ_N ?? 25);
  for (const kind of Object.keys(GENS)) {
    it(`${kind} × ${N}`, () => {
      const failures: Outcome[] = [];
      for (let i = 0; i < N; i++) for (const o of runCase(kind, 1000 * (kind.length + 1) + i)) if (!o.ok) failures.push(o);
      const summary = failures.slice(0, 6).map((f) => `seed ${f.seed} W=${f.W} opt=${f.opt}: ${[...new Set(f.problems)].slice(0, 4).join(' | ')}`);
      expect(summary, `${failures.length}/${N} cases failed`).toEqual([]);
    }, 120000);
  }
});
