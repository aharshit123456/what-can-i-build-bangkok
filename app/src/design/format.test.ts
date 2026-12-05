import { describe, expect, it } from 'vitest';
import { designFileName, polygonsOverlap, validateDesignFile, type DesignFile } from './format';

type P = [number, number];
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Podium (4 × 3 m parking) with a tower on top, in drawing metres. */
const valid = (): Record<string, unknown> & { bands: Record<string, unknown>[] } => ({
  format: 'bkk-design', version: 1, name: 'Podium and tower', source: 'agent:test',
  crs: 'local', anchor: { lng: 100.5793, lat: 13.7283, rotationDeg: 0 }, plot: rect(-5, -5, 45, 35),
  use: 'condo', unitSize: 45, basementParking: 'auto',
  bands: [
    { name: 'Podium', outline: rect(0, 0, 40, 30), holes: [], z0: 0, floors: 4, floorHeight: 3, use: 'parking' },
    { name: 'Tower', outline: rect(5, 5, 25, 25), z0: 12, floors: 18, floorHeight: 3.1, use: 'residential' },
  ],
});
const errorsOf = (j: unknown) => { const r = validateDesignFile(j); return r.ok ? [] : r.errors; };
const withBand = (i: number, patch: Record<string, unknown>) => { const j = valid(); j.bands[i] = { ...j.bands[i], ...patch }; return j; };
const bandsOnly = (...bands: Record<string, unknown>[]) => ({ ...valid(), bands });
const band = (name: string, outline: P[], z0 = 0, floors = 4, extra: Record<string, unknown> = {}) => ({ name, outline, z0, floors, floorHeight: 3, use: 'residential', ...extra });

