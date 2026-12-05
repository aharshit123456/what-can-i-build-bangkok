// Deterministic fixes for failing checklist rows (design-library spec §5 step 4). Pure: each fix is described in words
// with its numbers before it is applied, and applying returns a new design (the editor's undo covers it).
import type { DesignResult } from '../engine/check';
import type { SiteResult } from '../engine/types';
import { Scope, area, cs, emptyCS, halfPlane, toPolys } from '../engine/geometry';
import { dForHeight, largestFootprintForPlanting } from '../engine/shapes';
import { openShare } from '../engine/limits';
import { Y10 } from '../rules/y10';
import { fmt } from '../engine/limits';
import {
  areaOutside, bandArea, bandPolysOf, designBaseOf, evaluateEdit, fitToBase, outlineOf, reshape, top, withBands,
  type EditBand, type EditDesign,
} from './editorState';

export interface Fix {
  /** stable key for React and tests */
  key: string;
  /** the failing row it answers */
  row: string;
  title: string;
  detail: string;
  /** null = explanation only (no deterministic fix) */
  apply: ((d: EditDesign) => EditDesign) | null;
  /** an explanation-only fix may point to a starter design instead */
  suggestPreset?: 'low';
}

const CLIP_ROWS = ['G1', 'B1', 'L1–L3', 'L1', 'H3', 'H4'];
const CAP_ROWS = ['Z1', 'Z2', 'C2'];

