import { describe, expect, it } from 'vitest';
import { angleLabel, angleOf, rotateReducer, ROTATE_IDLE, type RotateAction, type RotateState } from './useRotate';

const run = (acts: RotateAction[], s: RotateState = ROTATE_IDLE) => acts.reduce(rotateReducer, s);
const keys = (t: string): RotateAction[] => [...t].map((key) => ({ type: 'key', key }));

describe('rotate mode', () => {
  it('R, then typing "-30", then Enter gives −30°', () => {
    const s = run([{ type: 'start', sel: 1, bearing: 10 }, ...keys('-30'), { type: 'key', key: 'Enter' }]);
    expect(s.mode).toBe('confirmed');
    expect(angleOf(s)).toBe(-30);
    expect(angleLabel(angleOf(s))).toBe('−30°');
    expect(run([{ type: 'start', sel: 1, bearing: 10 }, ...keys('30-')]).typed).toBe('-30'); // minus toggles the sign
  });

  it('Esc cancels (back to idle: the caller restores the outline and adds no step)', () => {
    const s = run([{ type: 'start', sel: 'all', bearing: 0 }, { type: 'pointer', bearing: 40 }, { type: 'key', key: 'Escape' }]);
    expect(s).toEqual(ROTATE_IDLE);
    expect(run([{ type: 'start', sel: 'all', bearing: 0 }, { type: 'cancel' }])).toEqual(ROTATE_IDLE);
  });

  it('the pointer turns it relative to where it was when R was pressed; Shift snaps to 15°', () => {
    let s = run([{ type: 'start', sel: 0, bearing: 170 }, { type: 'pointer', bearing: -160 }]);
    expect(angleOf(s)).toBe(30); // across the ±180 seam
    s = run([{ type: 'pointer', bearing: -147 }, { type: 'shift', on: true }], s);
    expect(angleOf(s)).toBe(45);
    // the first pointer position becomes the start when R was pressed before the pointer was seen
    s = run([{ type: 'start', sel: 0, bearing: null }, { type: 'pointer', bearing: 50 }, { type: 'pointer', bearing: 80 }]);
    expect(angleOf(s)).toBe(30);
  });

  it('typed digits win over the pointer; Backspace edits; nothing happens unless rotating', () => {
    let s = run([{ type: 'start', sel: 0, bearing: 0 }, { type: 'pointer', bearing: 70 }, ...keys('90')]);
    expect(angleOf(s)).toBe(90);
    s = run([{ type: 'key', key: 'Backspace' }, { type: 'key', key: 'Backspace' }], s);
    expect(angleOf(s)).toBe(70);
    expect(run([{ type: 'pointer', bearing: 30 }, ...keys('5')])).toEqual(ROTATE_IDLE);
  });
});
