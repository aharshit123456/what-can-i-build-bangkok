import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { DEFAULT_OPTIONS, type EngineOptions } from '../engine/types';
import { USE_ORDER, perUseStalls, useGate, type BuildingUse } from './uses';
import type { Vec2 } from '../geo/projection';

beforeAll(async () => { await initGeometry(); });
const rect = (w: number, h: number): Vec2[] => [[0, 0], [w, 0], [w, h], [0, h]];
const site = (use: BuildingUse, W: number, more: Partial<EngineOptions> = {}, plot = rect(40, 50)) => computeSite({ plot, frontEdge: 0, roadWidth: W, options: { ...DEFAULT_OPTIONS, use, ...more } });

describe('building types', () => {
  it('open space: residential 30%, others 10% (B3)', () => {
    for (const u of USE_ORDER) {
      const s = site(u, 12);
      const b3 = designA(s, DEFAULT_DESIGN_PARAMS).checklist.find((r) => r.id === 'B3')!;
      expect(b3.limit).toBe(u === 'office' || u === 'retail' || u === 'hotel' ? '≥ 200 m²' : '≥ 600 m²');
    }
  });
  it('hotel parking room bands (bylaw 84(2))', () => {
    expect(perUseStalls('hotel', 0, 20, 0, 0).stalls).toBe(10);
    expect(perUseStalls('hotel', 0, 100, 0, 0).stalls).toBe(24);
    expect(perUseStalls('hotel', 0, 200, 0, 0).stalls).toBe(34);
    expect(perUseStalls('retail', 3000, 0, 0, 0).stalls).toBe(150);
    expect(perUseStalls('office', 3000, 0, 0, 0).stalls).toBe(50);
    expect(perUseStalls('office', 250, 0, 0, 0).stalls).toBe(0); // below the 300 m² trigger
  });
  it('Z6 gates: thresholds by road width, lifted by a station', () => {
    expect(useGate('hotel', 6, false, 45).cap).toBe(80 * 45);
    expect(useGate('hotel', 12, false, 45).cap).toBe(Infinity);
    expect(useGate('retail', 10, false, 45).cap).toBe(5000);
    expect(useGate('retail', 14, false, 45).cap).toBe(10000);
    expect(useGate('retail', 16, false, 45).cap).toBe(Infinity);
    expect(useGate('office', 6, false, 45).cap).toBe(10000);
    expect(useGate('office', 6, true, 45).cap).toBe(Infinity);
    expect(useGate('condo', 4, false, 45).cap).toBe(Infinity);
  });
  it('a hotel tower on a 12 m road is not gated; on a 3,600 m² plot a 10 m road caps it at 80 rooms (binding Z6)', () => {
    const big = rect(60, 60);
    const b12 = designB(site('hotel', 12, {}, big), DEFAULT_DESIGN_PARAMS);
    const b10 = designB(site('hotel', 10, {}, big), DEFAULT_DESIGN_PARAMS);
    expect(b10.residential).toBeLessThanOrEqual(80 * 45 + 1e-6);
    expect(b10.bindingRule).toBe('Z6');
    expect(b12.residential).toBeGreaterThan(b10.residential);
    expect(b10.checklist.find((r) => r.id === 'Z6')?.status).toBe('pass');
  });
  it('retail parking (1 per 20 m²) dwarfs the 1/120 rule, so a retail podium tower fails B6 on the default podium', () => {
    const b = designB(site('retail', 12), DEFAULT_DESIGN_PARAMS);
    const b6 = b.checklist.find((r) => r.id === 'B6')!;
    expect(b6.status).toBe('fail');
  });
  it('mixed: ground storey is retail, counted in GFA even when parking is not (R2 off)', () => {
    const a = designA(site('mixed', 6, { parkingCountsTowardFAR: false }), DEFAULT_DESIGN_PARAMS);
    expect(a.floors[0].use).toBe('retail');
    expect(a.retail).toBeCloseTo(a.floors[0].area, 6);
    expect(a.countedGfa).toBeCloseTo(a.residential + a.retail, 6);
  });
  it('office EIA: a LOW office is below the threshold; a tower is above (item 27.2)', () => {
    const a = designA(site('office', 12), DEFAULT_DESIGN_PARAMS);
    const b = designB(site('office', 12), DEFAULT_DESIGN_PARAMS);
    expect(a.checklist.find((r) => r.id === 'B7')?.status).toBe('pass');
    expect(b.checklist.find((r) => r.id === 'B7')?.status).toBe('flag');
  });
});
