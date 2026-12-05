import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LocalFrame } from '../geo/projection';
import { autoFrontage, buildingHeight, checkZone, dualCarriageway, estimateFrontWidth, estimateRoadWidth, projectRoads, rankFrontage, roadName } from './site';
import type { Vec2 } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';

const pub = join(__dirname, '..', '..', 'public', 'data');
const roads = JSON.parse(readFileSync(join(pub, 'roads.geojson'), 'utf8')).features;
const zoning = JSON.parse(readFileSync(join(pub, 'bkk-zoning-2556.geojson'), 'utf8')).features;

describe('default plot on the pre-baked OSM / zoning data', () => {
  const frame = new LocalFrame([100.5785, 13.7242]);
  const local = DEFAULT_PLOT.map((p) => frame.toLocal(p));

  it('is about 40 × 50 m', () => {
    const e0 = Math.hypot(local[1][0] - local[0][0], local[1][1] - local[0][1]);
    const e1 = Math.hypot(local[2][0] - local[1][0], local[2][1] - local[1][1]);
    expect(e0).toBeCloseTo(40, 0);
    expect(e1).toBeCloseTo(50, 0);
  });
  it('sits in ย.10 without crossing a zone boundary', () => {
    const z = checkZone(DEFAULT_PLOT, zoning);
    expect(z.zone).toBe('ย.10');
    expect(z.crossesBoundary).toBe(false);
  });
  it('auto-selects the north edge facing Soi Thong Lo 5, W estimated 6 m (residential class)', () => {
    const c = rankFrontage(local, projectRoads(roads, frame));
    expect(c[0].edge).toBe(0);
    expect(roadName(c[0].road.props)).toMatch(/Thong Lo 5/);
    const w = estimateRoadWidth(c[0].road.props);
    expect(w.method).toBe('class');
    expect(w.W).toBe(6);
  });
});

describe('road width and building height fallbacks', () => {
  it('width → lanes → class', () => {
    expect(estimateRoadWidth({ id: 'a', highway: 'residential', width: '7' }).W).toBe(7);
    expect(estimateRoadWidth({ id: 'a', highway: 'secondary', lanes: '4' }).W).toBe(Math.ceil(4 * 3.25 + 4));
    expect(estimateRoadWidth({ id: 'a', highway: 'tertiary' }).W).toBe(12);
  });
  it('height → levels × 3.3 → default by type', () => {
    expect(buildingHeight({ building: 'yes', height: '45 m' })).toEqual({ h: 45, src: 'height' });
    expect(buildingHeight({ building: 'yes', 'building:levels': '10' }).h).toBeCloseTo(33);
    expect(buildingHeight({ building: 'house' })).toEqual({ h: 7, src: 'default' });
  });
});

describe('dual carriageways and corner plots (reality check, NOTES 2026-12-05)', () => {
  // the corner of Sukhumvit Road (two one-way carriageways, 3 lanes each) and Soi Sukhumvit 59 (residential, 6 m)
  const P: [number, number] = [100.5812279, 13.7223848];
  const frame = new LocalFrame(P);
  const R = projectRoads(roads, frame);
  const soi = R.find((r) => r.props.id === 'w156344171')!;
  const L = Math.hypot(soi.pts[1][0], soi.pts[1][1]);
  const u: Vec2 = [soi.pts[1][0] / L, soi.pts[1][1] / L]; // up the soi, away from Sukhumvit
  let v: Vec2 = [1, 0], best = Infinity; // along Sukhumvit, eastward
  for (const r of R.filter((x) => x.props['name:en'] === 'Sukhumvit Road')) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], d = Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (d < best) { best = d; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (v[0] < 0) v = [-v[0], -v[1]]; }
  }
  /** a parallelogram plot east of the soi: `deep` m up the soi, `wide` m along Sukhumvit */
  const plot = (deep: number, wide: number): Vec2[] => [[10, 5], [10, 5 + wide], [10 + deep, 5 + wide], [10 + deep, 5]]
    .map(([a, b]) => [u[0] * a + v[0] * b, u[1] * a + v[1] * b] as Vec2);

  it('Sukhumvit counts as one road across both carriageways (~26 m), not one carriageway (14 m)', () => {
    const pl = plot(60, 45), c = rankFrontage(pl, R), s = c.find((x) => x.road.props['name:en'] === 'Sukhumvit Road')!;
    expect(estimateRoadWidth(s.road.props).W).toBe(14);
    const near: Vec2 = [(pl[s.edge][0] + pl[(s.edge + 1) % 4][0]) / 2, (pl[s.edge][1] + pl[(s.edge + 1) % 4][1]) / 2];
    expect(dualCarriageway(s.road, R, near)?.spacing).toBeGreaterThan(8);
    const w = estimateFrontWidth(s.road, R, near);
    expect(w.W).toBeGreaterThanOrEqual(24);
    expect(w.W).toBeLessThanOrEqual(32);
    expect(w.detail).toMatch(/dual carriageway/);
  });
  it('a corner plot: the wider road governs (MR 55 ข้อ 46), where the nearest road is the soi', () => {
    const pl = plot(60, 45), c = rankFrontage(pl, R);
    expect(roadName(c[0].road.props)).toMatch(/Soi Sukhumvit 59/);
    const a = autoFrontage(pl, c, R)!;
    expect(a.reason).toBe('corner');
    expect(roadName(c.find((x) => x.edge === a.edge)!.road.props)).toBe('Sukhumvit Road');
    expect(a.narrow?.W).toBe(6);
  });
  it('no corner relief when the plot runs more than 60 m along the narrower road', () => {
    const pl = plot(75, 45), c = rankFrontage(pl, R), a = autoFrontage(pl, c, R)!;
    expect(a.reason).toBe('nearest');
    expect(a.edge).toBe(c[0].edge);
  });
  it('a plain soi plot keeps the nearest road; a one-way road without a twin keeps its one-carriageway estimate', () => {
    const f = new LocalFrame([100.5785, 13.7242]);
    const local = DEFAULT_PLOT.map((p) => f.toLocal(p)), RR = projectRoads(roads, f), c = rankFrontage(local, RR);
    expect(autoFrontage(local, c, RR)).toEqual({ edge: 0, reason: 'nearest' });
    const lone = { props: { id: 'x', highway: 'secondary', lanes: '2', oneway: 'yes', name: 'Nowhere' }, pts: [[0, 0], [100, 0]] as Vec2[], bbox: [0, 0, 100, 0] as [number, number, number, number] };
    expect(estimateFrontWidth(lone, [lone], [50, 10]).W).toBe(estimateRoadWidth(lone.props).W);
  });
});
