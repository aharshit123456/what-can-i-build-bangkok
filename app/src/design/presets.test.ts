// Starter library: every preset builds (or says why not), checks, and the library always offers designs that fit.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { designVerdict } from '../engine/verdict';
import { DEFAULT_OPTIONS, type EngineOptions } from '../engine/types';
import { USE_ORDER } from '../rules/uses';
import { LocalFrame } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { isSelfIntersecting } from '../geo/polygon';
import { rng, GENS, WS, OPTS } from '../engine/testPlots';
import { PRESETS, runPresets, type PresetResult } from './presets';
import { presetEntries, rankEntries, pinnedPair, statusOf } from './library';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
const site = (W: number, options: EngineOptions = DEFAULT_OPTIONS) => computeSite({ plot, frontEdge: 0, roadWidth: W, options });

beforeAll(async () => { await initGeometry(); });

const verdictOf = (r: PresetResult, s: ReturnType<typeof site>) => (r.design ? designVerdict(r.design, s, false) : null);
const passing = (rs: PresetResult[], s: ReturnType<typeof site>) => rs.filter((r) => r.family !== 'lesson' && verdictOf(r, s)?.status === 'pass');
const row = (r: PresetResult, id: string) => r.design?.checklist.find((x) => x.id === id);

describe('presets on the default plot', () => {
  it('has 20 presets with unique ids', () => {
    expect(PRESETS).toHaveLength(20);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(20);
  });

  for (const W of [6, 10, 12, 20]) {
    it(`W = ${W}: none throws, every built design stays inside the plot, lessons fail their rule`, () => {
      const s = site(W);
      const rs = runPresets(s, DEFAULT_DESIGN_PARAMS);
      for (const r of rs) {
        expect(r.error, `${r.id}: ${r.error}`).toBeUndefined();
        if (r.design && r.design.floors.length && r.id !== 'mistake-no-setback') expect(row(r, 'G1')?.status, r.id).toBe('pass');
      }
      const by = (id: string) => rs.find((r) => r.id === id)!;
      const fails = (r: PresetResult, ids: string[]) => r.design!.checklist.some((x) => ids.includes(x.id) && x.status === 'fail');
      expect(fails(by('mistake-no-setback'), ['B1', 'H3', 'L1–L3', 'H4']), 'no-setback').toBe(true);
      if (W < 10) expect(fails(by('mistake-tower-narrow-soi'), ['H1'])).toBe(true);
      else expect(by('mistake-tower-narrow-soi').notes).toMatch(/doesn’t apply/);
      expect(fails(by('mistake-podium-over-fire-lane'), ['H4']), 'fire lane').toBe(true);
      expect(fails(by('mistake-over-far'), ['Z1', 'Z2']), 'over FAR').toBe(true);
    });
  }

  it('at least one real preset passes at W = 6 and at least two at W = 12', () => {
    const s6 = site(6), s12 = site(12);
    expect(passing(runPresets(s6, DEFAULT_DESIGN_PARAMS), s6).length).toBeGreaterThanOrEqual(1);
    const p12 = passing(runPresets(s12, DEFAULT_DESIGN_PARAMS), s12);
    expect(p12.length, p12.map((r) => r.id).join(', ')).toBeGreaterThanOrEqual(2);
    // and at least one of them is a high-rise
    expect(p12.some((r) => r.design!.regime === 'HIGH'), p12.map((r) => `${r.id}:${r.design!.regime}`).join(', ')).toBe(true);
  });

  for (const use of USE_ORDER) {
    it(`${use} at W = 12: none throws`, () => {
      const rs = runPresets(site(12, { ...DEFAULT_OPTIONS, use }), DEFAULT_DESIGN_PARAMS);
      for (const r of rs) expect(r.error, `${r.id}: ${r.error}`).toBeUndefined();
    });
  }

  it('builds all 20 within budget (no meshes)', () => {
    const s = site(12);
    runPresets(s, DEFAULT_DESIGN_PARAMS);
    const t0 = performance.now();
    runPresets(s, DEFAULT_DESIGN_PARAMS);
    const ms = performance.now() - t0;
    console.log(`presets: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(600); // spec budget 150 ms on a laptop; Node + CI headroom
  });
});

describe('presets fuzz', () => {
  const N = Number(process.env.FUZZ_N ?? 25);
  const keys = Object.keys(GENS);
  it(`never throws over ${N} random plots`, () => {
    let done = 0;
    for (let seed = 1; done < N && seed < 1000; seed++) {
      const r = rng(seed * 104729);
      const g = keys[seed % keys.length];
      const pl = GENS[g](r);
      if (isSelfIntersecting(pl)) continue;
      let s;
      try { s = computeSite({ plot: pl, frontEdge: Math.floor(r() * pl.length), roadWidth: WS[seed % WS.length], options: OPTS[seed % OPTS.length] }); } catch { continue; }
      done++;
      for (const res of runPresets(s, DEFAULT_DESIGN_PARAMS)) expect(res.error, `${g} seed ${seed} ${res.id}: ${res.error}`).toBeUndefined();
    }
  }, 120_000);
});

describe('library ranking and pinned cards', () => {
  const entries = (W: number) => {
    const s = site(W);
    return { s, es: presetEntries(runPresets(s, DEFAULT_DESIGN_PARAMS), (d) => designVerdict(d, s, false)) };
  };
  it('ranks real designs first, lessons last, passing before failing', () => {
    const { es } = entries(12);
    const r = rankEntries(es);
    const firstLesson = r.findIndex((e) => e.family === 'lesson');
    expect(r.slice(firstLesson).every((e) => e.family === 'lesson')).toBe(true);
    const real = r.slice(0, firstLesson).map(statusOf);
    const order = { pass: 0, conditional: 1, fail: 2, na: 3 };
    for (let i = 1; i < real.length; i++) expect(order[real[i]]).toBeGreaterThanOrEqual(order[real[i - 1]]);
  });
  it('W = 12: pins a passing LOW and a passing HIGH design', () => {
    const { s, es } = entries(12);
    const p = pinnedPair(es, s);
    expect(p.low?.view?.v.status).toBe('pass');
    expect(p.low?.view?.d.regime).toBe('LOW');
    expect(p.high?.view?.v.status).toBe('pass');
    expect(p.high?.view?.d.regime).toBe('HIGH');
    expect(p.highNote).toBeNull();
  });
  it('W = 6: no tower passes, so the second card is a low-rise alternative with the H1 reason', () => {
    const { s, es } = entries(6);
    const p = pinnedPair(es, s);
    expect(p.low?.view?.v.status).toBe('pass');
    expect(p.high?.view?.d.regime).toBe('LOW');
    expect(p.high).not.toBe(p.low);
    expect(p.highNote).toMatch(/H1/);
  });
});