describe('validateDesignFile', () => {
  it('accepts a two-band podium + tower file', () => {
    const r = validateDesignFile(valid());
    expect(r.ok).toBe(true);
    const f = (r as { file: DesignFile }).file;
    expect(f.bands.map((b) => b.name)).toEqual(['Podium', 'Tower']);
    expect(f.anchor).toEqual({ lng: 100.5793, lat: 13.7283, rotationDeg: 0 });
    expect(f.bands[0].holes).toEqual([]);
    expect(f.bands[1].holes).toBeUndefined();
  });

  it('drops a duplicated closing point and repeated points', () => {
    const r = validateDesignFile(withBand(0, { outline: [[0, 0], [40, 0], [40, 0], [40, 30], [0, 30], [0, 0]] }));
    expect(r.ok && r.file.bands[0].outline).toEqual(rect(0, 0, 40, 30));
  });

  it('defaults a missing basementParking to "auto" and accepts 0', () => {
    const j = valid(); delete j.basementParking;
    expect(validateDesignFile(j).ok && (validateDesignFile(j) as { file: DesignFile }).file.basementParking).toBe('auto');
    expect(validateDesignFile({ ...valid(), basementParking: 0 }).ok).toBe(true);
  });

  const cases: [string, unknown, string][] = [
    ['not an object', [1, 2], 'not a JSON object'],
    ['wrong format', { ...valid(), format: 'geojson' }, 'format: expected "bkk-design"'],
    ['wrong version', { ...valid(), version: 2 }, 'version: expected 1'],
    ['no bands', { ...valid(), bands: [] }, 'need at least one band'],
    ['missing name', { ...valid(), name: '' }, 'name: expected a non-empty string'],
    ['unknown crs', { ...valid(), crs: 'EPSG:3857' }, 'crs: expected one of'],
    ['local without anchor', { ...valid(), anchor: null }, 'anchor: required when crs is "local"'],
    ['anchor with a geographic crs', { ...valid(), crs: 'EPSG:4326', plot: null, bands: [band('A', rect(100.579, 13.728, 100.5791, 13.7281))] }, 'anchor: must be null'],
    ['metres labelled EPSG:4326', { ...valid(), crs: 'EPSG:4326', anchor: null, plot: rect(0, 0, 400, 300) }, 'not [lng, lat] in degrees'],
    ['drawing metres labelled UTM', { ...valid(), crs: 'EPSG:32647', anchor: null }, 'not a UTM 47N'],
    ['unknown building use', { ...valid(), use: 'castle' }, 'use: expected one of condo'],
    ['unit size too small', { ...valid(), unitSize: 5 }, 'unitSize: expected 10–1000'],
    ['unit size too big', { ...valid(), unitSize: 1001 }, 'unitSize'],
    ['negative basement stalls', { ...valid(), basementParking: -1 }, 'basementParking'],
    ['fractional basement stalls', { ...valid(), basementParking: 2.5 }, 'basementParking'],
    ['basementParking text', { ...valid(), basementParking: 'lots' }, 'basementParking'],
    ['unknown band use', withBand(1, { use: 'garage' }), 'bands[1] "Tower": use: expected one of residential, parking, retail'],
    ['band without name', withBand(1, { name: undefined }), 'bands[1]: name'],
    ['negative z0', withBand(0, { z0: -1 }), 'bands[0] "Podium": z0'],
    ['zero floors', withBand(0, { floors: 0 }), 'bands[0] "Podium": floors: expected a whole number 1–150'],
    ['151 floors', withBand(1, { floors: 151 }), 'bands[1] "Tower": floors'],
    ['fractional floors', withBand(0, { floors: 2.5 }), 'floors: expected a whole number'],
    ['floor height too low', withBand(0, { floorHeight: 2.3 }), 'floorHeight: expected 2.4–8 m'],
    ['floor height too high', withBand(0, { floorHeight: 8.1 }), 'floorHeight'],
    ['bad point', withBand(1, { outline: [[5, 5], [25, 'x'], [25, 25], [5, 25]] }), 'bands[1] "Tower": outline[1]: expected [x, y]'],
    ['three-number point', withBand(1, { outline: [[5, 5, 0], [25, 5], [25, 25]] }), 'outline[0]'],
    ['two points', withBand(0, { outline: [[0, 0], [10, 0]] }), 'bands[0] "Podium": outline: needs at least 3 distinct points, got 2'],
    ['only 2 distinct points', withBand(0, { outline: [[0, 0], [0, 0], [10, 0], [0, 0]] }), 'needs at least 3 distinct points'],
    ['collinear points', withBand(0, { outline: [[0, 0], [10, 0], [20, 0]] }), 'encloses no area'],
    ['bow tie', withBand(1, { outline: [[5, 5], [25, 25], [25, 5], [5, 25]] }), 'bands[1] "Tower": outline: edges 0→1 and 2→3 cross each other'],
    ['too many vertices', withBand(0, { outline: Array.from({ length: 121 }, (_, i) => [20 + 10 * Math.cos((i / 121) * 2 * Math.PI), 15 + 10 * Math.sin((i / 121) * 2 * Math.PI)]) }), '121 points; the limit is 120'],
    ['hole outside the outline', withBand(0, { holes: [rect(30, 10, 50, 20)] }), 'bands[0] "Podium": holes[0]: reaches outside the outline'],
    ['overlapping holes', withBand(0, { holes: [rect(2, 2, 10, 10), rect(8, 8, 12, 12)] }), 'holes[1]: overlaps holes[0]'],
    ['self-crossing plot', { ...valid(), plot: [[0, 0], [10, 10], [10, 0], [0, 10]] }, 'plot: edges'],
    ['too many floors in total', bandsOnly(band('Low', rect(0, 0, 10, 10), 0, 150), band('High', rect(0, 0, 10, 10), 450, 60)), '210 floors in total; the limit is 200'],
  ];
  it.each(cases)('rejects %s', (_, json, msg) => {
    const errs = errorsOf(json);
    expect(errs.length).toBeGreaterThan(0);
    expect(errs.join('\n')).toContain(msg);
  });
});

