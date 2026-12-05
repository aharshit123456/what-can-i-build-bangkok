// Registry integrity (spec §8.3): every reference resolves, codes are unique, texts exist, and every code the engine
// emits (golden scenarios, all presets, all six uses, the site-context rows) names an instance.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { designA, designB, DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { contextRows } from '../engine/verdict';
import { DEFAULT_OPTIONS } from '../engine/types';
import { USE_ORDER } from '../rules/uses';
import { RULES } from '../rules/y10';
import { LocalFrame } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { runPresets } from '../design/presets';
import { explainRules } from '../engine/explain';
import { BANGKOK } from '../jurisdictions/th/bangkok/profile';
import { CONCEPTS } from './concepts';
import { OPEN_QUESTIONS } from './openQuestions';
import { buildIndex, lookup } from '../guide/model';
import { existsSync } from 'node:fs';

const ix = buildIndex(BANGKOK, CONCEPTS, OPEN_QUESTIONS);
const REPO = new URL('../../../', import.meta.url);

describe('registry integrity', () => {
  it('every concept, instrument and open question an instance names exists', () => {
    const concepts = new Set(CONCEPTS.map((c) => c.id));
    const instruments = new Set(BANGKOK.instruments.map((x) => x.id));
    const oqs = new Set(OPEN_QUESTIONS.map((q) => q.id));
    const bad: string[] = [];
    for (const i of BANGKOK.instances) {
      if (!concepts.has(i.concept)) bad.push(`${i.code}: concept ${i.concept}`);
      for (const s of i.sources) if (!instruments.has(s.instrument)) bad.push(`${i.code}: instrument ${s.instrument}`);
      for (const q of i.openQuestions ?? []) if (!oqs.has(q)) bad.push(`${i.code}: open question ${q}`);
    }
    expect(bad).toEqual([]);
  });

  it('codes and aliases are unique; ids are unique', () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const i of BANGKOK.instances) for (const c of [i.code, ...(i.aliases ?? [])]) { if (seen.has(c)) dup.push(c); seen.set(c, i.id); }
    expect(dup).toEqual([]);
    expect(new Set(BANGKOK.instances.map((i) => i.id)).size).toBe(BANGKOK.instances.length);
    expect(new Set(CONCEPTS.map((c) => c.id)).size).toBe(CONCEPTS.length);
    expect(new Set(OPEN_QUESTIONS.map((q) => q.id)).size).toBe(OPEN_QUESTIONS.length);
  });

  it('every instance has plain and how text; laws cite a source', () => {
    for (const i of BANGKOK.instances) {
      expect(i.plain.trim(), i.code).not.toBe('');
      expect(i.how.trim(), i.code).not.toBe('');
      if (i.kind === 'law') expect(i.sources.length, i.code).toBeGreaterThan(0);
    }
    for (const c of CONCEPTS) { expect(c.plain.trim(), c.id).not.toBe(''); expect(c.measure.trim(), c.id).not.toBe(''); }
  });

  it('open questions R1–R27 are all there', () => {
    for (let k = 1; k <= 27; k++) expect(OPEN_QUESTIONS.some((q) => q.id === `R${k}`), `R${k}`).toBe(true);
  });

  it('every rules-table rule has an instance with the same value text', () => {
    for (const r of RULES) {
      const t = lookup(ix, r.id);
      expect(t?.kind, r.id).toBe('rule');
      if (t?.kind === 'rule' && t.inst.code === r.id) expect(t.inst.value, r.id).toBe(r.value);
    }
  });

  it('instrument documents exist in the repo; the draft revision is marked draft with no instances', () => {
    for (const x of BANGKOK.instruments) for (const d of x.documents) expect(existsSync(new URL(d.path, REPO)), d.path).toBe(true);
    const rev4 = BANGKOK.instruments.find((x) => x.id === 'th.bkk.plan-rev4');
    expect(rev4?.status).toBe('draft');
    expect(BANGKOK.instances.some((i) => i.sources.some((s) => s.instrument === 'th.bkk.plan-rev4'))).toBe(false);
  });
});

describe('every code the app shows resolves', () => {
  beforeAll(async () => { await initGeometry(); });
  it('checklists, bindings, context rows and rules-table keys across scenarios, presets and uses', () => {
    const frame = new LocalFrame([100.5785, 13.7242]);
    const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
    const codes = new Set<string>();
    for (const r of RULES) codes.add(r.id);
    for (const ctx of [
      { zone: 'ย.10', supportedZone: 'ย.10', crossesBoundary: true, otherZones: ['ย.9'], roadFound: false },
      { zone: 'ย.9', supportedZone: 'ย.10', crossesBoundary: false, otherZones: [], roadFound: true },
    ]) for (const r of contextRows(ctx)) codes.add(r.id);
    for (const use of USE_ORDER) for (const W of [6, 12, 20]) {
      const site = computeSite({ plot, frontEdge: 0, roadWidth: W, options: { ...DEFAULT_OPTIONS, use } });
      const ds = [designA(site, DEFAULT_DESIGN_PARAMS, false), designB(site, DEFAULT_DESIGN_PARAMS, false)];
      for (const p of runPresets(site, DEFAULT_DESIGN_PARAMS)) if (p.design) ds.push(p.design);
      for (const d of ds) {
        for (const r of d.checklist) codes.add(r.id);
        if (d.bindingRule && d.bindingRule !== '—') for (const b of d.bindingRule.split(/[\s/,+]+/)) if (b) codes.add(b);
      }
      for (const k of Object.keys(explainRules(site, { A: ds[0], B: ds[1] }))) codes.add(k);
    }
    const missing = [...codes].filter((c) => !lookup(ix, c));
    expect(missing).toEqual([]);
  }, 120_000);
});
