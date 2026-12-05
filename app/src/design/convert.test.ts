import { describe, expect, it } from 'vitest';
import { LocalFrame, type Vec2 } from '../geo/projection';
import { signedArea } from '../geo/polygon';
import { fromLocalBands, lngLatToUtm47, toLocalBands } from './convert';
import { validateDesignFile, type BandSpec, type DesignFile } from './format';

const frame = new LocalFrame([100.5785, 13.7242]); // the app's ORIGIN
const rect = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const near = (a: Vec2[], b: Vec2[], tol = 0.01) => {
  expect(a).toHaveLength(b.length);
  a.forEach((p, i) => expect(Math.hypot(p[0] - b[i][0], p[1] - b[i][1])).toBeLessThan(tol));
};

// Near the default plot (Soi Thong Lo 5), ≈ 470 m north and 90 m east of the frame origin.
const bands: BandSpec[] = [
  { name: 'Podium', outline: rect(80, 440, 120, 480), holes: [rect(95, 455, 105, 465)], z0: 0, floors: 4, floorHeight: 3, use: 'parking' },
  { name: 'Tower', outline: rect(85, 445, 110, 470), z0: 12, floors: 20, floorHeight: 3.1, use: 'residential' },
];
const plot = rect(75, 435, 125, 485);
const meta = { name: 'Round trip', source: 'editor', use: 'condo' as const, unitSize: 45, basementParking: 'auto' as const };

/** Re-express a 4326 file's coordinates in another crs. */
const reproject = (f: DesignFile, crs: DesignFile['crs'], map: (p: Vec2) => Vec2): DesignFile => ({
  ...f, crs,
  plot: f.plot && f.plot.map(map),
  bands: f.bands.map((b) => ({ ...b, outline: b.outline.map(map), holes: b.holes?.map((h) => h.map(map)) })),
});

describe('fromLocalBands', () => {
  const file = fromLocalBands(bands, plot, frame, meta);
  it('writes a valid EPSG:4326 file with 7-decimal lng/lat and the plot', () => {
    expect(file.crs).toBe('EPSG:4326');
    expect(file.anchor).toBeNull();
    expect(file.use).toBe('condo');
    expect(file.plot).toHaveLength(4);
    for (const [lng, lat] of file.bands[0].outline) {
      expect(lng).toBeCloseTo(100.579, 2);
      expect(lat).toBeCloseTo(13.7285, 2);
      expect(Math.round(lng * 1e7) / 1e7).toBe(lng);
    }
    expect(validateDesignFile(JSON.parse(JSON.stringify(file)))).toMatchObject({ ok: true });
  });
  it('omits empty holes', () => {
    expect(file.bands[1].holes).toBeUndefined();
    expect(file.bands[0].holes).toHaveLength(1);
  });
});

describe('round trips (within 1 cm)', () => {
  const file = fromLocalBands(bands, plot, frame, meta);
  const check = (f: DesignFile) => {
    const back = toLocalBands(f, frame);
    near(back.plot!, plot);
    back.bands.forEach((b, i) => {
      near(b.outline, bands[i].outline);
      (bands[i].holes ?? []).forEach((h, k) => near(b.holes![k], h));
      expect(b.z0).toBe(bands[i].z0);
      expect(b.floors).toBe(bands[i].floors);
    });
  };
  it('local → EPSG:4326 → local', () => check(file));
  it('local → EPSG:32647 (UTM 47N, WGS 84) → local', () => {
    const f = reproject(file, 'EPSG:32647', (p) => lngLatToUtm47(p, 'WGS84'));
    expect(f.bands[0].outline[0][0]).toBeGreaterThan(600_000);
    expect(validateDesignFile(f).ok).toBe(true);
    check(f);
  });
  it('local → EPSG:24047 (UTM 47N, Indian 1975) → local', () => {
    const f = reproject(file, 'EPSG:24047', (p) => lngLatToUtm47(p, 'Indian1975'));
    const w = lngLatToUtm47(file.bands[0].outline[0], 'WGS84'), i = f.bands[0].outline[0];
    expect(Math.hypot(w[0] - i[0], w[1] - i[1])).toBeGreaterThan(100); // the datums really differ
    expect(validateDesignFile(f).ok).toBe(true);
    check(f);
  });
});

describe('local crs', () => {
  const anchorAt = (x: number, y: number, rotationDeg: number) => { const [lng, lat] = frame.toLngLat([x, y]); return { lng, lat, rotationDeg }; };
  const localFile = (rotationDeg: number, outline: Vec2[]): DesignFile => ({
    format: 'bkk-design', version: 1, name: 'Drawing', source: 'import:dxf', crs: 'local', anchor: anchorAt(50, 60, rotationDeg),
    plot: null, basementParking: 'auto', bands: [{ name: 'A', outline, z0: 0, floors: 2, floorHeight: 3, use: 'residential' }],
  });
  it('places the drawing origin at the anchor', () => {
    near(toLocalBands(localFile(0, [[0, 0], [10, 0], [10, 5]]), frame).bands[0].outline, [[50, 60], [60, 60], [60, 65]]);
  });
  it('rotation 90° turns +x north', () => {
    near(toLocalBands(localFile(90, [[0, 0], [10, 0], [10, 5]]), frame).bands[0].outline, [[50, 60], [50, 70], [45, 70]]);
  });
  it('keeps ring orientation and drops a closing duplicate', () => {
    const cw: Vec2[] = [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]];
    const out = toLocalBands(localFile(30, cw), frame).bands[0].outline;
    expect(out).toHaveLength(4);
    expect(signedArea(out)).toBeLessThan(0);
    expect(signedArea(out)).toBeCloseTo(-100, 1);
  });
});
