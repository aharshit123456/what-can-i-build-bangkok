// The performance pass (NOTES "Performance pass (2026-12-05)") must not change any result. These tests compare the
// fast paths with the paths they replace, on the default plot and on seeded fuzz plots:
//  - designs A and B are memoised per (site, params): a cached or mesh-stripped result equals a fresh build;
//  - the Z4 "smaller footprint" fix is computed lazily from a copy of the footprint outline, and the per-plate checks
//    (G1, H4) are memoised by plate value: the results equal the eager, per-array path.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS, type DesignParams } from './designs';
import { EAGER_Z4_FIX, PLATE_VALUE_MEMO, type DesignResult } from './check';
import { DEFAULT_OPTIONS, type EngineOptions } from './types';
import { USE_ORDER } from '../rules/uses';
import { LocalFrame, type Vec2 } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { rng, GENS, WS, OPTS } from './testPlots';
import { isSelfIntersecting } from '../geo/polygon';
import { runPresets } from '../design/presets';

const frame = new LocalFrame([100.5785, 13.7242]);
const DEFAULT_LOCAL = DEFAULT_PLOT.map((p) => frame.toLocal(p));
interface Case { name: string; plot: Vec2[]; edge: number; W: number; options: EngineOptions; dp: DesignParams }

function cases(n: number): Case[] {
  const dp = DEFAULT_DESIGN_PARAMS;
  const out: Case[] = [];
  for (const W of [6, 10, 12, 20, 30]) out.push({ name: `default W=${W}`, plot: DEFAULT_LOCAL, edge: 0, W, options: DEFAULT_OPTIONS, dp });
  for (const use of USE_ORDER) out.push({ name: `default ${use} W=12`, plot: DEFAULT_LOCAL, edge: 0, W: 12, options: { ...DEFAULT_OPTIONS, use }, dp });
  out.push({ name: 'default, other params', plot: DEFAULT_LOCAL, edge: 0, W: 16, options: DEFAULT_OPTIONS, dp: { ...dp, ftfTower: 3.4, towerPlate: 500, podiumFloors: 2, ftfLow: 3.2 } });
  const keys = Object.keys(GENS);
  for (let seed = 1; out.length < n && seed < 500; seed++) {
    const r = rng(seed * 104729);
    const g = keys[seed % keys.length];
    const plot = GENS[g](r);
    if (isSelfIntersecting(plot)) continue;
    out.push({ name: `fuzz ${g} seed ${seed}`, plot, edge: Math.floor(r() * plot.length), W: WS[seed % WS.length], options: OPTS[seed % OPTS.length], dp });
  }
  return out;
}
const siteOf = (c: Case) => { try { return computeSite({ plot: c.plot, frontEdge: c.edge, roadWidth: c.W, options: c.options }); } catch { return null; } };
/** every field, the lazy Z4 fix included (JSON reads getters); the mesh as its sizes */
const dump = (d: DesignResult | null) => JSON.stringify(d, (k, v) => (k === 'mesh' && v ? { p: v.positions.length, i: v.indices.length } : v));
const tryDump = (f: () => DesignResult) => { try { return dump(f()); } catch (e) { return `error: ${(e as Error).message ?? e}`; } };

beforeAll(async () => { await initGeometry(); });

describe('performance pass: identical results', () => {
  it('the lazy Z4 fix and the by-value plate memo give the old results (A, B and every preset)', () => {
    let lazyFixes = 0;
    for (const c of cases(34)) {
      const run = (old: boolean) => {
        EAGER_Z4_FIX.on = old;
        PLATE_VALUE_MEMO.on = !old;
        try {
          const site = siteOf(c); // a fresh site: the design memo must not answer
          if (!site) return null;
          const a = tryDump(() => designA(site, c.dp, false)), b = tryDump(() => designB(site, c.dp, false));
          const p = runPresets(site, c.dp).map((r) => `${r.id}: ${r.error ?? r.notApplicable ?? dump(r.design)}`);
          return { a, b, p };
        } finally { EAGER_Z4_FIX.on = false; PLATE_VALUE_MEMO.on = true; }
      };
      const eager = run(true), lazy = run(false);
      expect(lazy, c.name).toEqual(eager);
      if (eager) lazyFixes += [eager.a, eager.b, ...eager.p].filter((s) => s.includes('Shrinking the')).length;
    }
    expect(lazyFixes).toBeGreaterThan(20); // the cases do exercise the fix
  }, 300_000);

  it('a memoised design equals a fresh build, with and without a mesh, in either order', () => {
    for (const c of cases(20)) {
      for (const f of [designA, designB]) {
        const s1 = siteOf(c), s2 = siteOf(c), s3 = siteOf(c);
        if (!s1 || !s2 || !s3) continue;
        const meshFirst = tryDump(() => f(s1, c.dp, true));
        const bareAfterMesh = tryDump(() => f(s1, c.dp, false));
        const bareFresh = tryDump(() => f(s2, c.dp, false));
        expect(tryDump(() => f(s1, c.dp, true)), c.name).toBe(meshFirst); // a cache hit
        expect(bareAfterMesh, c.name).toBe(bareFresh);
        const meshAfterBare = (f(s3, c.dp, false), tryDump(() => f(s3, c.dp, true)));
        expect(meshAfterBare, c.name).toBe(meshFirst);
        // other params on the same site are not served from the cache
        const dp2 = { ...c.dp, ftfTower: c.dp.ftfTower + 0.2, ftfLow: c.dp.ftfLow + 0.2 };
        expect(tryDump(() => f(s1, dp2, false)), c.name).toBe(tryDump(() => f(siteOf(c)!, dp2, false)));
      }
    }
  }, 300_000);
});
