// Keyboard routing for undo/redo, rotate and select-all (undo-bin-rotate spec §2.4, §4.2). Pure, so it can be tested.

export type KeyAction = 'undo' | 'redo' | 'rotate' | 'selectAll' | null;
export interface KeyLike { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; target?: EventTarget | null }
export interface KeyCtx { editorOpen: boolean; drawing: boolean; rotating: boolean; dragging?: boolean }

export function isTypingTarget(t: EventTarget | null | undefined): boolean {
  const el = t as HTMLElement | null | undefined;
  if (!el || typeof el !== 'object' || !('tagName' in el)) return false;
  const tag = String(el.tagName).toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
}

export function routeKey(e: KeyLike, c: KeyCtx): KeyAction {
  if (isTypingTarget(e.target)) return null; // text fields keep their own undo
  if (c.drawing) return null;
  const k = e.key.toLowerCase();
  const mod = e.metaKey || e.ctrlKey;
  if (mod && !e.altKey) {
    if (c.rotating || c.dragging) return null; // Esc first; ignored until the drag ends
    if (k === 'z') return e.shiftKey ? 'redo' : 'undo';
    if (k === 'y' && e.ctrlKey && !e.shiftKey) return 'redo';
    return null; // Cmd/Ctrl+R must still reload
  }
  if (mod || e.altKey) return null;
  if (!c.editorOpen || c.rotating || c.dragging) return null;
  if (k === 'r') return 'rotate';
  if (k === 'a') return 'selectAll';
  return null;
}
