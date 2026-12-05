// "For this plot" column of the rules panel. Pure: builds strings from engine results.
import { Y10 } from '../rules/y10';
import type { DesignResult } from './designs';
import { fmt, openShare, openSpace, requiredStalls } from './limits';
import { USES, useGate } from '../rules/uses';
import { skyHeightAt, type SiteResult } from './types';

export function explainRules(site: SiteResult, designs: { A?: DesignResult; B?: DesignResult } = {}): Record<string, string> {
  const A = site.plotArea, W = site.W, o = site.options;
  const m2 = (x: number) => `${fmt(x)} m²`;
  // the plot area in a product, to 0.1 m² when it isn't whole: "8 × 2,000.1 m² = 16,001 m²" adds up, "8 × 2,000 m²" doesn't
  const mA = `${fmt(A, Math.abs(A - Math.round(A)) < 0.05 ? 0 : 1)} m²`;
  const gfa = site.gfaMaxPlan;
  const os = openSpace(A, gfa, o);
  const low = site.low, high = site.high;
  const dFront = site.b1;
  const out: Record<string, string> = {};
  out.Z1 = `GFA ≤ 8 × ${mA} = ${m2(8 * A)}`;
  out.Z2 = o.farBonus > 0 ? `ON: FAR ${(Y10.far * (1 + o.farBonus)).toFixed(1)} → GFA ≤ ${m2(gfa)}` : 'off (toggle to apply +20%)';
  out.Z3 = `≥ ${m2(os.openReqZ3)} at full GFA ${m2(gfa)}`;
  out.Z4 = o.plantedBase === 'provided' ? `≥ 50% of the open space provided (≥ ${m2(0.5 * (A - high.limits.coverageEffective))} if HIGH uses its max coverage; the 6 m fire ring does not count)` : `≥ ${m2(0.5 * os.openReq)} (50% of required ${m2(os.openReq)})`;
  out.Z5 = o.use === 'condo' || o.use === 'apartment' ? `${USES[o.use].label}: allowed, no size cap` : 'see Z6';
  out.Z6 = (() => { const g = useGate(o.use, W, o.nearStation, USES[o.use].unit?.defaultSize ?? 45); return o.use === 'condo' || o.use === 'apartment' ? 'not gated' : `${USES[o.use].label}: ${g.limitText}`; })();
  out.B1 = `${dFront.toFixed(2)} m (W = ${W.toFixed(1)} m: ${site.b1Case})`;
  out.B2 = `governing road edge ${site.frontEdge + 1}: H ≤ ${skyHeightAt(site.sky, dFront).toFixed(1)} m at the LOW face (d = ${dFront.toFixed(1)}), ${skyHeightAt(site.sky, Y10.h3Boundary).toFixed(1)} m at d = 6, ${skyHeightAt(site.sky, site.sky.dMax).toFixed(1)} m at the rear (d = ${site.sky.dMax.toFixed(1)})`;
  out.B3 = o.openSpaceBase === 'plot' ? `≥ ${m2(openShare(o) * A)} (${Math.round(openShare(o) * 100)}% of plot: ${USES[o.use].openSpaceNote}) → ${os.openBinding} binds at full GFA, coverage ≤ ${m2(os.coverageMax)}` : `largest floor ≤ A/1.3 = ${m2(A / 1.3)} (R1 alt.) → coverage ≤ ${m2(os.coverageMax)}`;
  out.B4 = 'open space = plot − covered footprint (> 1.2 m)';
  out.B5 = 'no canal edges tagged';
  const req = requiredStalls(low.limits.gfaCap * 0.8, Math.floor((low.limits.gfaCap * 0.8) / Y10.defaultUnitSize), Y10.defaultUnitSize, o);
  out.B6 = `${o.areaBasis === 'total_gfa' ? 'total GFA' : 'GFA excl. parking'} / 120; per use: ${req.perUseNote}${o.use === 'condo' || o.use === 'apartment' || o.use === 'mixed' ? ` (units counted: ${o.condoUnitInterpretation === 'all_units' ? 'all' : '≥ 60 m²'})` : ''} · e.g. ${fmt(low.limits.gfaCap * 0.8)} m² residential → ${req.stalls} stalls ≈ ${m2(req.stalls * 30)} (30 m²/car estimate). Parking ${o.parkingCountsTowardFAR ? 'counts' : 'does not count'} toward FAR (R2)`;
  out.B7 = designs.A || designs.B ? [designs.A, designs.B].filter(Boolean).map((d) => `${d!.name}: ${d!.checklist.find((r) => r.id === 'B7')?.status === 'flag' ? 'EIA likely' : 'below'}`).join(' · ') : '—';
  out.L1 = `neighbour edges ${Y10.lowNeighbour} m at every level (9 < H < 23 m)`;
  out.L2 = 'covered by L1/L3 (≥ 2 m)';
  out.L3 = `LOW footprint ${m2(low.bands[0].area)}`;
  out.C1 = `LOW envelope capped at slab 23.00 m (top ${low.topHeight.toFixed(1)} m)`;
  out.C2 = `LOW: total floor area < 10,000 m² (FAR would allow ${m2(gfa)})`;
  out.C3 = gfa > Y10.largeGfa ? 'any design here > 2,000 m² → large building (parking etc.)' : 'small plot';
  out.H1 = high.allowed ? `passes: frontage ${site.frontageLength.toFixed(1)} m, W ${W.toFixed(1)} m${W < 18 && gfa > 30000 ? ' (GFA ≤ 30,000 since W < 18)' : ''}` : `FAILS → HIGH envelope empty (${high.reason?.replace('H1 fails: ', '')})`;
  out.H2 = `12 m corridor at the frontage midpoint, ${m2(high.corridor ? polysArea(high.corridor) : 0)} on site`;
  out.H3 = `inset(P, 6) − corridor = ${m2(high.bands[0].area)}`;
  out.H4 = '6 m ring kept unroofed at every level (no podium overhang)';
  out.H5 = `10 × ${mA} = ${m2(10 * A)} (not binding)`;
  out.H6 = `≥ ${m2(openShare(o) * A)}; coverage ≤ ${m2(high.limits.coverageMax)} (${high.limits.openBinding} binds)`;
  out.H7 = 'basements: parking/plant only';
  out.B8 = [designs.A, designs.B].filter(Boolean).map((d) => `${d!.name}: ${d!.checklist.find((r) => r.id === 'B8')?.status === 'flag' ? 'needs 12 m space' : 'ok'}`).join(' · ') || 'evaluated per design';
  out.B9 = 'not checked (single governing road in v1)';
  out.O1 = 'no overlay found';
  out.O2 = 'unchecked (test plots on sois)';
  return out;
}

function polysArea(polys: [number, number][][]): number {
  let a = 0;
  for (const r of polys) {
    let s = 0;
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length];
      s += p[0] * q[1] - q[0] * p[1];
    }
    a += s / 2;
  }
  return Math.abs(a);
}
