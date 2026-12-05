import { describe, expect, it } from 'vitest';
import type { LngLat } from '../geo/projection';
import { DEFAULT_OPTIONS } from '../engine/types';
import { DEFAULT_DESIGN_PARAMS } from '../engine/designs';
import { push, startHistory, undo } from './history';
import { plotChange, settle, WORK_CAP, type Gesture, type RoadOf, type WorkState } from './useWorkHistory';

const sq: LngLat[] = [[100, 13], [100.001, 13], [100.001, 13.001], [100, 13.001]];
const base: WorkState = { plot: sq, edgeOverride: 2, wOverride: 12, options: DEFAULT_OPTIONS, dp: DEFAULT_DESIGN_PARAMS };
/** the governing road: 'east' if the first corner is east of 100.0005, else 'west' */
const roadOf: RoadOf = (p) => (p[0][0] > 100.0005 ? 'east' : 'west');
const nudge = (r: LngLat[], dx: number): LngLat[] => r.map(([x, y], i) => (i === 1 ? [x + dx, y] : [x, y]));

describe('work history', () => {
  it('a drag of 30 frames is one step', () => {
    let h = startHistory(base, WORK_CAP), g: Gesture = { open: false, at: 0 };
    for (let k = 1; k <= 30; k++) ({ h, g } = plotChange(h, nudge(sq, k * 1e-6), 'edit', g, k * 16, roadOf));
    expect(h.past).toHaveLength(1);
    expect(h.present.label).toBe('Move corner');
    expect(h.present.state.plot[1][0]).toBeCloseTo(100.001 + 30e-6, 9);
    expect(undo(h).present.state.plot).toBe(sq);
    // after 400 ms idle the next change is a new step
    ({ h, g } = plotChange(h, nudge(sq, 40e-6), 'edit', g, 30 * 16 + 500, roadOf));
    expect(h.past).toHaveLength(2);
  });

  it('a slow drag (frames further apart than the idle window) is still one step while the pointer is held', () => {
    let h = startHistory(base, WORK_CAP), g: Gesture = { open: false, at: 0, held: true };
    for (let k = 1; k <= 10; k++) ({ h, g } = plotChange(h, nudge(sq, k * 1e-6), 'edit', g, k * 800, roadOf));
    expect(h.past).toHaveLength(1);
  });

  it('deleting a corner is one step and clears the frontage choice in that step', () => {
    let h = startHistory(base, WORK_CAP), g: Gesture = { open: true, at: 0 };
    ({ h, g } = plotChange(h, sq.slice(0, 3), 'edit', g, 10, roadOf));
    expect(h.past).toHaveLength(1);
    expect(h.present.label).toBe('Delete corner');
    expect(h.present.state.edgeOverride).toBeNull();
    expect(undo(h).present.state.edgeOverride).toBe(2);
  });

  it('an unchanged ring (the map echoing a restore) adds nothing', () => {
    const h = startHistory(base, WORK_CAP);
    expect(plotChange(h, sq.map(([x, y]) => [x + 1e-9, y] as LngLat), 'placed', { open: false, at: 0 }, 0, roadOf).h).toBe(h);
    expect(plotChange(h, [...sq], 'edit', { open: false, at: 0 }, 0, roadOf).h).toBe(h);
  });

  it('a change of governing road clears the typed width in the same step; undo restores it', () => {
    const moved: LngLat[] = sq.map(([x, y]) => [x + 0.001, y]);
    let h = startHistory(base, WORK_CAP);
    ({ h } = plotChange(h, moved, 'edit', { open: false, at: 0 }, 0, roadOf));
    expect(h.present.state.wOverride).toBeNull();
    const back = undo(h);
    expect(back.present.state.wOverride).toBe(12);
    // a plot change on the same road keeps it
    ({ h } = plotChange(startHistory(base, WORK_CAP), nudge(sq, 1e-5), 'edit', { open: false, at: 0 }, 0, roadOf));
    expect(h.present.state.wOverride).toBe(12);
  });

  it('settle: unknown roads (data not loaded) keep the width; typing a width is never cleared', () => {
    const unknown: RoadOf = () => null;
    expect(settle(base, { ...base, plot: sq.map(([x, y]) => [x + 0.001, y]) }, unknown).wOverride).toBe(12);
    expect(settle(base, { ...base, wOverride: 20 }, roadOf).wOverride).toBe(20);
  });

  it('coalesced settings: typing 6 → 7 → 8 → 12 is one step labelled from the start value', () => {
    let h = startHistory({ ...base, wOverride: 6 }, WORK_CAP);
    for (const [w, t] of [[7, 0], [8, 300], [12, 600]] as const) h = push(h, { ...h.present.state, wOverride: w }, `Road width ${h.present.state.wOverride} → ${w} m`, { coalesceKey: 'w', now: t + 5000 });
    expect(h.past).toHaveLength(1);
    expect(h.present.label).toBe('Road width 6 → 12 m');
    expect(undo(h).present.state.wOverride).toBe(6);
  });
});
