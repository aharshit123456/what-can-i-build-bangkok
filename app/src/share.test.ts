import { describe, expect, it } from 'vitest';
import { decodeShare, encodeShare, isLocalOnly } from './share';
import { DEFAULT_OPTIONS } from './engine/types';
import { DEFAULT_DESIGN_PARAMS } from './engine/designs';
import { DEFAULT_PLOT } from './defaultPlot';

describe('share link', () => {
  it('round-trips plot, frontage, W, assumptions, design parameters and selection', () => {
    const state = { plot: DEFAULT_PLOT, edge: 2, w: 12.5, options: { ...DEFAULT_OPTIONS, farBonus: 0.2, plantedBase: 'required' as const }, dp: { ...DEFAULT_DESIGN_PARAMS, towerPlate: 600 }, sel: 'B' as const, view: 'HIGH' as const };
    const q = encodeShare(state);
    expect(q).toContain('plot=100.');
    expect(q).not.toMatch(/%2C|%3B/);
    const d = decodeShare(q);
    expect(d.plotError).toBeNull();
    expect(d.plot!.flat().every((v, i) => Math.abs(v - DEFAULT_PLOT.flat()[i]) < 1e-7)).toBe(true);
    expect(d.edge).toBe(2);
    expect(d.w).toBe(12.5);
    expect(d.options).toEqual(state.options);
    expect(d.dp).toEqual(state.dp);
    expect(d.sel).toBe('B');
    expect(decodeShare(encodeShare({ ...state, sel: 'tower-point' })).sel).toBe('tower-point');
    expect(d.view).toBe('HIGH');
  });
  it('defaults are not written; junk is ignored', () => {
    const q = encodeShare({ plot: DEFAULT_PLOT, edge: null, w: null, options: DEFAULT_OPTIONS, dp: DEFAULT_DESIGN_PARAMS, sel: null, view: 'both' });
    expect(q).toMatch(/^\?plot=[^&]+$/);
    const d = decodeShare('?plot=1,2;3&edge=99&w=-4&opt=nope,fb20&dp=1,2&sel=%3Cscript%3E&view=sideways');
    expect(d.plot).toBeNull();
    expect(d.plotError).toMatch(/ignored/);
    expect(d.edge).toBeNull();
    expect(d.w).toBeNull();
    expect(d.options).toEqual({ ...DEFAULT_OPTIONS, farBonus: 0.2 });
    expect(d.dp).toEqual(DEFAULT_DESIGN_PARAMS);
    expect(d.sel).toBeNull();
    expect(d.view).toBe('both');
  });

  it('old preset ids in links still select the same design (spec §7)', () => {
    expect(decodeShare('?sel=L-courtyard').sel).toBe('low-courtyard');
    expect(decodeShare('?sel=H-point-tower').sel).toBe('tower-point');
    expect(decodeShare('?sel=X-over-far').sel).toBe('mistake-over-far');
    expect(decodeShare('?sel=A').sel).toBe('A');
    expect(decodeShare('?sel=B').sel).toBe('B');
  });
});

describe('isLocalOnly', () => {
  it('my-<n> is saved only in this browser; presets and A/B are not', () => {
    expect(isLocalOnly('my-3')).toBe(true);
    for (const id of ['A', 'B', 'tower-point', 'low-courtyard', 'mistake-over-far', null, '', 'my-x']) expect(isLocalOnly(id)).toBe(false);
  });
});

describe('design parameters in a link are clamped to the panel ranges', () => {
  it('tiny and huge values are pulled into range; podium floors are whole', () => {
    const tiny = decodeShare('?dp=0.01,0.01,0.01,0.01,0.01,0.01').dp;
    expect(tiny).toEqual({ ftfLow: 2.7, podiumFloors: 0, ftfPodium: 2.7, ftfTower: 2.8, towerPlate: 300, unitSize: 20 });
    const huge = decodeShare('?dp=99,999,99,99,9999999,99999').dp;
    expect(huge).toEqual({ ftfLow: 3.5, podiumFloors: 6, ftfPodium: 4, ftfTower: 3.6, towerPlate: 1500, unitSize: 500 });
    expect(decodeShare('?dp=2.9,4.4,3,3.1,750,45').dp.podiumFloors).toBe(4);
    expect(decodeShare('?dp=2.9,abc,3,3.1,750,45').dp).toEqual(decodeShare('').dp); // not a number: defaults
  });
});
