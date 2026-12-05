// Design file coordinates ↔ the app's local metre frame. Files can arrive in lng/lat, UTM 47N on either Thai
// datum, or plain drawing metres placed by an anchor; the app always writes EPSG:4326 back out.
import type { LngLat, Vec2 } from '../geo/projection';
import { LocalFrame } from '../geo/projection';
import { openRing } from '../geo/polygon';
import { toUtm, utm47ToLngLat, WGS84, type UtmDatum } from '../geo/utm';
import type { BuildingUse } from '../rules/uses';
import { DESIGN_FORMAT, type BandSpec, type DesignFile } from './format';

/** Maps a point in the file's crs to WGS 84 [lng, lat]. */
export function lngLatOf(file: Pick<DesignFile, 'crs' | 'anchor'>): (p: Vec2) => LngLat {
  switch (file.crs) {
    case 'EPSG:4326': return (p) => [p[0], p[1]];
    case 'EPSG:32647': return (p) => utm47ToLngLat(p[0], p[1], 'WGS84');
    case 'EPSG:24047': return (p) => utm47ToLngLat(p[0], p[1], 'Indian1975');
    case 'local': {
      if (!file.anchor) throw new Error('crs "local" needs an anchor');
      // A frame at the anchor keeps drawing metres true there (the app frame's metres are true only at its origin).
      const af = new LocalFrame([file.anchor.lng, file.anchor.lat]);
      const t = (file.anchor.rotationDeg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
      return ([x, y]) => af.toLngLat([x * c - y * s, x * s + y * c]);
    }
  }
}

/** WGS 84 [lng, lat] → UTM 47N [E, N] on the chosen datum (inverts utm47ToLngLat, iterating for Indian 1975). */
export function lngLatToUtm47([lng, lat]: LngLat, datum: UtmDatum = 'WGS84'): Vec2 {
  let [E, N] = toUtm(lat, lng, 47, WGS84);
  if (datum === 'WGS84') return [E, N];
  // The datum shift is a near-translation, so a fixed-point step in local metres converges in a few rounds.
  const f = new LocalFrame([lng, lat]);
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = f.toLocal(utm47ToLngLat(E, N, 'Indian1975'));
    E -= dx; N -= dy;
    if (Math.hypot(dx, dy) < 1e-6) break;
  }
  return [E, N];
}

const ring = (r: [number, number][], f: (p: Vec2) => Vec2): [number, number][] => openRing(r).map((p) => f(p));

/** Bands and plot in the app's local metres. Ring orientation is kept as given; closing duplicates are dropped. */
export function toLocalBands(file: DesignFile, frame: LocalFrame): { bands: BandSpec[]; plot: Vec2[] | null } {
  const ll = lngLatOf(file);
  const f = (p: Vec2): Vec2 => frame.toLocal(ll(p));
  const bands = file.bands.map((b): BandSpec => {
    const out: BandSpec = { ...b, outline: ring(b.outline, f) };
    if (b.holes) out.holes = b.holes.map((h) => ring(h, f));
    return out;
  });
  return { bands, plot: file.plot ? ring(file.plot, f) : null };
}

export interface DesignMeta {
  name: string;
  source: string;
  use?: BuildingUse;
  unitSize?: number;
  basementParking?: 'auto' | number;
  notes?: string;
}

/** Local bands (and plot) → an EPSG:4326 design file, lng/lat to 9 decimals (≈ 0.1 mm, so areas survive the round trip to 0.01 m²). */
export function fromLocalBands(bands: BandSpec[], plot: Vec2[] | null, frame: LocalFrame, meta: DesignMeta): DesignFile {
  const r9 = (v: number) => Math.round(v * 1e9) / 1e9;
  const f = (p: Vec2): Vec2 => { const [lng, lat] = frame.toLngLat(p); return [r9(lng), r9(lat)]; };
  const file: DesignFile = {
    format: DESIGN_FORMAT, version: 1, name: meta.name, source: meta.source, crs: 'EPSG:4326', anchor: null,
    plot: plot ? ring(plot, f) : null,
    basementParking: meta.basementParking ?? 'auto',
    bands: bands.map((b): BandSpec => {
      const out: BandSpec = { name: b.name, outline: ring(b.outline, f), z0: b.z0, floors: b.floors, floorHeight: b.floorHeight, use: b.use };
      if (b.holes?.length) out.holes = b.holes.map((h) => ring(h, f));
      return out;
    }),
  };
  if (meta.use) file.use = meta.use;
  if (meta.unitSize !== undefined) file.unitSize = meta.unitSize;
  if (meta.notes) file.notes = meta.notes;
  return file;
}
