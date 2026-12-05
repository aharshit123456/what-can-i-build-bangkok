// Design files round-trip: every preset exports to a valid .bkk-design.json that checks to the same result.
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { DEFAULT_OPTIONS } from '../engine/types';
import { LocalFrame, type LngLat } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { runPresets, bandsFromFloors } from './presets';
import { toBandSpecs } from './bands';
import { fromLocalBands } from './convert';
import { validateDesignFile } from './format';
import { evaluateFile, plotHashOf, loadAll, saveAll, nextId, MINE_KEY, trashDesign, untrashDesign, deleteForever, emptyBin, purgeBin, inBin, nearbyDesigns, refileDesign, parsePlotHash, type MyDesign } from './mine';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
beforeAll(async () => { await initGeometry(); });

describe('design files', () => {
  for (const W of [6, 12]) {
    it(`W = ${W}: every built preset exports, validates and re-checks to the same numbers`, () => {
      const site = computeSite({ plot, frontEdge: 0, roadWidth: W, options: DEFAULT_OPTIONS });
      for (const r of runPresets(site, DEFAULT_DESIGN_PARAMS)) {
        if (!r.design?.floors.length) continue;
        const d = r.design;
        const file = fromLocalBands(toBandSpecs(bandsFromFloors(d.floors, (f) => f.band ?? f.use)), plot, frame, { name: r.name, source: `preset:${r.id}`, basementParking: d.basementSpec });
        const v = validateDesignFile(JSON.parse(JSON.stringify(file)));
        expect(v.ok, `${r.id}: ${v.ok ? '' : v.errors.slice(0, 3).join(' | ')}`).toBe(true);
        if (!v.ok) continue;
        const back = evaluateFile(site, frame, r.id, v.file, DEFAULT_DESIGN_PARAMS.unitSize).d;
        expect(back.floors.length, r.id).toBe(d.floors.length);
        expect(back.totalFloorArea, r.id).toBeCloseTo(d.totalFloorArea, -1); // lng/lat to 9 decimals ≈ 0.1 mm
        expect(back.regime, r.id).toBe(d.regime);
        const statuses = (x: typeof d) => Object.fromEntries(x.checklist.map((c) => [c.id, c.status]));
        const sb = statuses(back), sd = statuses(d);
        expect(Object.keys(sd).filter((k) => sb[k] !== sd[k]).map((k) => `${k}: ${sd[k]} → ${sb[k]} (${d.checklist.find((c) => c.id === k)?.actual} → ${back.checklist.find((c) => c.id === k)?.actual})`), r.id).toEqual([]);
      }
    });
  }
});

describe('my designs store', () => {
  it('plot key ignores vertex order and the closing point, but not a different plot', () => {
    const p = DEFAULT_PLOT as LngLat[];
    expect(plotHashOf([...p.slice(2), ...p.slice(0, 2)])).toBe(plotHashOf(p));
    expect(plotHashOf([...p, p[0]])).toBe(plotHashOf(p));
    expect(plotHashOf(p.map(([x, y]) => [x + 0.001, y] as LngLat))).not.toBe(plotHashOf(p));
  });
  it('survives corrupt storage and drops invalid entries', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    mem.set(MINE_KEY, '{not json');
    expect(loadAll(st)).toEqual([]);
    mem.set(MINE_KEY, JSON.stringify([{ id: 'my-1', plot: 'x', file: { format: 'nope' } }]));
    expect(loadAll(st)).toEqual([]);
    const file = { format: 'bkk-design', version: 1, name: 'x', source: 'editor', crs: 'EPSG:4326', anchor: null, plot: null, basementParking: 'auto',
      bands: [{ name: 'a', outline: [[100.5785, 13.7242], [100.5786, 13.7242], [100.5786, 13.7243]], z0: 0, floors: 2, floorHeight: 3, use: 'residential' }] };
    expect(saveAll([{ id: 'my-1', plot: 'x', file: file as never, added: '' }], st)).toBe(true);
    expect(loadAll(st).map((d) => d.id)).toEqual(['my-1']);
    expect(nextId(loadAll(st))).toBe('my-2');
  });
});

