// Regressions from the second break-it pass (2026-12-05): each case is the tester's own repro.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { centroid, isSelfIntersecting } from './polygon';
import { parseGeoJSON, parseKML, validatePlot } from './importPlot';
import { checkZone } from '../data/site';
import type { LngLat } from './projection';

const zoning = JSON.parse(readFileSync(join(__dirname, '..', '..', 'public', 'data', 'bkk-zoning-2556.geojson'), 'utf8')).features;
const ring = (s: string) => s.split(';').map((p) => p.split(',').map(Number) as LngLat);

describe('zone of small plots (centroid on raw lng/lat lost precision)', () => {
  it('a 121 m² plot fully inside ย.10 is ย.10', () => {
    const z = checkZone(ring('100.57213,13.72669;100.5721855,13.72669;100.5721855,13.7268709;100.57213,13.7268709'), zoning);
    expect(z.zone).toBe('ย.10');
  });
  it('a 402 m² plot fully inside ย.9 is ย.9', () => {
    expect(checkZone(ring('100.57603,13.72339;100.576215,13.72339;100.576215,13.7235709;100.57603,13.7235709'), zoning).zone).toBe('ย.9');
  });
  it('the centroid of a 5 × 5 m square in lng/lat is its centre to within a centimetre', () => {
    const d = 0.000045; // about 5 m
    const c = centroid([[100.57, 13.72], [100.57 + d, 13.72], [100.57 + d, 13.72 + d], [100.57, 13.72 + d]]);
    expect(Math.abs(c[0] - (100.57 + d / 2)) * 108000).toBeLessThan(0.01);
    expect(Math.abs(c[1] - (13.72 + d / 2)) * 110500).toBeLessThan(0.01);
  });
});

describe('plot shapes', () => {
  it('a pinched ("hourglass") plot touching itself at one corner is rejected; a repeated corner is not a pinch', () => {
    const hour = ring('100.5793140,13.7285495;100.5796841,13.7285373;100.5794912,13.7283187;100.5796684,13.7280879;100.5792983,13.7281001;100.5794912,13.7283187');
    expect(isSelfIntersecting(hour)).toBe(true);
    expect(validatePlot(hour).error).toMatch(/cross/);
    expect(isSelfIntersecting([[0, 0], [10, 0], [10, 0], [10, 10], [0, 10]])).toBe(false);
  });
  it('a corner that is not a number is reported, not silently dropped', () => {
    const r = validatePlot([[100.5795, 13.7279], [100.5799, 13.7279], [100.5799, NaN], [100.5795, 13.7283]] as LngLat[]);
    expect(r.notes.join(' ')).toMatch(/dropped 1 corner/);
  });
});

describe('malformed GeoJSON gives a message, never an exception', () => {
  for (const t of ['{"type":"MultiPolygon","coordinates":[[]]}', '{"type":"FeatureCollection","features":[null]}', '{"type":"FeatureCollection","features":{}}',
    '{"type":"Polygon","coordinates":"abc"}', '{"type":"Polygon","coordinates":["abc"]}', 'null', '3']) {
    it(t, () => {
      const r = parseGeoJSON(t);
      expect(r.ring).toBeNull();
      expect(r.error).toBeTruthy();
    });
  }
  it('KML holes are reported like GeoJSON ones', () => {
    const k = '<kml><Polygon><outerBoundaryIs><LinearRing><coordinates>100.5795,13.7279 100.5799,13.7279 100.5799,13.7283 100.5795,13.7283 100.5795,13.7279</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>100.5796,13.728 100.5797,13.728 100.5797,13.7281 100.5796,13.728</coordinates></LinearRing></innerBoundaryIs></Polygon></kml>';
    expect(parseKML(k).notes.join(' ')).toMatch(/1 hole\(s\) ignored/);
  });
});
