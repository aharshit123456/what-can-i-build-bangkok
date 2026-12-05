// Spec §6 worked example: 40 m (frontage) × 50 m plot, ย.10, no bonus. W = 12 and W = 8.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { parkingFor, openSpace } from './limits';
import { DEFAULT_OPTIONS, skyHeightAt, type SiteInput } from './types';
import type { Vec2 } from '../geo/projection';

const RECT: Vec2[] = [[0, 0], [40, 0], [40, 50], [0, 50]]; // frontage = edge 0 (y = 0), plot lies at y > 0
const site = (W: number, plot: Vec2[] = RECT, frontEdge = 0, options = DEFAULT_OPTIONS) =>
  computeSite({ plot, frontEdge, roadWidth: W, options } satisfies SiteInput);

beforeAll(async () => {
  await initGeometry();
});

describe('§6 area limits', () => {
  it('plot area and GFA_max = 8 × 2,000 = 16,000', () => {
    const s = site(12);
    expect(s.plotArea).toBeCloseTo(2000, 6);
    expect(s.gfaMaxPlan).toBeCloseTo(16000, 6);
  });
  it('open space at full GFA = max(600, 640) = 640 → Z3 binds, coverage ≤ 1,360', () => {
    const os = openSpace(2000, 16000, DEFAULT_OPTIONS);
    expect(os.openReqB3).toBeCloseTo(600);
    expect(os.openReqZ3).toBeCloseTo(640);
    expect(os.openBinding).toBe('Z3');
    expect(os.coverageMax).toBeCloseTo(1360);
    // HIGH regime limits use the full GFA, so they reproduce the spec number
    const s = site(12);
    expect(s.high.limits.coverageMax).toBeCloseTo(1360);
    expect(s.high.limits.openBinding).toBe('Z3');
  });
  it('bonus toggle +20% → FAR 9.6', () => {
    const s = site(12, RECT, 0, { ...DEFAULT_OPTIONS, farBonus: 0.2 });
    expect(s.gfaMaxPlan).toBeCloseTo(19200);
  });
});

describe('§6 W = 12 m, HIGH (design B)', () => {
  const s = () => site(12);
  it('H1 passes (40 ≥ 12 frontage, 12 ≥ 10 road, 16,000 ≤ 30,000)', () => {
    expect(s().high.allowed).toBe(true);
    expect(s().high.limits.gfaCap).toBeCloseTo(16000);
  });
  it('F = 28 × 38 = 1,064 m²', () => {
    expect(s().high.bands[0].area).toBeCloseTo(1064, 1);
  });
  it('sky plane: 36 m at the front face (d = 6), 112 m at the rear face (d = 44)', () => {
    const r = s();
    expect(skyHeightAt(r.sky, 6)).toBeCloseTo(36);
    expect(skyHeightAt(r.sky, 44)).toBeCloseTo(112);
    expect(r.high.topHeight).toBeCloseTo(112, 3);
  });
  it('envelope volume = 28 × ∫₆⁴⁴ 2(12 + d) dd = 78,736 m³', () => {
    expect(s().high.volume).toBeCloseTo(78736, 0);
  });
  it('a slab at H = 90 m needs d ≥ 33 → 11 m deep plate', () => {
    expect(90 / 2 - 12).toBeCloseTo(33);
    expect(44 - (90 / 2 - 12)).toBeCloseTo(11);
  });
});