describe('3D overlap between bands', () => {
  const sq = rect(0, 0, 20, 20);
  it('rejects overlapping outlines at the same height, naming both bands', () => {
    const errs = errorsOf(bandsOnly(band('A', sq), band('B', rect(10, 10, 30, 30))));
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain('bands[0] "A"');
    expect(errs[0]).toContain('bands[1] "B"');
    expect(errs[0]).toContain('overlap');
  });
  it('rejects partially overlapping z ranges', () => {
    expect(errorsOf(bandsOnly(band('A', sq, 0, 4), band('B', sq, 10, 4)))[0]).toContain('z 10.00–12.00 m');
  });
  it('rejects a band inside another (no edges cross)', () => {
    expect(errorsOf(bandsOnly(band('Big', sq), band('Small', rect(5, 5, 10, 10))))).toHaveLength(1);
  });
  it('rejects a plus-sign crossing (no vertex inside the other)', () => {
    expect(errorsOf(bandsOnly(band('H', rect(0, 8, 20, 12)), band('V', rect(8, 0, 12, 20))))).toHaveLength(1);
  });
  it('rejects identical outlines', () => {
    expect(errorsOf(bandsOnly(band('A', sq), band('B', [...sq].reverse())))).toHaveLength(1);
  });
  it('allows stacked bands with overlapping outlines and touching z ranges', () => {
    expect(errorsOf(bandsOnly(band('Base', sq, 0, 3), { ...band('Top', sq, 9.3, 5), floorHeight: 3.1 }, band('Roof', sq, 24.8, 1)))).toEqual([]);
    expect(errorsOf(bandsOnly({ ...band('Base', sq, 0, 3), floorHeight: 3.1 }, band('Top', sq, 9.3, 5)))).toEqual([]);
  });
  it('allows a gap between bands (stilts)', () => {
    expect(errorsOf(bandsOnly(band('Base', sq, 0, 1), band('Top', sq, 10, 5)))).toEqual([]);
  });
  it('allows outlines that only touch along an edge or at a corner', () => {
    expect(errorsOf(bandsOnly(band('A', sq), band('B', rect(20, 0, 40, 20)), band('C', rect(20, 20, 30, 30))))).toEqual([]);
    expect(errorsOf(bandsOnly(band('A', sq), band('B', rect(20, 5, 30, 10))))).toEqual([]);
  });
  it('allows a band in the notch of an L (bounding boxes overlap)', () => {
    const L: P[] = [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]];
    expect(errorsOf(bandsOnly(band('L', L), band('Notch', rect(10, 10, 20, 20))))).toEqual([]);
    expect(errorsOf(bandsOnly(band('L', L), band('Notch', rect(9, 10, 20, 20))))).toHaveLength(1);
  });
  it('allows a band inside another band\'s courtyard', () => {
    const ring = band('Ring', rect(0, 0, 30, 30), 0, 4, { holes: [rect(10, 10, 20, 20)] });
    expect(errorsOf(bandsOnly(ring, band('Pavilion', rect(12, 12, 18, 18))))).toEqual([]);
    expect(errorsOf(bandsOnly(ring, band('Too big', rect(8, 12, 18, 18))))).toHaveLength(1);
  });
  it('works in lng/lat', () => {
    const a = rect(100.579, 13.728, 100.5792, 13.7282), b = rect(100.5792, 13.728, 100.5794, 13.7282), c = rect(100.5791, 13.728, 100.5793, 13.7282);
    const geo = (...bands: Record<string, unknown>[]) => ({ ...valid(), crs: 'EPSG:4326', anchor: null, plot: null, bands });
    expect(errorsOf(geo(band('A', a), band('B', b)))).toEqual([]);
    expect(errorsOf(geo(band('A', a), band('C', c)))).toHaveLength(1);
  });
});

describe('polygonsOverlap', () => {
  it('handles concave shapes', () => {
    const U: P[] = [[0, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]];
    expect(polygonsOverlap([U], [rect(11, 11, 19, 40)])).toBe(false);
    expect(polygonsOverlap([U], [rect(5, 11, 19, 40)])).toBe(true);
  });
});

describe('designFileName', () => {
  it('slugifies the name', () => {
    expect(designFileName('Twin bars, 7 storeys')).toBe('twin-bars-7-storeys.bkk-design.json');
    expect(designFileName('  ---  ')).toBe('design.bkk-design.json');
    expect(designFileName('อาคาร A')).toBe('อาคาร-a.bkk-design.json');
  });
});

describe('limits that keep validation fast (break-it 2026-12-05: a 200-band file froze the tab)', () => {
  it('more than 60 bands is refused, quickly', () => {
    const bands = Array.from({ length: 200 }, (_, i) => band(`b${i}`, rect(i * 11, 0, i * 11 + 10, 10), 0, 1));
    const t = performance.now();
    expect(errorsOf(bandsOnly(...bands))).toContain('bands: 200 bands; the limit is 60');
    expect(performance.now() - t).toBeLessThan(500);
  });
  it('60 side-by-side 120-point bands validate in well under a second (box prefilter)', () => {
    const circ = (cx: number): P[] => Array.from({ length: 120 }, (_, k) => [cx + 5 * Math.cos((k / 120) * 2 * Math.PI), 5 * Math.sin((k / 120) * 2 * Math.PI)] as P);
    const t = performance.now();
    expect(validateDesignFile(bandsOnly(...Array.from({ length: 60 }, (_, i) => band(`b${i}`, circ(i * 11), 0, 1)))).ok).toBe(true);
    expect(performance.now() - t).toBeLessThan(1500);
  });
  it('a long name is cut to 120 characters', () => {
    const r = validateDesignFile({ ...valid(), name: 'x'.repeat(3000) });
    expect(r.ok && r.file.name.length).toBe(120);
  });
});
