import { describe, expect, it } from 'vitest';
import { routeKey, type KeyLike } from './routeKey';

const k = (key: string, m: Partial<KeyLike> = {}): KeyLike => ({ key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...m });
const main = { editorOpen: false, drawing: false, rotating: false };
const ed = { ...main, editorOpen: true };

describe('routeKey', () => {
  it('Cmd/Ctrl+Z undoes; Shift+Cmd/Ctrl+Z and Ctrl+Y redo, in the editor and outside it', () => {
    for (const c of [main, ed]) {
      expect(routeKey(k('z', { metaKey: true }), c)).toBe('undo');
      expect(routeKey(k('z', { ctrlKey: true }), c)).toBe('undo');
      expect(routeKey(k('Z', { metaKey: true, shiftKey: true }), c)).toBe('redo');
      expect(routeKey(k('y', { ctrlKey: true }), c)).toBe('redo');
      expect(routeKey(k('z'), c)).toBeNull();
    }
  });

  it('does nothing while typing in a field or drawing a new plot', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) expect(routeKey(k('z', { metaKey: true, target: { tagName } as unknown as EventTarget }), main)).toBeNull();
    expect(routeKey(k('z', { metaKey: true, target: { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget }), main)).toBeNull();
    expect(routeKey(k('z', { metaKey: true, target: { tagName: 'BUTTON' } as unknown as EventTarget }), main)).toBe('undo');
    expect(routeKey(k('z', { metaKey: true }), { ...main, drawing: true })).toBeNull();
    expect(routeKey(k('r', { target: { tagName: 'INPUT' } as unknown as EventTarget }), ed)).toBeNull();
  });

  it('R rotates and A selects the whole building, only in the editor and without modifiers', () => {
    expect(routeKey(k('r'), ed)).toBe('rotate');
    expect(routeKey(k('R', { shiftKey: true }), ed)).toBe('rotate');
    expect(routeKey(k('a'), ed)).toBe('selectAll');
    expect(routeKey(k('r'), main)).toBeNull();
    expect(routeKey(k('r', { metaKey: true }), ed)).toBeNull(); // reload stays
    expect(routeKey(k('r', { ctrlKey: true }), ed)).toBeNull();
    expect(routeKey(k('r', { altKey: true }), ed)).toBeNull();
  });

  it('while rotating or dragging: R and undo are ignored', () => {
    expect(routeKey(k('r'), { ...ed, rotating: true })).toBeNull();
    expect(routeKey(k('z', { metaKey: true }), { ...ed, rotating: true })).toBeNull();
    expect(routeKey(k('z', { metaKey: true }), { ...main, dragging: true })).toBeNull();
  });
});
