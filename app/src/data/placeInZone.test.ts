import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LngLat } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { checkZone, type ZoneFeature } from './site';
import { placeInZone } from './placeInZone';

const zoning = JSON.parse(readFileSync(new URL('../../public/data/bkk-zoning-2556.geojson', import.meta.url), 'utf8')).features as ZoneFeature[];
const bbox = JSON.parse(readFileSync(new URL('../../public/data/osm-meta.json', import.meta.url), 'utf8')).bbox;
const plot = DEFAULT_PLOT as LngLat[];
const kx = 111320 * Math.cos((13.72 * Math.PI) / 180), ky = 110540;
const edges = (r: LngLat[]) => r.map((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot((q[0] - p[0]) * kx, (q[1] - p[1]) * ky); });
const area = (r: LngLat[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * kx * q[1] * ky - q[0] * kx * p[1] * ky; } return Math.abs(a / 2); };
const cen = (r: LngLat[]): LngLat => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const dist = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky);

describe('placeInZone', () => {
  it('the default plot is in ย.10; moved into ย.9 and back, the shape is kept and nothing crosses', () => {
    expect(checkZone(plot, zoning).zone).toBe('ย.10');
    const in9 = placeInZone(plot, zoning, 'ย.9', bbox)!;
    expect(in9).not.toBeNull();
    expect(checkZone(in9, zoning)).toMatchObject({ zone: 'ย.9', crossesBoundary: false });
    const t0 = performance.now();
    const back = placeInZone(in9, zoning, 'ย.10', bbox)!;
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(checkZone(back, zoning)).toMatchObject({ zone: 'ย.10', crossesBoundary: false });
    expect(area(back)).toBeCloseTo(area(plot), 0);
    edges(back).forEach((e, i) => expect(e).toBeCloseTo(edges(plot)[i], 1));
    // the nearest spot wins: no farther than the original default plot, which is a valid ย.10 spot
    expect(dist(cen(back), cen(in9))).toBeLessThanOrEqual(dist(cen(plot), cen(in9)) + 20);
  });

  it('a plot outside the mapped area is moved inside it', () => {
    const far = plot.map(([x, y]) => [x + 0.03, y] as LngLat); // about 3 km east, outside the extract
    const r = placeInZone(far, zoning, 'ย.10', bbox)!;
    expect(r).not.toBeNull();
    expect(r.every(([x, y]) => x >= bbox.w && x <= bbox.e && y >= bbox.s && y <= bbox.n)).toBe(true);
    expect(checkZone(r, zoning)).toMatchObject({ zone: 'ย.10', crossesBoundary: false });
  });

  it('a plot too big to fit returns null', () => {
    const [cx, cy] = cen(plot);
    const huge: LngLat[] = [[cx - 0.01, cy - 0.01], [cx + 0.01, cy - 0.01], [cx + 0.01, cy + 0.01], [cx - 0.01, cy + 0.01]];
    expect(placeInZone(huge, zoning, 'ย.10', bbox)).toBeNull();
  });
});