export function suggestFixes(site: SiteResult, d: EditDesign, r: DesignResult): Fix[] {
  const failing = r.checklist.filter((x) => x.status === 'fail');
  const ids = new Set(failing.map((x) => x.id));
  const fixes: Fix[] = [];
  const regime = r.regime;

  // outline outside the envelope: clip each offending band to the regime's design base
  const clipRow = CLIP_ROWS.find((x) => ids.has(x));
  if (clipRow) {
    const base = designBaseOf(site, regime);
    d.bands.forEach((b, i) => {
      if (b.use === 'parking' && b.z0 < 0 && regime === 'LOW') return; // basements may run under the setbacks in LOW
      const out = areaOutside(b, base);
      if (out < 0.05) return;
      const fit = fitToBase(site, b, regime);
      fixes.push(fit
        ? {
          key: `clip:${i}`, row: clipRow, title: `Clip “${b.name}” to the ${regime === 'HIGH' ? 'high-rise' : 'low-rise'} envelope`,
          detail: `Removes ${fmt(out)} m² per floor that lies outside the setbacks (${fmt(bandArea(b))} → ${fmt(bandArea(fit.band))} m²${fit.pieces > 1 ? `; only the largest of ${fit.pieces} pieces is kept` : ''}).`,
          apply: (x) => withBands(x, x.bands.map((y, k) => (k === i ? fitToBase(site, y, regime)?.band ?? y : y))),
        }
        : {
          key: `clip:${i}`, row: clipRow, title: `Remove “${b.name}”`, detail: 'No part of it fits inside the envelope.',
          apply: (x) => withBands(x, x.bands.filter((_, k) => k !== i)),
        });
    });
  }

  // sky plane: per band, either drop top floors or cut the band back to the plane at its top
  if (ids.has('B2')) {
    d.bands.forEach((b, i) => {
      if (b.floors <= 0) return;
      const cut = skyCut(site, b, b.floors);
      if (!cut || cut.lost < 0.05) return; // band clears the plane
      let keep = b.floors;
      while (keep > 0) { const c = skyCut(site, b, keep); if (c && c.lost < 0.05) break; keep--; }
      const A = bandArea(b);
      const lostFloors = (b.floors - keep) * A;
      const lostCut = b.floors * cut.lost;
      const drop: Fix = {
        key: `sky-floors:${i}`, row: 'B2', title: `Remove ${b.floors - keep} top floor${b.floors - keep === 1 ? '' : 's'} of “${b.name}”`,
        detail: `Keeps the outline; loses ${fmt(lostFloors)} m² of floor area.`,
        apply: (x) => withBands(x, x.bands.map((y, k) => (k === i ? { ...y, floors: keep } : y)).filter((y) => y.floors > 0)),
      };
      const trim: Fix | null = cut.band ? {
        key: `sky-cut:${i}`, row: 'B2', title: `Trim “${b.name}” back to the sky plane`,
        detail: `Keeps all ${b.floors} floors; cuts ${fmt(cut.lost)} m² from each (${fmt(lostCut)} m² in all).`,
        apply: (x) => withBands(x, x.bands.map((y, k) => (k === i ? skyCut(site, y, y.floors)?.band ?? y : y))),
      } : null;
      // the option that keeps more floor area first
      if (trim && lostCut <= lostFloors) fixes.push(trim, drop); else fixes.push(drop, ...(trim ? [trim] : []));
    });
  }

  // floor-area caps: remove top floors until the row passes
  for (const row of CAP_ROWS) if (ids.has(row)) {
    const n = floorsToRemove(site, d, row);
    if (n) fixes.push({ key: `cap:${row}`, row, title: `Remove ${n.n} top floor${n.n === 1 ? '' : 's'} to fit the cap`, detail: `${row}: ${failing.find((x) => x.id === row)?.limit ?? ''}. Floor area drops by ${fmt(n.lost)} m².`, apply: (x) => removeTopFloors(x, n.n) });
  }

  // H1: no fix for the road or the frontage; the 30,000 m² cap on a road under 18 m is a cap like the others
  if (ids.has('H1')) {
    if (!site.high.allowed) {
      fixes.push({
        key: 'h1', row: 'H1', title: 'No automatic fix: a high-rise needs a wider road or a longer frontage',
        detail: `${site.high.reason?.replace(/^H1 fails: /, '') ?? 'The access test fails'}. Keep the building under 23 m and under 10,000 m² (low-rise), or start from a low-rise design.`,
        apply: null, suggestPreset: 'low',
      });
    } else {
      const n = floorsToRemove(site, d, 'H1');
      if (n) fixes.push({ key: 'cap:H1', row: 'H1', title: `Remove ${n.n} top floor${n.n === 1 ? '' : 's'} to stay under ${fmt(Y10.h1LargeGfa)} m²`, detail: `On a road under ${Y10.h1MinRoadLarge} m a high-rise is capped at ${fmt(Y10.h1LargeGfa)} m². Floor area drops by ${fmt(n.lost)} m².`, apply: (x) => removeTopFloors(x, n.n) });
    }
  }

  // Z4: shrink the footprint until enough permeable ground is left (the inspector's footprint fix)
  if (ids.has('Z4')) {
    const f = z4Fix(site, d, regime);
    if (f) fixes.push(f);
  }

  // B6: parking short with a fixed basement
  if (ids.has('B6') && d.basementParking !== 'auto') {
    const short = Math.max(0, r.stats.parkingRequired - r.stats.parkingProvided);
    fixes.push({ key: 'b6', row: 'B6', title: `Set basement parking to auto (+${short} stall${short === 1 ? '' : 's'})`, detail: 'The basement is sized to the requirement. It does not count as built floor area above ground.', apply: (x) => ({ ...x, basementParking: 'auto' }) });
  }

  // Z6: the use gate: remove floors of the main use until it passes
  if (ids.has('Z6')) {
    const n = floorsToRemove(site, d, 'Z6', (b) => b.use !== 'parking');
    if (n) fixes.push({ key: 'z6', row: 'Z6', title: `Remove ${n.n} floor${n.n === 1 ? '' : 's'} to stay under the use gate`, detail: `${failing.find((x) => x.id === 'Z6')?.limit ?? ''}. Floor area drops by ${fmt(n.lost)} m².`, apply: (x) => removeTopFloors(x, n.n, (b) => b.use !== 'parking') });
  }
  return fixes;
}

