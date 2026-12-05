// Regression tests for bugs found by the fuzz / break-it pass (2026-12-05).
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS } from './designs';
import { designVerdict, type SiteContext } from './verdict';
import { DEFAULT_OPTIONS } from './types';
import { Y10 } from '../rules/y10';
import type { Vec2 } from '../geo/projection';

beforeAll(async () => { await initGeometry(); });
const rect = (w: number, h: number): Vec2[] => [[0, 0], [w, 0], [w, h], [0, h]];
const ctx = (over: Partial<SiteContext> = {}): SiteContext => ({ zone: 'ย.10', supportedZone: 'ย.10', crossesBoundary: false, otherZones: [], roadFound: true, ...over });

describe('break-it regressions', () => {
  it('H1: > 30,000 m² total floor area on a road < 18 m fails even when parking is not counted toward FAR (R2 off)', () => {
    const site = computeSite({ plot: rect(80, 80), frontEdge: 0, roadWidth: 12, options: { ...DEFAULT_OPTIONS, parkingCountsTowardFAR: false, farBonus: 0.2 } });
    const b = designB(site, DEFAULT_DESIGN_PARAMS);
    expect(b.totalFloorArea).toBeLessThanOrEqual(Y10.h1LargeGfa + 1e-6);
    expect(b.checklist.find((r) => r.id === 'H1')?.status).toBe('pass');
  });
  it('A on a large plot (15,000 m²): shrinks its plate instead of giving up, and stays LOW', () => {
    const site = computeSite({ plot: rect(100, 150), frontEdge: 0, roadWidth: 12, options: DEFAULT_OPTIONS });
    const a = designA(site, DEFAULT_DESIGN_PARAMS);
    expect(a.floors.length).toBeGreaterThan(1);
    expect(a.totalFloorArea).toBeLessThan(Y10.elbGfa);
    expect(a.slabHeight).toBeLessThan(Y10.highRiseSlab);
    expect(a.bindingNote).toMatch(/large plot/);
  });
  it('the default 2,000 m² plot keeps its usual design A (no large-plot fallback)', () => {
    const site = computeSite({ plot: rect(40, 50), frontEdge: 0, roadWidth: 6, options: DEFAULT_OPTIONS });
    expect(designA(site, DEFAULT_DESIGN_PARAMS).bindingNote).not.toMatch(/large plot/);
  });
  it('outside ย.10 nothing is shown as compliant', () => {
    const site = computeSite({ plot: rect(40, 50), frontEdge: 0, roadWidth: 12, options: { ...DEFAULT_OPTIONS, plantedBase: 'required' } });
    const a = designA(site, DEFAULT_DESIGN_PARAMS);
    expect(designVerdict(a, site, false, ctx()).status).toBe('pass');
    for (const zone of ['ย.3', null]) {
      const v = designVerdict(a, site, false, ctx({ zone }));
      expect(v.status).toBe('fail');
      expect(v.headline).toMatch(/NOT ASSESSED/);
    }
    // the zone is named in plain words, from the data's category (spec §10.5)
    expect(designVerdict(a, site, false, ctx({ zone: 'ย.9', category: 'residential_high' })).headline)
      .toBe('NOT ASSESSED: this plot is in ย.9 (high-density residential). The rules are encoded for ย.10 only; the figures below use ย.10 rules for illustration.');
  });
  it('a plot across a zone boundary, or with no road found, is at best conditional', () => {
    const site = computeSite({ plot: rect(40, 50), frontEdge: 0, roadWidth: 12, options: DEFAULT_OPTIONS });
    const a = designA(site, DEFAULT_DESIGN_PARAMS);
    expect(designVerdict(a, site, false, ctx({ crossesBoundary: true, otherZones: ['ย.9'] })).status).toBe('conditional');
    expect(designVerdict(a, site, true, ctx({ roadFound: false })).status).toBe('conditional');
  });
});
