import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS } from './designs';
import { requiredStalls } from './limits';
import { DEFAULT_OPTIONS, type EngineOptions } from './types';
import type { Vec2 } from '../geo/projection';

const RECT: Vec2[] = [[0, 0], [40, 0], [40, 50], [0, 50]];
const site = (W: number, options: EngineOptions = DEFAULT_OPTIONS) => computeSite({ plot: RECT, frontEdge: 0, roadWidth: W, options });

beforeAll(async () => {
  await initGeometry();
});

describe('B6 parking (revised spec)', () => {
  const o = DEFAULT_OPTIONS;
  it('default basis is total floor area incl. parking: N = ceil(10,000 / (120 − 30)) = 112; 45 m² units → N_condo = 0', () => {
    expect(o.areaBasis).toBe('total_gfa');
    expect(requiredStalls(10000, 222, 45, o).stalls).toBe(112);
  });
  it('alternative basis, GFA excluding parking: ceil(10,000 / 120) = 84', () => {
    expect(requiredStalls(10000, 222, 45, { ...o, areaBasis: 'gfa_excluding_parking' }).stalls).toBe(84);
  });
  it('all_units stress test: one space per unit', () => {
    expect(requiredStalls(10000, 222, 45, { ...o, areaBasis: 'gfa_excluding_parking', condoUnitInterpretation: 'all_units' }).stalls).toBe(222);
  });
  it('units ≥ 60 m² count under the default', () => {
    expect(requiredStalls(10000, 142, 70, { ...o, areaBasis: 'gfa_excluding_parking' }).stalls).toBe(142);
  });
  it('closed form equals the circular definition N = ceil((A + 30N)/120) at its smallest solution', () => {
    for (const a of [500, 2345, 7999, 10000, 31234]) {
      const n = requiredStalls(a, 0, 45, o).stalls;
      expect(n).toBeGreaterThanOrEqual(Math.ceil((a + 30 * n) / 120));
      expect(n - 1).toBeLessThan(Math.ceil((a + 30 * (n - 1)) / 120));
    }
  });
  it('total_gfa basis with a given parking area', () => {
    expect(requiredStalls(10000, 0, 45, { ...o, areaBasis: 'total_gfa' }, 2000).stalls).toBe(100);
  });
});

describe('Design A (LOW) on the §6 plot', () => {
  it('W = 12, 2.8 m floors: 8 storeys would fit under 23 m but C2 (< 10,000 m² incl. basement parking) binds', () => {
    const d = designA(site(12), { ...DEFAULT_DESIGN_PARAMS, ftfLow: 2.8 });
    expect(d.feasible).toBe(true);
    expect(d.bindingRule).toBe('C2');
    expect(d.totalFloorArea).toBeLessThan(10000);
    expect(d.slabHeight).toBeLessThan(23);
    expect(d.coverage).toBeLessThanOrEqual(1400 + 0.5);
    expect(d.checklist.find((r) => r.id === 'C2')?.status).toBe('pass');
    expect(d.checklist.find((r) => r.id === 'B2')?.status).toBe('pass');
    expect(d.checklist.find((r) => r.id === 'B8')?.status).toBe('pass');
    expect(d.checklist.find((r) => r.id === 'Z4')?.status).toBe('pass');
  });
  it('W = 8: top floors step back for the sky plane (front plate smaller than the ground floor)', () => {
    const d = designA(site(8), { ...DEFAULT_DESIGN_PARAMS, ftfLow: 2.8 });
    expect(d.floors.length).toBeGreaterThan(2);
    expect(d.floors[d.floors.length - 1].area).toBeLessThanOrEqual(d.floors[0].area);
    expect(d.checklist.find((r) => r.id === 'B2')?.status).toBe('pass');
  });
});

describe('Design B (HIGH) on the §6 plot', () => {
  it('W = 12: feasible, GFA within FAR 8, every floor below the sky plane', () => {
    const d = designB(site(12), DEFAULT_DESIGN_PARAMS);
    expect(d.feasible).toBe(true);
    expect(d.countedGfa).toBeLessThanOrEqual(16000 + 1e-6);
    expect(d.checklist.find((r) => r.id === 'B2')?.status).toBe('pass');
    expect(d.checklist.find((r) => r.id === 'H3')?.status).toBe('pass');
    // podium sits on the 6 m line, so the whole building is "on the public way" (B8)
    expect(d.checklist.find((r) => r.id === 'B8')?.status).toBe('pass');
    // Z4: open space is almost all the paved 6 m fire ring → not enough permeable ground (it fails on Z4 alone)
    expect(d.checklist.filter((r) => r.status === 'fail').map((r) => r.id)).toEqual(['Z4']);
  });
  it('W = 12: the Z4 breakdown explains the failure and the possible fixes', () => {
    const o = designB(site(12), DEFAULT_DESIGN_PARAMS).openSpace!;
    expect(o.passes).toBe(false);
    expect(o.footprint).toBeCloseTo(1064, 0);           // inset(P, 6) = 28 × 38
    expect(o.openProvided).toBeCloseTo(936, 0);
    expect(o.paved).toBeGreaterThan(880);                // 6 m ring round the podium, clipped to the plot
    expect(o.permeable).toBeLessThan(60);
    expect(o.shortfall).toBeCloseTo(o.plantedRequired - o.permeable, 6);
    expect(o.fixLandscaping.resolves).toBe(false);       // the only unplanted ground is the paved fire road
    expect(o.fixFootprint.resolves).toBe(true);
    expect(o.fixFootprint.footprint!).toBeLessThan(o.footprint);
    expect(o.fixFootprint.stallsLost!).toBeGreaterThan(0);
  });
  it("W = 12, R18 literal 'provided' base: Z4 still fails (podium can't leave enough permeable ground)", () => {
    const d = designB(site(12, { ...DEFAULT_OPTIONS, plantedBase: 'provided' }), DEFAULT_DESIGN_PARAMS);
    expect(d.checklist.find((r) => r.id === 'Z4')?.status).toBe('fail');
  });
  it('W = 8: infeasible, H1 binding', () => {
    const d = designB(site(8), DEFAULT_DESIGN_PARAMS);
    expect(d.feasible).toBe(false);
    expect(d.bindingRule).toBe('H1');
    expect(d.checklist.find((r) => r.id === 'H1')?.binding).toBe(true);
  });
  it('R2 off: podium parking leaves FAR, so the tower gets more residential area', () => {
    const on = designB(site(12), DEFAULT_DESIGN_PARAMS);
    const off = designB(site(12, { ...DEFAULT_OPTIONS, parkingCountsTowardFAR: false }), DEFAULT_DESIGN_PARAMS);
    expect(off.residential).toBeGreaterThan(on.residential);
  });
});