/** Band cut to the sky plane at the height of its `floors`-th floor (with parapet): the cut band and the area lost per floor. */
function skyCut(site: SiteResult, b: EditBand, floors: number): { band: EditBand | null; lost: number } | null {
  const ztop = b.z0 + floors * b.floorHeight + Y10.parapet;
  const d = dForHeight(site.sky, ztop);
  const r = reshape(b, (S, c) => S.t(c.intersect(halfPlane(S, site.sky.a, site.sky.u, d))));
  const A = bandArea(b);
  if (!r) return { band: null, lost: A };
  return { band: r.band, lost: Math.max(0, A - bandArea(r.band)) };
}

/** Remove n floors from the top (highest band first). `which` limits the bands floors are taken from. */
export function removeTopFloors(d: EditDesign, n: number, which: (b: EditBand) => boolean = () => true): EditDesign {
  let bands = d.bands.map((b) => ({ ...b }));
  for (let k = 0; k < n; k++) {
    let hi = -1;
    bands.forEach((b, i) => { if (b.floors > 0 && which(b) && (hi < 0 || top(b) > top(bands[hi]) + 1e-9)) hi = i; });
    if (hi < 0) break;
    bands[hi].floors--;
    bands = bands.filter((b) => b.floors > 0);
  }
  return withBands(d, bands);
}

/** Smallest number of top floors to remove so that `row` stops failing (null if none up to 200 does). */
function floorsToRemove(site: SiteResult, d: EditDesign, row: string, which?: (b: EditBand) => boolean): { n: number; lost: number } | null {
  const before = evaluateEdit(site, d, false).totalFloorArea;
  const total = d.bands.filter((b) => !which || which(b)).reduce((s, b) => s + b.floors, 0);
  // binary search on n: failing is monotone in floor area for the caps
  const fails = (n: number) => evaluateEdit(site, removeTopFloors(d, n, which), false).checklist.some((x) => x.id === row && x.status === 'fail');
  if (fails(total)) return null;
  let lo = 0, hi = total;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (fails(m)) lo = m; else hi = m; }
  return { n: hi, lost: before - evaluateEdit(site, removeTopFloors(d, hi, which), false).totalFloorArea };
}

function z4Fix(site: SiteResult, d: EditDesign, regime: 'LOW' | 'HIGH'): Fix | null {
  const above = d.bands.filter((b) => b.z0 >= -1e-6 && b.floors > 0);
  if (!above.length) return null;
  const S = new Scope();
  try {
    // the footprint = every above-ground band's outline, unioned
    let fp = emptyCS(S);
    for (const b of above) fp = S.t(fp.add(cs(S, bandPolysOf(b))));
    const A = site.plotArea, opts = site.options;
    const need = (f: number) => Y10.plantedShareOfOsr * (opts.plantedBase === 'provided' ? A - f : openShare(opts) * A) * 1.02;
    const g = largestFootprintForPlanting(S, fp, site.ring, A, regime === 'HIGH', need);
    const fa0 = area(fp), fa = area(g);
    if (fa < 1) return { key: 'z4', row: 'Z4', title: 'No footprint size works', detail: 'Even a minimal footprint leaves too little permeable ground once the paved fire ring is subtracted.', apply: null };
    const gp = toPolys(g);
    if (!outlineOf(gp)) return null;
    return {
      key: 'z4', row: 'Z4', title: `Shrink the footprint to ${fmt(fa)} m²`,
      detail: `Every band above ground is cut to the largest footprint that leaves enough planted ground (now ${fmt(fa0)} m², −${fmt(fa0 - fa)} m²).`,
      apply: (x) => withBands(x, x.bands.flatMap((b) => {
        if (b.z0 < -1e-6) return [b];
        const r = reshape(b, (S2, c) => S2.t(c.intersect(cs(S2, gp))));
        return r ? [r.band] : [];
      })),
    };
  } finally {
    S.free();
  }
}