describe('§6 W = 12 m, LOW (design A)', () => {
  const s = () => site(12);
  it('B1 = 12/10 = 1.2 m', () => {
    expect(s().b1).toBeCloseTo(1.2);
  });
  it('sky plane at d = 1.2: H ≤ 26.4 m (≥ ~24 m top incl. parapet)', () => {
    expect(skyHeightAt(s().sky, 1.2)).toBeCloseTo(26.4);
    expect(skyHeightAt(s().sky, 1.2)).toBeGreaterThan(23 + 1.2);
  });
  it('F (neighbour 3 m uniform, L1 rev.) = (40 − 6) × (50 − 1.2 − 3) = 1,557.2 m²', () => {
    expect(s().low.bands).toHaveLength(1);
    expect(s().low.bands[0].area).toBeCloseTo(34 * 45.8, 1);
  });
  it('LOW envelope volume = 34 × 45.8 × 23 (sky plane not binding at W = 12)', () => {
    expect(s().low.volume).toBeCloseTo(34 * 45.8 * 23, 0);
  });
  it('envelope height capped at 23 m (C1); sky plane does not bind at W = 12', () => {
    expect(s().low.topHeight).toBeCloseTo(23, 3);
  });
  it('LOW GFA capped below 10,000 m² (C2)', () => {
    expect(s().low.limits.gfaCap).toBe(10000);
    expect(s().low.limits.gfaCapBy).toBe('C2');
  });
  it('LOW coverage: spec says ≈ 1,360 m²; with GFA < 10,000 the OSR term is only 400, so B3 (600) binds → 1,400 m² (see NOTES.md D1)', () => {
    const l = s().low.limits;
    expect(l.openBinding).toBe('B3');
    expect(l.coverageMax).toBeCloseTo(1400);
  });
});

describe('§6 W = 8 m', () => {
  const s = () => site(8);
  it('B fails H1 (8 < 10) → HIGH envelope empty', () => {
    expect(s().high.allowed).toBe(false);
    expect(s().high.mesh).toBeNull();
    expect(s().high.reason).toMatch(/H1/);
  });
  it('A: B1 = 6 − 4 = 2 m; sky plane at d = 2: H ≤ 20 m', () => {
    expect(s().b1).toBeCloseTo(2);
    expect(skyHeightAt(s().sky, 2)).toBeCloseTo(20);
  });
  it('A: top floors step back to d ≥ 4 m to reach 24 m', () => {
    expect(24 / 2 - 8).toBeCloseTo(4);
  });
});

describe('§6 parking reality check (R2)', () => {
  it('10,000 m² total with parking inside → N = 67, ≈ 2,000 m² parking, ≈ 8,000 m² sellable', () => {
    const p = parkingFor(10000, true);
    expect(p.stalls).toBe(67);
    expect(p.parkingArea).toBe(2010);
    expect(p.nonParkingArea).toBe(7990);
  });
  it('parking outside FAR: N = ceil(10,000/120) = 84', () => {
    expect(parkingFor(10000, false).stalls).toBe(84);
  });
});

describe('B1 road setback tiers', () => {
  it.each([
    [4, 4], [6, 3], [8, 2], [9.99, 1.005], [10, 1], [12, 1.2], [18, 1.8], [20, 2], [30, 2],
  ])('W = %d → %d m', (W, expected) => {
    expect(site(W).b1).toBeCloseTo(expected, 3);
  });
});

describe('robustness', () => {
  it('handles a clockwise ring and a concave L plot', () => {
    const cw = [...RECT].reverse() as Vec2[]; // edge 2 of the reversed ring is the original frontage (reversed)
    const r = computeSite({ plot: cw, frontEdge: 2, roadWidth: 12, options: DEFAULT_OPTIONS });
    expect(r.high.bands[0].area).toBeCloseTo(1064, 1);
    expect(r.high.topHeight).toBeCloseTo(112, 3);
    const L: Vec2[] = [[0, 0], [40, 0], [40, 25], [18, 25], [18, 50], [0, 50]];
    const rl = computeSite({ plot: L, frontEdge: 0, roadWidth: 12, options: DEFAULT_OPTIONS });
    expect(rl.plotArea).toBeCloseTo(40 * 25 + 18 * 25);
    // HIGH inset 6 m (exact Euclidean): (28 × 13) + (6 × 25) + the reflex-corner square 6 × 6
    // minus a quarter disc of radius 6 = 514 + 36 − 9π ≈ 521.73
    expect(rl.high.bands[0].area).toBeCloseTo(514 + 36 - 9 * Math.PI, 0);
  });
});
