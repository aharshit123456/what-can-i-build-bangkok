// Designs A and B on the app's default test plot (Soi Thong Lo 5, frontage edge 0).
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS } from './designs';
import { designVerdict } from './verdict';
import { DEFAULT_OPTIONS } from './types';
import { LocalFrame } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
const site = (W: number) => computeSite({ plot, frontEdge: 0, roadWidth: W, options: DEFAULT_OPTIONS });

beforeAll(async () => {
  await initGeometry();
});

describe('default plot, W = 6 m (OSM class estimate for a residential soi)', () => {
  it('design B is infeasible, with H1 among the failures, and is never presented as compliant', () => {
    const s = site(6);
    const b = designB(s, DEFAULT_DESIGN_PARAMS);
    expect(b.feasible).toBe(false);
    expect(b.floors.length).toBe(0);
    expect(b.mesh).toBeNull();
    const h1 = b.checklist.find((r) => r.id === 'H1');
    expect(h1?.status).toBe('fail');
    expect(h1?.binding).toBe(true);
    const v = designVerdict(b, s, true);
    expect(v.status).toBe('fail');
    expect(v.failing.map((r) => r.id)).toContain('H1');
    expect(v.rows[0].status).toBe('fail');
    expect(v.headline).toMatch(/road 6\.0 m \(estimated\) < 10 m/);
    expect(v.headline).toMatch(/H1, MR 33/);
  });
  it('design A is generated', () => {
    const a = designA(site(6), DEFAULT_DESIGN_PARAMS);
    expect(a.feasible).toBe(true);
    expect(a.floors.length).toBeGreaterThan(0);
    expect(a.mesh).not.toBeNull();
    expect(a.slabHeight).toBeLessThan(23);
  });
});

describe('default plot, W = 12 m (user widens the road)', () => {
  it('design B is generated; its verdict follows its own checklist', () => {
    const s = site(12);
    const b = designB(s, DEFAULT_DESIGN_PARAMS);
    expect(b.feasible).toBe(true);
    expect(b.floors.length).toBeGreaterThan(0);
    expect(b.stats.podiumFloors).toBeGreaterThan(0);
    expect(b.stats.towerFloors).toBeGreaterThan(0);
    expect(b.checklist.find((r) => r.id === 'H1')?.status).toBe('pass');
    const v = designVerdict(b, s, false);
    const anyFail = b.checklist.some((r) => r.status === 'fail');
    expect(v.status === 'fail').toBe(anyFail);
    if (anyFail) expect(v.headline).toMatch(/^NOT PERMITTED/);
  });
  it('design A is generated', () => {
    const a = designA(site(12), DEFAULT_DESIGN_PARAMS);
    expect(a.feasible).toBe(true);
    expect(a.floors.length).toBeGreaterThan(0);
  });
});
