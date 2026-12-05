// The rule guide's data, as pure functions over the registries (spec §6). No React here.
import type { Concept, ConceptGroup, Instrument, JurisdictionRegistry, OpenQuestion, RuleInstance } from '../regulation/types';
import { CONFIDENCE_WORDS } from '../regulation/types';

export interface GuideIndex {
  reg: JurisdictionRegistry;
  concepts: Concept[];
  conceptById: Map<string, Concept>;
  instruments: Map<string, Instrument>;
  /** code and every alias → instance */
  byCode: Map<string, RuleInstance>;
  oqs: OpenQuestion[];
  oqById: Map<string, OpenQuestion>;
}

export function buildIndex(reg: JurisdictionRegistry, concepts: Concept[], oqs: OpenQuestion[]): GuideIndex {
  const byCode = new Map<string, RuleInstance>();
  for (const i of reg.instances) for (const c of [i.code, ...(i.aliases ?? [])]) byCode.set(c, i);
  return {
    reg, concepts,
    conceptById: new Map(concepts.map((c) => [c.id, c])),
    instruments: new Map(reg.instruments.map((x) => [x.id, x])),
    byCode, oqs, oqById: new Map(oqs.map((q) => [q.id, q])),
  };
}

/** A code as shown anywhere ('Z4', 'H6', 'P1', 'OQ R18', 'R18') → what it names. */
export type Target = { kind: 'rule'; inst: RuleInstance } | { kind: 'oq'; oq: OpenQuestion } | null;
export function lookup(ix: GuideIndex, code: string): Target {
  const c = code.trim().replace(/^OQ\s+/i, '');
  const inst = ix.byCode.get(c);
  if (inst) return { kind: 'rule', inst };
  const oq = ix.oqById.get(c.toUpperCase());
  return oq ? { kind: 'oq', oq } : null;
}

/** 'MR 33 ข้อ 1' */
export function sourceLine(ix: GuideIndex, s: { instrument: string; clause: string }): string {
  return `${ix.instruments.get(s.instrument)?.short ?? s.instrument} ${s.clause}`.trim();
}

export function primarySource(ix: GuideIndex, inst: RuleInstance): string {
  if (inst.kind === 'data_check') return 'geometry check, not a law';
  if (!inst.sources.length) return inst.kind === 'flag' ? 'flag only' : 'our assumption';
  return sourceLine(ix, inst.sources[0]);
}

export const GROUP_LABEL: Record<ConceptGroup, string> = {
  classification: 'What kind of building it is',
  potential: 'How much floor area',
  open_space: 'Open space and planting',
  setbacks: 'Setbacks',
  envelope: 'Height and the sky plane',
  access: 'Road access and fire access',
  parking: 'Parking',
  use: 'What the building is used for',
  environment: 'Environmental review',
  overlay: 'Overlays',
  geometry: 'Geometry and data checks (not laws)',
  assumption: 'Our modelling assumptions',
};
const GROUP_ORDER: ConceptGroup[] = ['classification', 'potential', 'open_space', 'setbacks', 'envelope', 'access', 'parking', 'use', 'environment', 'overlay', 'geometry', 'assumption'];

/** Concepts tab: groups → concepts → the instances that implement them here (concepts with none are left out). */
export function conceptGroups(ix: GuideIndex): { group: ConceptGroup; label: string; items: { concept: Concept; instances: RuleInstance[] }[] }[] {
  return GROUP_ORDER.map((g) => ({
    group: g, label: GROUP_LABEL[g],
    items: ix.concepts.filter((c) => c.group === g)
      .map((concept) => ({ concept, instances: ix.reg.instances.filter((i) => i.concept === concept.id) }))
      .filter((x) => x.instances.length > 0),
  })).filter((g) => g.items.length > 0);
}

const LEVEL_ORDER: Instrument['level'][] = ['national', 'state', 'city', 'plan', 'overlay'];
/** Laws tab: instruments national → city → plan → overlay, each with clause → instances (primary or co-source). */
export function lawsTab(ix: GuideIndex): { instrument: Instrument; clauses: { clause: string; instances: RuleInstance[] }[] }[] {
  const ins = [...ix.reg.instruments].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  return ins.map((instrument) => {
    const m = new Map<string, RuleInstance[]>();
    for (const i of ix.reg.instances) for (const s of i.sources) {
      if (s.instrument !== instrument.id) continue;
      const l = m.get(s.clause) ?? [];
      if (!l.includes(i)) l.push(i);
      m.set(s.clause, l);
    }
    const num = (c: string) => parseFloat(c.replace(/^[^\d]*/, '')) || 0;
    return { instrument, clauses: [...m.entries()].sort((a, b) => num(a[0]) - num(b[0])).map(([clause, instances]) => ({ clause, instances })) };
  });
}

