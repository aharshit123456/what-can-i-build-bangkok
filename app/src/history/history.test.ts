import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, push, redo, redoLabel, replace, startHistory, undo, undoLabel } from './history';

describe('history', () => {
  it('push, undo, redo; a new push clears the redo list', () => {
    let h = startHistory('a', 10);
    h = push(h, 'b', 'to b', { now: 0 });
    h = push(h, 'c', 'to c', { now: 5000 });
    expect(h.present.state).toBe('c');
    h = undo(h);
    expect(h.present.state).toBe('b');
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present.state).toBe('c');
    h = undo(undo(h));
    expect(h.present.state).toBe('a');
    expect(canUndo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    h = push(redo(h), 'x', 'to x', { now: 9000 });
    expect(canRedo(h)).toBe(false);
    expect(h.past.map((s) => s.state)).toEqual(['a', 'b']);
  });

  it('is capped', () => {
    let h = startHistory(0, 5);
    for (let k = 1; k <= 20; k++) h = push(h, k, `#${k}`, { now: k * 10_000 });
    expect(h.past).toHaveLength(5);
    expect(h.past[0].state).toBe(15);
  });

  it('replace changes the present without a step', () => {
    let h = push(startHistory('a', 10), 'b', 'move corner', { now: 0 });
    h = replace(h, 'b2');
    h = replace(h, 'b3');
    expect(h.past).toHaveLength(1);
    expect(h.present.state).toBe('b3');
    expect(h.present.label).toBe('move corner');
    expect(undo(h).present.state).toBe('a');
  });

  it('coalesces pushes with the same key inside the window, keeping the starting value in the label', () => {
    let h = startHistory(6, 10);
    h = push(h, 7, 'Road width 6 → 7 m', { coalesceKey: 'w', now: 1000 });
    h = push(h, 8, 'Road width 7 → 8 m', { coalesceKey: 'w', now: 1500 });
    h = push(h, 12, 'Road width 8 → 12 m', { coalesceKey: 'w', now: 2400 });
    expect(h.past).toHaveLength(1);
    expect(h.present.label).toBe('Road width 6 → 12 m');
    expect(undo(h).present.state).toBe(6);
    // outside the window: a new step
    h = push(h, 14, 'Road width 12 → 14 m', { coalesceKey: 'w', now: 5000 });
    expect(h.past).toHaveLength(2);
    // another key: a new step
    h = push(h, 15, 'Unit size 45 → 15 m²', { coalesceKey: 'dp.unitSize', now: 5100 });
    expect(h.past).toHaveLength(3);
  });

  it('pushing the present object does nothing', () => {
    const o = { a: 1 };
    const h = startHistory(o, 10);
    expect(push(h, o, 'same')).toBe(h);
  });

  it('labels', () => {
    let h = startHistory('a', 10);
    expect(undoLabel(h)).toBeNull();
    h = push(h, 'b', 'Reset plot', { now: 0 });
    expect(undoLabel(h)).toBe('Reset plot');
    h = undo(h);
    expect(redoLabel(h)).toBe('Reset plot');
  });
});
