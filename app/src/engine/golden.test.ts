// Golden regression for designs A and B across the evaluateDesign refactor (spec §2.1).
// The snapshot was written from the pre-refactor engine (GOLDEN_WRITE=1 npx vitest run src/engine/golden).
// Any difference must be listed in CHANGES below with its reason; nothing is silently re-golden'd.
import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { initGeometry } from './geometry';
import { computeSite } from './envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS, type DesignResult } from './designs';
import { DEFAULT_OPTIONS, type EngineOptions } from './types';
import { USE_ORDER } from '../rules/uses';
import { LocalFrame, type Vec2 } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { rng, GENS, WS, OPTS } from './testPlots';
import { isSelfIntersecting } from '../geo/polygon';

const FILE = new URL('./__golden__/designs-ab.json', import.meta.url);
const frame = new LocalFrame([100.5785, 13.7242]);
const DEFAULT_LOCAL = DEFAULT_PLOT.map((p) => frame.toLocal(p));

interface Case { name: string; plot: Vec2[]; edge: number; W: number; options: EngineOptions }

function cases(): Case[] {
  const out: Case[] = [];
  for (const W of [6, 10, 12, 20]) out.push({ name: `default W=${W}`, plot: DEFAULT_LOCAL, edge: 0, W, options: DEFAULT_OPTIONS });
  for (const use of USE_ORDER) out.push({ name: `default ${use} W=12`, plot: DEFAULT_LOCAL, edge: 0, W: 12, options: { ...DEFAULT_OPTIONS, use } });
  const keys = Object.keys(GENS);
  for (let seed = 1; out.length < 10 + 30 && seed < 500; seed++) {
    const r = rng(seed * 7919);
    const g = keys[seed % keys.length];
    const plot = GENS[g](r);
    if (isSelfIntersecting(plot)) continue;
    out.push({ name: `fuzz ${g} seed ${seed}`, plot, edge: Math.floor(r() * plot.length), W: WS[seed % WS.length], options: OPTS[seed % OPTS.length] });
  }
  return out;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
function summarise(d: DesignResult) {
  return {
    feasible: d.feasible, regime: d.regime, floors: d.floors.length,
    areas: {
      aboveGround: r2(d.aboveGround), basementParking: r2(d.basementParking), totalFloorArea: r2(d.totalFloorArea),
      countedGfa: r2(d.countedGfa), residential: r2(d.residential), retail: r2(d.retail), coverage: r2(d.coverage),
      slabHeight: r2(d.slabHeight), topHeight: r2(d.topHeight),
    },
    binding: d.bindingRule,
    stats: { ...d.stats, far: r2(d.stats.far), parkingArea: r2(d.stats.parkingArea) },
    rows: Object.fromEntries(d.checklist.map((r) => [r.id, { status: r.status, actual: r.actual, limit: r.limit, binding: !!r.binding }])),
  };
}
type Summary = ReturnType<typeof summarise>;

function snapshot(): Record<string, { A: Summary | string; B: Summary | string }> {
  const snap: Record<string, { A: Summary | string; B: Summary | string }> = {};
  for (const c of cases()) {
    let site;
    try { site = computeSite({ plot: c.plot, frontEdge: c.edge, roadWidth: c.W, options: c.options }); } catch (e) { snap[c.name] = { A: `site error: ${e}`, B: `site error: ${e}` }; continue; }
    const run = (f: typeof designA) => { try { return summarise(f(site, DEFAULT_DESIGN_PARAMS)); } catch (e) { return `error: ${(e as Error).message}`; } };
    snap[c.name] = { A: run(designA), B: run(designB) };
  }
  return snap;
}

/**
 * Differences the refactor is allowed to make, each with its reason. Return a reason string to accept a
 * difference at `path` (e.g. "B.rows.H4.actual"), or null to fail the test. `was` is the case's pre-refactor snapshot.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function expectedChange(path: string, before: unknown, after: unknown, was: any): string | null {
  const which = path[0] as 'A' | 'B';
  if (was[which]?.areas?.aboveGround === 0)
    return 'shrinkTo used to stop at a 40 m inset, so on large plots the design came out empty (0 m², once as 150 empty floors marked feasible); it now widens the search';
  if (/^[AB]\.rows\.G1$/.test(path) && before === undefined) return 'new row G1 (was P1): every floor inside the plot (spec §2.3)';
  if (path === 'B.rows.H1.actual' && was.B?.areas?.retail > 0) return 'H1 total floor area now includes ground-floor retail (it was left out for mixed use)';
  if (path.startsWith('B.') && was.B?.rows?.C1?.status === 'flag') return 'a B design below 23 m and 10,000 m² is now checked as LOW: the regime follows from the design (spec §2.2)';
  if (path === 'B.stats.parkingNote' && after === 'no parking provided' && was.B?.stats?.parkingArea === 0) return 'the note no longer claims podium parking when there are no parking floors';
  return null;
}

beforeAll(async () => { await initGeometry(); });

describe('golden A/B regression', () => {
  it('A and B match the pre-refactor engine, except listed changes', () => {
    const now = snapshot();
    if (process.env.GOLDEN_WRITE) {
      mkdirSync(new URL('./__golden__/', import.meta.url), { recursive: true });
      writeFileSync(FILE, JSON.stringify(now, null, 1));
      return;
    }
    expect(existsSync(FILE), 'golden file missing: run with GOLDEN_WRITE=1 on the pre-refactor engine').toBe(true);
    const before = JSON.parse(readFileSync(FILE, 'utf8'));
    const unexplained: string[] = [];
    const walk = (c: string, path: string, a: unknown, b: unknown) => {
      if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
        for (const k of new Set([...Object.keys(a as object), ...Object.keys(b as object)])) {
          walk(c, path ? `${path}.${k}` : k, (a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]);
        }
        return;
      }
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      if (!expectedChange(path, a, b, before[c])) unexplained.push(`${c} · ${path}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
    };
    for (const c of Object.keys(before)) walk(c, '', before[c], now[c]);
    expect(unexplained, unexplained.slice(0, 400).join('\n')).toEqual([]);
  }, 120_000); // ~2 s alone; slower when the fuzz suites run in parallel
});