export interface AzItem { code: string; label: string; sub: string; kind: 'rule' | 'alias' | 'oq' | 'word'; target: string }
/** A–Z: every code shown anywhere (codes, aliases, open questions, confidence words) in one list. */
export function azList(ix: GuideIndex): AzItem[] {
  const out: AzItem[] = [];
  for (const i of ix.reg.instances) {
    out.push({ code: i.code, label: i.title, sub: primarySource(ix, i), kind: 'rule', target: i.code });
    for (const a of i.aliases ?? []) out.push({ code: a, label: `same as ${i.code}`, sub: i.title, kind: 'alias', target: i.code });
  }
  for (const q of ix.oqs) out.push({ code: `OQ ${q.id}`, label: q.title, sub: `open question · ${q.status}`, kind: 'oq', target: `OQ ${q.id}` });
  for (const [k, w] of Object.entries(CONFIDENCE_WORDS)) out.push({ code: w, label: `confidence: ${w}`, sub: CONF_EXPLAIN[k as keyof typeof CONF_EXPLAIN], kind: 'word', target: '' });
  const key = (s: string) => { const m = /^([A-Za-z]+)\s*(\d*)/.exec(s.replace(/^OQ\s+/, 'ZZOQ')); return m ? [m[1].toUpperCase(), Number(m[2] || 0)] as const : [s, 0] as const; };
  return out.sort((a, b) => { const x = key(a.code), y = key(b.code); return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]; });
}

export const CONF_EXPLAIN = {
  text: 'read in the legal text itself (Gazette or consolidated copy)',
  secondary: 'from a secondary source (a summary or guide), not yet checked against the legal text',
  assumption: 'a modelling choice of this app, not a legal requirement',
} as const;

const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();
/** Search by code, alias, title, value, concept name, aka, clause ('ข้อ 49'), open-question text. */
export function search(ix: GuideIndex, q: string): { instances: RuleInstance[]; concepts: Concept[]; oqs: OpenQuestion[] } {
  const n = norm(q);
  if (!n) return { instances: [], concepts: [], oqs: [] };
  const hit = (...xs: (string | undefined)[]) => xs.some((x) => x && norm(x).includes(n));
  const exact = lookup(ix, q);
  const instances = ix.reg.instances.filter((i) => {
    const c = ix.conceptById.get(i.concept);
    return (exact?.kind === 'rule' && exact.inst === i)
      || hit(i.code, ...(i.aliases ?? []), i.title, i.value, i.plain, c?.name, ...(c?.aka ?? []), ...i.sources.map((s) => sourceLine(ix, s)), ...i.sources.map((s) => s.clause));
  });
  // exact code first
  instances.sort((a, b) => Number(b.code.toLowerCase() === n || (b.aliases ?? []).some((x) => x.toLowerCase() === n)) - Number(a.code.toLowerCase() === n || (a.aliases ?? []).some((x) => x.toLowerCase() === n)));
  const concepts = ix.concepts.filter((c) => hit(c.name, c.plain, ...(c.aka ?? [])));
  const oqs = ix.oqs.filter((o) => hit(`oq ${o.id}`, o.id, o.title, o.question));
  return { instances, concepts, oqs };
}

/** This plot's number for a rule, from the rules panel's "for this plot" strings (engine/explain.ts). */
export function valueHere(inst: RuleInstance, computed: Record<string, string>): string | null {
  for (const c of [inst.code, ...(inst.aliases ?? [])]) if (computed[c]) return computed[c];
  return null;
}

/** Colour family for a chip, by concept group. */
export function chipGroup(ix: GuideIndex, code: string): ConceptGroup | 'oq' | 'unknown' {
  const t = lookup(ix, code);
  if (!t) return 'unknown';
  if (t.kind === 'oq') return 'oq';
  return ix.conceptById.get(t.inst.concept)?.group ?? 'unknown';
}
