import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LocalFrame } from '../geo/projection';
import { buildingHeight, checkZone, estimateRoadWidth, projectRoads, rankFrontage, roadName } from './site';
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