describe('the bin', () => {
  const file = { format: 'bkk-design', version: 1, name: 'x', source: 'editor', crs: 'EPSG:4326', anchor: null, plot: null, basementParking: 'auto',
    bands: [{ name: 'a', outline: [[100.5785, 13.7242], [100.5786, 13.7242], [100.5786, 13.7243]], z0: 0, floors: 2, floorHeight: 3, use: 'residential' }] } as never;
  const mk = (id: string, plot = 'p'): MyDesign => ({ id, plot, file, added: '2026-12-01T00:00:00Z' });
  const t0 = new Date('2026-12-05T12:00:00Z');

  it('trash, untrash, delete forever, empty bin', () => {
    let all = [mk('my-1'), mk('my-2'), mk('my-3')];
    all = trashDesign(all, 'my-2', t0);
    expect(all.filter(inBin).map((d) => d.id)).toEqual(['my-2']);
    expect(all[1].deletedAt).toBe(t0.toISOString());
    expect(trashDesign(all, 'my-2', new Date())[1].deletedAt).toBe(t0.toISOString()); // a second delete keeps the first time
    const back = untrashDesign(all, 'my-2');
    expect(back[1]).toEqual(mk('my-2'));
    expect('deletedAt' in back[1]).toBe(false);
    expect(deleteForever(all, 'my-1')).toEqual(all); // not in the bin: kept
    expect(deleteForever(all, 'my-2').map((d) => d.id)).toEqual(['my-1', 'my-3']);
    all = trashDesign(all, 'my-3', t0);
    expect(emptyBin(all).map((d) => d.id)).toEqual(['my-1']);
    // the id of a design in the bin stays taken, so a restore never clashes
    expect(nextId(all)).toBe('my-4');
  });

  it('purges after 30 days', () => {
    const all = [trashDesign([mk('my-1')], 'my-1', new Date('2026-11-01T00:00:00Z'))[0], trashDesign([mk('my-2')], 'my-2', new Date('2026-11-20T00:00:00Z'))[0], mk('my-3')];
    expect(purgeBin(all, t0).map((d) => d.id)).toEqual(['my-2', 'my-3']);
    const kept = [mk('my-3')];
    expect(purgeBin(kept, t0)).toBe(kept);
  });

  it('old data without deletedAt loads unchanged and is not in the bin', () => {
    const mem = new Map<string, string>([[MINE_KEY, JSON.stringify([mk('my-1')])]]);
    const st = { getItem: (k: string) => mem.get(k) ?? null };
    const all = loadAll(st);
    expect(all).toEqual([mk('my-1')]);
    expect(all.filter(inBin)).toEqual([]);
  });
});

describe('designs for an earlier shape of the plot (spec §10.2)', () => {
  const file = { format: 'bkk-design', version: 1, name: 'x', source: 'editor', crs: 'EPSG:4326', anchor: null, plot: null, basementParking: 'auto',
    bands: [{ name: 'a', outline: [[100.5785, 13.7242], [100.5786, 13.7242], [100.5786, 13.7243]], z0: 0, floors: 2, floorHeight: 3, use: 'residential' }] } as never;
  const p = DEFAULT_PLOT as LngLat[];
  const here = plotHashOf(p);
  // the plot shifted north by `m` metres (110 540 m per degree of latitude)
  const moved = (m: number) => plotHashOf(p.map(([x, y]) => [x, y + m / 110540] as LngLat));
  const mk = (id: string, plot: string, extra: Partial<MyDesign> = {}): MyDesign => ({ id, plot, file, added: '2026-12-01T00:00:00Z', ...extra });

  it('parses a hash back', () => {
    const h = parsePlotHash(here)!;
    expect(h.lng).toBeCloseTo(100.5785, 2);
    expect(h.lat).toBeCloseTo(13.7242, 2);
    expect(h.area).toBeGreaterThan(0);
    expect(parsePlotHash('none')).toBeNull();
    expect(parsePlotHash('x')).toBeNull();
  });

  it('finds a design 25 m away, leaves out one 200 m away, skips the bin and the current plot', () => {
    const all = [
      mk('my-1', moved(25)),
      mk('my-2', moved(200)),
      mk('my-3', moved(25), { deletedAt: '2026-12-02T00:00:00Z' }),
      mk('my-4', here),
      mk('my-5', 'none'),
    ];
    expect(moved(25)).not.toBe(here);
    expect(nearbyDesigns(all, here).map((d) => d.id)).toEqual(['my-1']);
    expect(nearbyDesigns(all, here, 300).map((d) => d.id)).toEqual(['my-1', 'my-2']);
    expect(nearbyDesigns(all, 'none')).toEqual([]);
  });

  it('refileDesign changes only plot', () => {
    const all = [mk('my-1', moved(25)), mk('my-2', moved(25))];
    const out = refileDesign(all, 'my-1', here);
    expect(out[0]).toEqual({ ...all[0], plot: here });
    expect(out[0].file).toBe(all[0].file);
    expect(out[1]).toBe(all[1]);
    expect(nearbyDesigns(out, here).map((d) => d.id)).toEqual(['my-2']);
  });
});
