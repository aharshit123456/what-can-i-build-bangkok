// Between the file's bands (one outline + holes each) and the engine's floors / presets' local bands.
import type { Floor } from '../engine/check';
import { Scope, area, cs, type Polys } from '../engine/geometry';
import { pointInRing } from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import type { BandSpec } from './format';
import type { LocalBand } from './presets';

const signed = (r: Vec2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const ccw = (r: Vec2[]) => (signed(r) >= 0 ? r : [...r].reverse());
const cw = (r: Vec2[]) => (signed(r) <= 0 ? r : [...r].reverse());

/** One band (local metres) → manifold polygons: outer ring CCW, holes CW (the kernel fills by winding). */
export function bandPolys(b: BandSpec): Polys {
  return [ccw(b.outline as Vec2[]), ...(b.holes ?? []).map((h) => cw(h as Vec2[]))];
}

/**
 * Floors of a list of local bands, bottom-up. Bands side by side at the same level (same z, height and use) form one
 * storey with several parts, so storeys, heights and B8 count buildings the way a reader would. Storeys made of the
 * same set of bands share one polys array (the checker computes each distinct plate once).
 */
export function floorsOfBands(bands: BandSpec[]): Floor[] {
  const S = new Scope();
  try {
    const polysOf = bands.map(bandPolys);
    const levels = new Map<string, { z0: number; h: number; use: Floor['use']; idx: number[] }>();
    bands.forEach((b, k) => {
      for (let i = 0; i < b.floors; i++) {
        const z0 = b.z0 + i * b.floorHeight;
        const key = `${z0.toFixed(4)}|${b.floorHeight.toFixed(4)}|${b.use}`;
        const lv = levels.get(key);
        if (lv) lv.idx.push(k); else levels.set(key, { z0, h: b.floorHeight, use: b.use, idx: [k] });
      }
    });
    const plates = new Map<string, { polys: Polys; area: number; name: string }>();
    const out: Floor[] = [];
    for (const lv of levels.values()) {
      const key = lv.idx.join(',');
      let pl = plates.get(key);
      if (!pl) {
        const polys = lv.idx.length === 1 ? polysOf[lv.idx[0]] : lv.idx.flatMap((k) => polysOf[k]);
        pl = { polys, area: area(cs(S, polys)), name: [...new Set(lv.idx.map((k) => bands[k].name))].join(' + ') };
        plates.set(key, pl);
      }
      out.push({ z0: lv.z0, h: lv.h, polys: pl.polys, area: pl.area, use: lv.use, band: pl.name });
    }
    return out.sort((x, y) => x.z0 - y.z0);
  } finally {
    S.free();
  }
}

/** Preset bands (several parts and holes in one band) → file bands: one per outer ring, holes attached to their outer. */
export function toBandSpecs(bands: LocalBand[]): BandSpec[] {
  const out: BandSpec[] = [];
  for (const b of bands) {
    const outers = b.polys.filter((r) => signed(r) > 0);
    const holes = b.polys.filter((r) => signed(r) < 0);
    outers.forEach((o, k) => {
      const mine = holes.filter((h) => pointInRing(h[0], o));
      const name = outers.length > 1 ? `${b.name} ${k + 1}` : b.name;
      const spec: BandSpec = { name, outline: o.map((p) => [p[0], p[1]]), z0: b.z0, floors: b.floors, floorHeight: b.floorHeight, use: b.use };
      if (mine.length) spec.holes = mine.map((h) => h.map((p) => [p[0], p[1]] as [number, number]));
      out.push(spec);
    });
  }
  return out;
}
