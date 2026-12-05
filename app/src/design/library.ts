// Library ranking and the two pinned headline cards (spec §3 "Ranking").
import type { DesignResult } from '../engine/check';
import type { Verdict } from '../engine/verdict';
import type { SiteResult } from '../engine/types';
import type { Family, PresetResult } from './presets';

export interface LibView { d: DesignResult; v: Verdict }

export interface LibEntry {
  id: string;
  name: string;
  family: Family;
  intent: string;
  notes: string;
  source: 'preset' | 'mine';
  view: LibView | null;
  notApplicable?: string;
  error?: string;
}

const STATUS_RANK: Record<string, number> = { pass: 0, conditional: 1, fail: 2 };
export const statusOf = (e: LibEntry): 'pass' | 'conditional' | 'fail' | 'na' => (e.view ? e.view.v.status : 'na');
/** The verdict words, the same in the panel, the library list, the gallery and the compare table. 'na': the design cannot be placed on this plot. */
export const VERDICT_WORDS = { pass: 'PASS', conditional: 'CONDITIONAL', fail: 'FAIL', na: 'NOT POSSIBLE HERE' } as const;

/** Real designs before lessons; pass, conditional, fail, not applicable; then counted GFA, largest first. Stable. */
export function rankEntries(entries: LibEntry[]): LibEntry[] {
  const key = (e: LibEntry) => [e.family === 'lesson' ? 1 : 0, e.view ? STATUS_RANK[e.view.v.status] ?? 3 : 3, -(e.view?.d.countedGfa ?? 0)];
  return entries
    .map((e, i) => ({ e, i, k: key(e) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i)
    .map((x) => x.e);
}

export interface Pinned {
  low: LibEntry | null;
  high: LibEntry | null;
  /** set when the second card is a low-rise alternative because no tower passes */
  highNote: string | null;
}

const real = (e: LibEntry) => e.family !== 'lesson' && !!e.view && e.view.d.floors.length > 0;
const passes = (e: LibEntry) => e.view?.v.status === 'pass';
const fits = (e: LibEntry) => e.view?.v.status === 'pass' || e.view?.v.status === 'conditional';

/** The two headline cards: the best passing LOW and the best passing HIGH design. */
export function pinnedPair(entries: LibEntry[], site: SiteResult): Pinned {
  const ranked = rankEntries(entries).filter(real);
  const pick = (regime: 'LOW' | 'HIGH', exclude?: LibEntry | null) => {
    const pool = ranked.filter((e) => e.view!.d.regime === regime && e !== exclude);
    return pool.find(passes) ?? pool.find(fits) ?? null;
  };
  let low = pick('LOW');
  const high = pick('HIGH');
  if (high) return { low: low ?? ranked.find((e) => e.view!.d.regime === 'LOW') ?? null, high, highNote: null };
  // no tower fits: the second card is the next low-rise alternative, with the reason
  const reason = whyNoTower(entries, site);
  if (!low) low = ranked.find((e) => e.view!.d.regime === 'LOW') ?? null;
  const alt = pick('LOW', low);
  return { low, high: alt, highNote: reason };
}

/** One sentence: why no high-rise design passes here (H1 first, then the most common failing rule). */
export function whyNoTower(entries: LibEntry[], site: SiteResult): string {
  if (!site.high.allowed) return `No tower passes here: ${site.high.reason?.replace(/^H1 fails: /, '') ?? 'the access rule H1 fails'} (H1).`;
  const counts = new Map<string, number>();
  for (const e of entries) {
    if (e.family === 'lesson' || !e.view || e.view.d.regime !== 'HIGH') continue;
    for (const r of e.view.d.checklist) if (r.status === 'fail') counts.set(r.id, (counts.get(r.id) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top) return 'No tower option can be built on this plot.';
  const what: Record<string, string> = {
    Z4: 'every tower option leaves too little planted ground',
    Z3: 'every tower option leaves too little open space',
    H3: 'the 6 m high-rise setbacks leave too little room',
    H4: 'the 6 m fire road takes too much of the plot',
    B2: 'the sky plane cuts every tower too low',
  };
  return `No tower passes here: ${what[top[0]] ?? `every tower option fails ${top[0]}`} (${top[0]}).`;
}

/** First failing rule of a design, for the list row. */
export function firstFail(e: LibEntry): string | null {
  const r = e.view?.d.checklist.find((x) => x.status === 'fail');
  return r ? r.id : null;
}

/** Library entries from preset results, each with its verdict. */
export function presetEntries(results: PresetResult[], verdict: (d: DesignResult) => Verdict): LibEntry[] {
  return results.map((r) => ({
    id: r.id, name: r.name, family: r.family, intent: r.intent, notes: r.notes, source: 'preset' as const,
    view: r.design ? { d: r.design, v: verdict(r.design) } : null,
    notApplicable: r.notApplicable, error: r.error,
  }));
}
