// Guide model (spec §8.5): A–Z covers everything; search finds by code, clause and aka; "value here" matches the site.
import { beforeAll, describe, expect, it } from 'vitest';
import { BANGKOK } from '../jurisdictions/th/bangkok/profile';
import { CONCEPTS } from '../regulation/concepts';
import { OPEN_QUESTIONS } from '../regulation/openQuestions';
import { azList, buildIndex, conceptGroups, lawsTab, lookup, search, valueHere } from './model';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { DEFAULT_OPTIONS } from '../engine/types';
import { explainRules } from '../engine/explain';
import { LocalFrame } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { fmt } from '../engine/limits';

const ix = buildIndex(BANGKOK, CONCEPTS, OPEN_QUESTIONS);

describe('guide model', () => {
  it('A–Z lists every instance, alias and open question', () => {
    const codes = new Set(azList(ix).map((x) => x.code));
    for (const i of BANGKOK.instances) {
      expect(codes.has(i.code), i.code).toBe(true);
      for (const a of i.aliases ?? []) expect(codes.has(a), a).toBe(true);
    }
    for (const q of OPEN_QUESTIONS) expect(codes.has(`OQ ${q.id}`), q.id).toBe(true);
  });

  it('every instance appears under its concept, and every cited instrument in Laws', () => {
    const inConcepts = new Set(conceptGroups(ix).flatMap((g) => g.items.flatMap((x) => x.instances.map((i) => i.code))));
    for (const i of BANGKOK.instances) expect(inConcepts.has(i.code), i.code).toBe(true);
    const inLaws = new Set(lawsTab(ix).flatMap((l) => l.clauses.flatMap((c) => c.instances.map((i) => i.code))));
    for (const i of BANGKOK.instances) if (i.sources.length) expect(inLaws.has(i.code), i.code).toBe(true);
  });

  it('lookup resolves codes, aliases and "OQ R18"', () => {
    expect(lookup(ix, 'Z4')?.kind).toBe('rule');
    const h6 = lookup(ix, 'H6');
    expect(h6?.kind === 'rule' && h6.inst.code).toBe('B3');
    const p1 = lookup(ix, 'P1');
    expect(p1?.kind === 'rule' && p1.inst.code).toBe('G1');
    const oq = lookup(ix, 'OQ R18');
    expect(oq?.kind === 'oq' && oq.oq.id).toBe('R18');
    expect(lookup(ix, 'nonsense')).toBeNull();
  });

  it('search finds by code, by clause and by aka', () => {
    expect(search(ix, 'B2').instances[0]?.code).toBe('B2');
    expect(search(ix, 'ข้อ 49').instances.map((i) => i.code)).toContain('B2');
    expect(search(ix, 'FSI').instances.map((i) => i.code)).toContain('Z1');
    expect(search(ix, 'sky').instances.map((i) => i.code)).toContain('B2');
  });

  describe('value here', () => {
    beforeAll(async () => { await initGeometry(); });
    it('Z1, B1 and H3 match the site', () => {
      const frame = new LocalFrame([100.5785, 13.7242]);
      const site = computeSite({ plot: DEFAULT_PLOT.map((p) => frame.toLocal(p)), frontEdge: 0, roadWidth: 12, options: DEFAULT_OPTIONS });
      const computed = explainRules(site);
      const z1 = lookup(ix, 'Z1'), b1 = lookup(ix, 'B1'), h3 = lookup(ix, 'H3');
      if (z1?.kind !== 'rule' || b1?.kind !== 'rule' || h3?.kind !== 'rule') throw new Error('missing');
      expect(valueHere(z1.inst, computed)).toContain(fmt(8 * site.plotArea));
      expect(valueHere(b1.inst, computed)).toContain(site.b1.toFixed(2));
      expect(valueHere(h3.inst, computed)).toContain(fmt(site.high.bands[0].area));
    });
  });
});
