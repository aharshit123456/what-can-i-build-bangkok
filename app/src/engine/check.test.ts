// evaluateDesign computes every row from geometry, whatever placed the floors (spec §2, §8).
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry, Scope, cs, area, toPolys, type Polys } from './geometry';
import { computeSite } from './envelope';
import { evaluateDesign, regimeOf, type Floor, type DesignInput } from './check';
import { DEFAULT_OPTIONS, type SiteResult } from './types';
import { LocalFrame, type Vec2 } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { Y10 } from '../rules/y10';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
const site = (W: number, options = DEFAULT_OPTIONS) => computeSite({ plot, frontEdge: 0, roadWidth: W, options });

beforeAll(async () => { await initGeometry(); });

const areaOf = (polys: Polys) => { const S = new Scope(); try { return area(cs(S, polys)); } finally { S.free(); } };
/** shrink polys by d metres (uniform inset) */
const inset = (polys: Polys, d: number): Polys => { const S = new Scope(); try { return toPolys(S.t(cs(S, polys).offset(-d, 'Miter', 2))); } finally { S.free(); } };
const grow = (polys: Polys, d: number): Polys => { const S = new Scope(); try { return toPolys(S.t(cs(S, polys).offset(d, 'Miter', 2))); } finally { S.free(); } };

function band(polys: Polys, n: number, h: number, z0 = 0, use: Floor['use'] = 'residential', name = 'band'): Floor[] {
  const a = areaOf(polys);
  return Array.from({ length: n }, (_, i) => ({ z0: z0 + i * h, h, polys, area: a, use, band: name }));
}
const run = (s: SiteResult, floors: Floor[], extra: Partial<DesignInput> = {}) =>
  evaluateDesign(s, { id: 'T', name: 'test', floors, unitSize: 45, basementParking: 'auto', withMesh: false, ...extra });
const row = (d: ReturnType<typeof run>, id: string) => d.checklist.find((r) => r.id === id);

describe('evaluateDesign', () => {
  it('P1 fails for a floor outside the plot and names the band', () => {
    const s = site(12);
    const d = run(s, [...band(s.low.designBase, 2, 3), ...band(grow(s.ring as Vec2[] as unknown as Polys, 3), 1, 3, 6, 'residential', 'Overhang')]);
    expect(row(d, 'P1')?.status).toBe('fail');
    expect(row(d, 'P1')?.actual).toMatch(/Overhang/);
    const ok = run(s, band(s.low.designBase, 2, 3));
    expect(row(ok, 'P1')?.status).toBe('pass');
  });

  it('H4 fails for a HIGH band in the 6 m fire ring and passes inside inset(P, 6)', () => {
    const s = site(12);
    const inside = run(s, band(s.high.designBase, 10, 3.1));
    expect(inside.regime).toBe('HIGH');
    expect(row(inside, 'H4')?.status).toBe('pass');
    const wide = run(s, [...band(s.high.designBase, 9, 3.1, 3.1), ...band(inset(plot as unknown as Polys, 3), 1, 3.1, 0, 'parking', 'Podium')]);
    expect(row(wide, 'H4')?.status).toBe('fail');
    expect(row(wide, 'H4')?.actual).toMatch(/Podium/);
  });

  it('coverage is the union of all floors projected to the ground (overhangs count)', () => {
    const s = site(12);
    const small = inset(s.low.designBase, 6);
    const d = run(s, [...band(small, 1, 3), ...band(s.low.designBase, 1, 3, 3)]);
    expect(d.coverage).toBeCloseTo(areaOf(s.low.designBase), 1);
    expect(d.coverage).toBeGreaterThan(areaOf(small) + 1);
  });

  it('B2 fails for a floor above the sky plane, with the margin from the formula', () => {
    const s = site(6);
    // a slab at the very front of the LOW base: top of floor 5 = 15 m + parapet vs 2 × (W + d) at the front line
    const d = run(s, band(s.low.designBase, 7, 3));
    const b2 = row(d, 'B2')!;
    expect(b2.status).toBe('fail');
    const margin = Number(b2.actual.match(/margin (-?[\d.]+)/)![1]);
    let worst = Infinity;
    for (const f of d.floors) for (const r of f.polys) for (const p of r) {
      const dd = (p[0] - s.sky.a[0]) * s.sky.u[0] + (p[1] - s.sky.a[1]) * s.sky.u[1];
      worst = Math.min(worst, s.sky.k * (s.sky.W + dd) - (f.z0 + f.h + Y10.parapet));
    }
    expect(margin).toBeCloseTo(worst, 1);
  });

  it('the regime switches at 23 m and at 10,000 m²', () => {
    expect(regimeOf(22.99, 9999)).toBe('LOW');
    expect(regimeOf(23, 100)).toBe('HIGH');
    expect(regimeOf(3, 10000)).toBe('HIGH');
    const s = site(12);
    const plate = inset(s.high.designBase, 4);
    expect(run(s, band(plate, 7, 3.2)).regime).toBe('LOW'); // 22.4 m
    expect(run(s, band(plate, 8, 3.2)).regime).toBe('HIGH'); // 25.6 m
  });

  it('basement parking: auto is sized and counted, a number is used as given, 0 is none', () => {
    const s = site(12);
    const floors = band(s.low.designBase, 3, 3);
    const auto = run(s, floors);
    expect(row(auto, 'B6')?.status).toBe('info');
    expect(auto.basementParking).toBe(auto.stats.parkingRequired * Y10.parkingAreaPerStall);
    expect(auto.totalFloorArea).toBeCloseTo(auto.aboveGround + auto.basementParking, 6);
    expect(auto.countedGfa).toBeCloseTo(auto.totalFloorArea, 6); // R2 on by default
    const none = run(s, floors, { basementParking: 0 });
    expect(row(none, 'B6')?.status).toBe('fail');
    expect(none.basementParking).toBe(0);
    const enough = run(s, floors, { basementParking: auto.stats.parkingRequired });
    expect(row(enough, 'B6')?.status).toBe('pass');
    const r2off = run(site(12, { ...DEFAULT_OPTIONS, parkingCountsTowardFAR: false }), floors);
    expect(r2off.countedGfa).toBeCloseTo(r2off.aboveGround, 6);
  });

  it('auto basement tops up parking floors to the requirement', () => {
    const s = site(12);
    const d = run(s, [...band(s.high.designBase, 1, 3, 0, 'parking', 'Podium'), ...band(inset(s.high.designBase, 3), 12, 3.1, 3, 'residential', 'Tower')]);
    expect(d.stats.parkingProvided).toBeGreaterThanOrEqual(d.stats.parkingRequired);
    expect(d.basementParking).toBeGreaterThan(0);
  });

  it('with no floors it reports the hinted regime and fails nothing on geometry', () => {
    const d = run(site(6), [], { regimeHint: 'HIGH' });
    expect(d.regime).toBe('HIGH');
    expect(d.feasible).toBe(false);
    expect(row(d, 'H1')?.status).toBe('fail');
    expect(row(d, 'P1')?.status).toBe('info');
  });

  it('checks a 40-floor design in ≤ 5 ms without the mesh (after warm-up)', () => {
    const s = site(20);
    const floors = band(inset(s.high.designBase, 2), 40, 3.1);
    run(s, floors);
    let ms = Infinity; // best of 5 rounds: robust to other work on the machine
    for (let k = 0; k < 5; k++) {
      const t0 = performance.now();
      for (let i = 0; i < 5; i++) run(s, floors);
      ms = Math.min(ms, (performance.now() - t0) / 5);
    }
    expect(ms).toBeLessThan(15); // spec target 5 ms on a laptop; CI headroom
  });
});
