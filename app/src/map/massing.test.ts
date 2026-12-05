// The drawn massing must not extend beyond what the engine checked: every vertex inside the floor
// plates (plan) and under the sky plane (B2), and nothing above the parapet except a clipped plant box.
import { describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS, type DesignResult } from '../engine/designs';
import { DEFAULT_OPTIONS, skyHeightAt } from '../engine/types';
import { LocalFrame, type Vec2 } from '../geo/projection';
import { distPointSegment, pointInRing } from '../geo/polygon';
import { DEFAULT_PLOT } from '../defaultPlot';
import { buildMassing, hatch, PALETTE_A, PALETTE_B } from './massing';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));

// sites are built while collecting the tests, so the kernel must be ready at import time
await initGeometry();

function insideAnyPlate(d: DesignResult, p: Vec2, tol = 0.06): boolean {
  for (const f of d.floors) {
    for (const r of f.polys) {
      if (pointInRing(p, r)) return true;
      for (let i = 0; i < r.length; i++) if (distPointSegment(p, r[i], r[(i + 1) % r.length]) <= tol) return true;
    }
  }
  return false;
}

describe('architectural massing stays inside the checked design', () => {
  for (const W of [6, 12]) {
    const site = computeSite({ plot, frontEdge: 0, roadWidth: W, options: DEFAULT_OPTIONS });
    for (const [d, pal] of [[designA(site, DEFAULT_DESIGN_PARAMS), PALETTE_A], [designB(site, DEFAULT_DESIGN_PARAMS), PALETTE_B]] as const) {
      it(`W = ${W}, design ${d.id}`, () => {
        const m = buildMassing(d, site.sky, pal);
        if (!d.floors.length) {
          expect(m).toBeNull();
          return;
        }
        expect(m).not.toBeNull();
        const P = m!.positions;
        expect(P.length).toBeGreaterThan(0);
        let maxZ = 0;
        for (let i = 0; i < P.length; i += 3) {
          const p: Vec2 = [P[i], P[i + 1]];
          const z = P[i + 2];
          maxZ = Math.max(maxZ, z);
          expect(insideAnyPlate(d, p)).toBe(true);
          const dist = (p[0] - site.sky.a[0]) * site.sky.u[0] + (p[1] - site.sky.a[1]) * site.sky.u[1];
          expect(z).toBeLessThanOrEqual(skyHeightAt(site.sky, dist) + 1e-3);
        }
        // the slab-to-parapet height the engine reports is drawn; only a clipped plant box may rise above it
        expect(maxZ).toBeLessThanOrEqual(d.topHeight + m!.plantHeight + 1e-3);
        expect(maxZ).toBeGreaterThanOrEqual(d.topHeight - 1e-3);
      });
    }
  }
});

describe('hatch', () => {
  it('clips diagonal lines to a square', () => {
    const h = hatch([[[0, 0], [10, 0], [10, 10], [0, 10]]], 0.1, 2);
    expect(h.length % 6).toBe(0);
    for (let i = 0; i < h.length; i += 3) {
      expect(h[i]).toBeGreaterThanOrEqual(-1e-6);
      expect(h[i]).toBeLessThanOrEqual(10 + 1e-6);
      expect(h[i + 1]).toBeGreaterThanOrEqual(-1e-6);
      expect(h[i + 1]).toBeLessThanOrEqual(10 + 1e-6);
    }
  });
});
