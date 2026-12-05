// Overall verdict for a concept design. Pure aggregation of the engine's checklist: it adds no rule
// logic, it only decides how a result is presented (pass / conditional / fail) and words the reason.
// Rule: a design with any failing row, or one that could not be generated, is never shown as compliant.
import type { CheckRow, DesignResult } from './designs';
import type { SiteResult } from './types';
import { Y10 } from '../rules/y10';
import { zoneInWords, zoneLabel } from '../data/zoneLabel';

export type VerdictStatus = 'pass' | 'conditional' | 'fail';

export interface Verdict {
  id: string;
  status: VerdictStatus;
  /** the engine produced at least one floor */
  generated: boolean;
  failing: CheckRow[];
  /** flagged rows that leave compliance open (B7 EIA is a process step, not counted here) */
  open: CheckRow[];
  /** short reason, used by the 3D label and the card banner */
  headline: string;
  /** checklist ordered: failing rows first, then open flags, then the rest (original order kept) */
  rows: CheckRow[];
}

const rank = (r: CheckRow) => (r.status === 'fail' ? 0 : r.status === 'flag' && r.id !== 'B7' ? 1 : 2);

/** Why the HIGH regime is closed, in words, from the engine's own inputs (H1 gate, H3 inset). */
export function accessExplanation(site: SiteResult, wEstimated: boolean, subject = 'A high-rise'): string {
  const parts: string[] = [];
  if (site.W < Y10.h1MinRoad) parts.push(`road ${site.W.toFixed(1)} m (${wEstimated ? 'estimated' : 'user value'}) < ${Y10.h1MinRoad} m required for a high-rise`);
  if (site.frontageLength < Y10.h1MinFrontage) parts.push(`frontage ${site.frontageLength.toFixed(1)} m < ${Y10.h1MinFrontage} m`);
  if (!parts.length && site.high.reason) parts.push(site.high.reason.replace(/^H1 fails: /, ''));
  let s = `${subject} not permitted: ${parts.join('; ')} (H1, MR 33 ข้อ 2).`;
  if (site.W < Y10.h1MinRoad) s += ` Widen W to ≥ ${Y10.h1MinRoad} m only if the actual right-of-way is that wide.`;
  return s;
}

/** Facts about the site that the engine doesn't see but that decide whether its result can be trusted. */
export interface SiteContext {
  /** zone at the plot centroid; null = outside the zoning data */
  zone: string | null;
  /** the zone's category in the zoning data (e.g. residential_high), for naming it in plain words */
  category?: string | null;
  /** zone the rules are encoded for */
  supportedZone: string;
  crossesBoundary: boolean;
  otherZones: string[];
  /** a governing road was found near the plot (otherwise W is a bare default) */
  roadFound: boolean;
}

/** Rows the site context adds to every design's checklist. A zone mismatch fails; the others leave it open. */
export function contextRows(ctx: SiteContext | undefined): CheckRow[] {
  if (!ctx) return [];
  const rows: CheckRow[] = [];
  const zoneOk = ctx.zone === ctx.supportedZone;
  rows.push({
    id: 'G2', label: `Zone is ${ctx.supportedZone} (rules encoded only for ${ctx.supportedZone})`,
    actual: ctx.zone ? zoneLabel(ctx.zone, ctx.category) : 'outside the zoning data', limit: ctx.supportedZone,
    status: zoneOk ? 'pass' : 'fail',
  });
  if (ctx.crossesBoundary) rows.push({ id: 'G4', label: 'Plot inside one zone', actual: `also touches ${ctx.otherZones.join(', ')}`, limit: 'one zone (the centroid zone is used)', status: 'flag' });
  if (!ctx.roadFound) rows.push({ id: 'G3', label: 'Governing road identified', actual: 'no mapped road near the plot; W is a 6 m default', limit: 'a road the frontage faces', status: 'flag' });
  return rows;
}

export function designVerdict(d: DesignResult, site: SiteResult, wEstimated: boolean, ctx?: SiteContext): Verdict {
  const checklist = [...contextRows(ctx), ...d.checklist];
  const failing = checklist.filter((r) => r.status === 'fail');
  const open = checklist.filter((r) => r.status === 'flag' && r.id !== 'B7');
  const zoneBad = !!ctx && ctx.zone !== ctx.supportedZone;
  const rows = checklist.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
  const generated = d.floors.length > 0;
  let status: VerdictStatus = !generated || !d.feasible || failing.length ? 'fail' : open.length ? 'conditional' : 'pass';
  let headline: string;
  if (zoneBad) {
    const where = ctx!.zone ? `in ${zoneInWords(ctx!.zone, ctx!.category)}` : 'outside the zoning data';
    headline = `NOT ASSESSED: this plot is ${where}. The rules are encoded for ${ctx!.supportedZone} only; the figures below use ${ctx!.supportedZone} rules for illustration.`;
    status = 'fail';
  } else if (d.regime === 'HIGH' && !site.high.allowed) {
    headline = accessExplanation(site, wEstimated, d.id === 'B' ? d.name : 'A high-rise');
    status = 'fail';
  } else if (!generated) {
    headline = `${d.name} not generated: ${d.bindingNote || 'no floor fits the envelope'}`;
  } else if (failing.length) {
    const ids = [...new Set(failing.map((r) => r.id))];
    headline = `NOT PERMITTED: ${ids.join(', ')} ${ids.length > 1 ? 'fail' : 'fails'} (${failing[0].label.replace(/\s*\([^)]*\)\s*$/, '')})`;
  } else if (open.length) {
    headline = `CONDITIONAL: ${open.map((r) => r.id).join(', ')} open (${open[0].label.replace(/\s*\([^)]*\)\s*$/, '')})`;
  } else {
    headline = d.bindingRule && d.bindingRule !== '—' ? `Passes the modelled checks · binding ${d.bindingRule}` : 'Passes the modelled checks';
  }
  return { id: d.id, status, generated, failing, open, headline, rows };
}
