import { describe, expect, it } from 'vitest';
import { fromUtm, toUtm, utm47ToLngLat, WGS84 } from './utm';
import { parseCoordinates, parseGeoJSON, parseKML, parsePlotFile } from './importPlot';
import { DEFAULT_PLOT } from '../defaultPlot';

const ll = DEFAULT_PLOT; // [lng, lat], ≈ 40 × 50 m on Soi Thong Lo 5
const close = (a: number[], b: number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) < tol);

describe('UTM 47N', () => {
  it('central meridian on the equator is (500000, 0)', () => {
    const [E, N] = toUtm(0, 99);
    expect(E).toBeCloseTo(500000, 3);
    expect(N).toBeCloseTo(0, 3);
  });
  it('round-trips a Bangkok point to < 1 mm', () => {
    const [E, N] = toUtm(13.7283, 100.5795);
    expect(E).toBeGreaterThan(600000); expect(E).toBeLessThan(720000);
    expect(N).toBeGreaterThan(1_480_000); expect(N).toBeLessThan(1_560_000);
    const [lat, lng] = fromUtm(E, N, 47, WGS84);
    expect(Math.abs(lat - 13.7283) * 111000).toBeLessThan(0.001);
    expect(Math.abs(lng - 100.5795) * 108000).toBeLessThan(0.001);
  });
  it('Indian 1975 coordinates land a few hundred metres from the same numbers read as WGS 84', () => {
    const [E, N] = toUtm(13.7283, 100.5795);
    const a = utm47ToLngLat(E, N, 'WGS84'), b = utm47ToLngLat(E, N, 'Indian1975');
    const d = Math.hypot((a[0] - b[0]) * 108000, (a[1] - b[1]) * 110600);
    expect(d).toBeGreaterThan(200); expect(d).toBeLessThan(600);
  });
});

describe('paste coordinates', () => {
  it('lat,lng lines (and lng,lat) give the same plot', () => {
    const a = parseCoordinates(ll.map(([x, y]) => `${y}, ${x}`).join('\n'));
    const b = parseCoordinates(ll.map(([x, y]) => `${x} ${y}`).join('\n'));
    expect(a.error).toBeNull(); expect(b.error).toBeNull();
    expect(close(a.ring!.flat(), ll.flat(), 1e-9)).toBe(true);
    expect(close(b.ring!.flat(), ll.flat(), 1e-9)).toBe(true);
  });
  it('UTM with point numbers, a header, N/E order and a closing point', () => {
    const rows = ll.map(([x, y], i) => { const [E, N] = toUtm(y, x); return `P${i + 1}\t${N.toFixed(3)}\t${E.toFixed(3)}`; });
    const r = parseCoordinates(['Point\tNorthing\tEasting', ...rows, rows[0]].join('\n'));
    expect(r.error).toBeNull();
    expect(r.ring!.length).toBe(4);
    expect(close(r.ring!.flat(), ll.flat(), 1e-7)).toBe(true);
    expect(r.notes.join(' ')).toMatch(/UTM zone 47N/);
  });
  it('rejects crossing edges, too few points, out-of-Bangkok and DMS', () => {
    const [p0, p1, p2, p3] = ll;
    expect(parseCoordinates([p0, p2, p1, p3].map(([x, y]) => `${y},${x}`).join('\n')).error).toMatch(/cross/);
    expect(parseCoordinates('13.72,100.57\n13.73,100.58').error).toMatch(/at least 3/);
    expect(parseCoordinates('18.79,98.98\n18.80,98.98\n18.80,98.99').error).toBeTruthy();
    expect(parseCoordinates(`13°43'41"N 100°34'46"E`).error).toMatch(/degrees-minutes-seconds/);
  });
});

describe('files', () => {
  it('GeoJSON FeatureCollection, largest polygon', () => {
    const small = ll.map(([x, y]) => [x + (x - ll[0][0]) * -0.5, y + (y - ll[0][1]) * -0.5]);
    const fc = { type: 'FeatureCollection', features: [
      { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...small, small[0]]] } },
      { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ll, ll[0]]] } },
    ] };
    const r = parseGeoJSON(JSON.stringify(fc));
    expect(r.error).toBeNull();
    expect(close(r.ring!.flat(), ll.flat(), 1e-9)).toBe(true);
    expect(r.notes.join(' ')).toMatch(/largest/);
  });
  it('GeoJSON in EPSG:32647 metres', () => {
    const g = { type: 'Polygon', crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::32647' } }, coordinates: [ll.map(([x, y]) => { const [E, N] = toUtm(y, x); return [E, N]; })] };
    const r = parseGeoJSON(JSON.stringify(g));
    expect(r.error).toBeNull();
    expect(close(r.ring!.flat(), ll.flat(), 1e-7)).toBe(true);
  });
  it('Google Earth KML', () => {
    const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>plot</name><Polygon><outerBoundaryIs><LinearRing><coordinates>
      ${[...ll, ll[0]].map(([x, y]) => `${x},${y},0`).join(' ')}
    </coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
    const r = parsePlotFile('plot.kml', kml);
    expect(r.error).toBeNull();
    expect(r.ring!.length).toBe(4);
  });
  it('lines, points, KMZ and junk are refused with a reason', () => {
    expect(parseGeoJSON('{"type":"LineString","coordinates":[[100.5,13.7],[100.6,13.7]]}').error).toMatch(/no Polygon/);
    expect(parsePlotFile('plot.kmz', 'PK...').error).toMatch(/zipped/);
    expect(parseGeoJSON('{oops').error).toMatch(/JSON/);
    expect(parsePlotFile('plot.dwg', '...').error).toMatch(/unsupported/);
  });
});
