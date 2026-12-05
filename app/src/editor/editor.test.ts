// Guided editor: state, band operations, undo, and every fix kind on real designs (design-library spec §5, §8).
import { beforeAll, describe, expect, it } from 'vitest';
import { initGeometry } from '../engine/geometry';
import { computeSite } from '../engine/envelope';
import { DEFAULT_OPTIONS, type SiteResult } from '../engine/types';
import { DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { LocalFrame } from '../geo/projection';
import { DEFAULT_PLOT } from '../defaultPlot';
import { runPresets, type PresetResult } from '../design/presets';
import {
  addBandAbove, blankDesign, copyOutlineFromBelow, evaluateEdit, editDesignOf, insetBand, moveBand, removeBand,
  restack, updateBand, validOutline, withBands, HISTORY_CAP, type EditBand, type EditDesign,
} from './editorState';
import { push, redo, startHistory, undo } from '../history/history';
import { suggestFixes } from './fixes';

const frame = new LocalFrame([100.5785, 13.7242]);
const plot = DEFAULT_PLOT.map((p) => frame.toLocal(p));
let site12: SiteResult, site6: SiteResult, presets12: PresetResult[];
const status = (d: EditDesign, s: SiteResult, id: string) => evaluateEdit(s, d, false).checklist.find((r) => r.id === id)?.status;
const fromPreset = (id: string, list = presets12) => {
  const p = list.find((x) => x.id === id)!;
  return editDesignOf(p.name, `preset:${id}`, p.bands, DEFAULT_DESIGN_PARAMS.unitSize, p.design!.basementSpec ?? 'auto');
};
/** apply the first fix for `row` and return the new design */
const fixRow = (s: SiteResult, d: EditDesign, row: string) => {
  const f = suggestFixes(s, d, evaluateEdit(s, d, false)).find((x) => x.row === row);
  expect(f, `a fix for ${row}`).toBeTruthy();
  expect(f!.apply, `${row} fix is applicable`).toBeTruthy();
  return f!.apply!(d);
};

beforeAll(async () => {
  await initGeometry();
  site12 = computeSite({ plot, frontEdge: 0, roadWidth: 12, options: DEFAULT_OPTIONS });
  site6 = computeSite({ plot, frontEdge: 0, roadWidth: 6, options: DEFAULT_OPTIONS });
  presets12 = runPresets(site12, DEFAULT_DESIGN_PARAMS);
});

describe('editor state', () => {
  it('a preset opened in the editor checks exactly like the preset', () => {
    for (const p of presets12) {
      if (!p.design || !p.design.floors.length) continue;
      const d = evaluateEdit(site12, fromPreset(p.id), false);
      const a = Object.fromEntries(p.design.checklist.map((r) => [r.id, r.status]));
      const b = Object.fromEntries(d.checklist.map((r) => [r.id, r.status]));
      expect(b, p.id).toEqual(a);
      expect(d.countedGfa, p.id).toBeCloseTo(p.design.countedGfa, 0);
    }
  });

  it('auto bands stack on the band below; unlocked bands keep their z0', () => {
    const b = (z0: number, floors: number, auto: boolean): EditBand => ({ name: 'x', outline: [[0, 0], [10, 0], [10, 10]], z0, floors, floorHeight: 3, use: 'residential', auto });
    const r = restack([b(0, 2, false), b(99, 3, true), b(50, 1, false), b(0, 1, true)]);
    expect(r.map((x) => x.z0)).toEqual([0, 6, 50, 53]);
  });

  it('band list operations', () => {
    let d = blankDesign(site12, 3, 45);
    expect(d.bands).toHaveLength(1);
    expect(status(d, site12, 'G1')).toBe('pass');
    d = addBandAbove(d, 0);
    expect(d.bands[1].z0).toBeCloseTo(3);
    d = updateBand(d, 0, { floors: 4 });
    expect(d.bands[1].z0).toBeCloseTo(12); // restacked
    const inset = insetBand(d.bands[1], 3)!;
    d = updateBand(d, 1, { outline: inset.band.outline });
    d = copyOutlineFromBelow(d, 1);
    expect(d.bands[1].outline).toEqual(d.bands[0].outline);
    d = moveBand(d, 1, -1);
    expect(d.bands[0].floors).toBe(1);
    d = removeBand(d, 0);
    expect(d.bands).toHaveLength(1);
    expect(d.bands[0].z0).toBe(0);
  });

  it('rejects outlines that cross themselves', () => {
    expect(validOutline([[0, 0], [10, 10], [10, 0], [0, 10]])).toMatch(/crosses itself/);
    expect(validOutline([[0, 0], [10, 0], [10, 10], [0, 10]])).toBeNull();
  });

  it('undo / redo, capped', () => {
    const d0 = blankDesign(site12, 3, 45);
    let h = startHistory(d0, HISTORY_CAP);
    const d1 = updateBand(d0, 0, { floors: 2 });
    h = push(h, d1, 'Floors of Floors: 2');
    h = undo(h);
    expect(h.present.state).toBe(d0);
    h = redo(h);
    expect(h.present.state).toBe(d1);
    expect(h.present.label).toBe('Floors of Floors: 2');
    for (let k = 0; k < 80; k++) h = push(h, updateBand(h.present.state, 0, { floors: 3 + k }), 'floors', { now: k * 10_000 });
    expect(h.past.length).toBe(HISTORY_CAP);
  });
});

describe('fixes', () => {
  it('a band dragged outside the plot fails G1; "clip to the envelope" makes it pass', () => {
    let d = fromPreset('A');
    const b = d.bands.find((x) => x.z0 >= 0)!;
    const i = d.bands.indexOf(b);
    d = updateBand(d, i, { outline: b.outline.map(([x, y]) => [x + 25, y + 25] as [number, number]) });
    expect(status(d, site12, 'G1')).toBe('fail');
    const fixed = fixRow(site12, d, 'G1');
    expect(status(fixed, site12, 'G1')).toBe('pass');
    expect(status(fixed, site12, 'B1')).toBe('pass');
  });

  it('B2: a tower grown through the sky plane is trimmed back', () => {
    let d = fromPreset('tower-point');
    const i = d.bands.length - 1;
    d = updateBand(d, i, { floors: d.bands[i].floors + 25 });
    expect(status(d, site12, 'B2')).toBe('fail');
    const opts = suggestFixes(site12, d, evaluateEdit(site12, d, false)).filter((f) => f.row === 'B2');
    expect(opts.length).toBeGreaterThanOrEqual(1);
    for (const f of opts) expect(status(f.apply!(d), site12, 'B2')).toBe('pass');
  });

  it('Z1: over the FAR cap → remove top floors', () => {
    const d = fromPreset('mistake-over-far');
    expect(status(d, site12, 'Z1')).toBe('fail');
    const fixed = fixRow(site12, d, 'Z1');
    expect(status(fixed, site12, 'Z1')).toBe('pass');
    expect(evaluateEdit(site12, fixed, false).floors.length).toBeLessThan(evaluateEdit(site12, d, false).floors.length);
  });

  it('B6: no basement → set parking to auto', () => {
    const d = { ...fromPreset('A'), basementParking: 0 as const };
    expect(status(d, site12, 'B6')).toBe('fail');
    expect(status(fixRow(site12, d, 'B6'), site12, 'B6')).not.toBe('fail'); // 'auto' = sized to the requirement (info)
  });

  it('Z4: footprint too big for the planting → shrink it', () => {
    const d = fromPreset('mistake-tower-narrow-soi');
    expect(status(d, site12, 'Z4')).toBe('fail');
    expect(status(fixRow(site12, d, 'Z4'), site12, 'Z4')).toBe('pass');
  });

  it('H1 on a 6 m road: explanation only, pointing to a low-rise start', () => {
    const presets6 = runPresets(site6, DEFAULT_DESIGN_PARAMS);
    const d = fromPreset('B', presets6);
    const r = evaluateEdit(site6, withBands(d, d.bands), false);
    if (!r.floors.length) return; // B not generated at all on this road
    const f = suggestFixes(site6, d, r).find((x) => x.row === 'H1');
    expect(f?.apply).toBeNull();
    expect(f?.suggestPreset).toBe('low');
  });
});
