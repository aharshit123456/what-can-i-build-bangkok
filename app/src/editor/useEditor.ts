// Editor session state for the app: history, selected band, step; keyboard undo/redo; beforeunload while unsaved.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { push, redo, replace, startHistory, undo, type EditDesign, type History } from './editorState';

export type EditorStep = 1 | 2 | 3 | 4;
export interface EditorSession { h: History; band: number | null; step: EditorStep; dirty: boolean; savedId: string | null }

export interface EditorApi {
  session: EditorSession | null;
  design: EditDesign | null;
  open: (d: EditDesign, step?: EditorStep) => void;
  close: () => void;
  /** a new undo step (or, with `merge`, replace the present: used while a corner is being dragged) */
  set: (d: EditDesign, merge?: boolean) => void;
  undo: () => void;
  redo: () => void;
  selectBand: (i: number | null) => void;
  setStep: (s: EditorStep) => void;
  markSaved: (id: string) => void;
}

export function useEditor(): EditorApi {
  const [session, setSession] = useState<EditorSession | null>(null);
  const open = useCallback((d: EditDesign, step: EditorStep = 2) => setSession({ h: startHistory(d), band: d.bands.length ? 0 : null, step, dirty: false, savedId: null }), []);
  const close = useCallback(() => setSession(null), []);
  const set = useCallback((d: EditDesign, merge = false) => setSession((s) => {
    if (!s) return s;
    const band = s.band !== null && s.band >= d.bands.length ? (d.bands.length ? d.bands.length - 1 : null) : s.band;
    return { ...s, h: merge ? replace(s.h, d) : push(s.h, d), band, dirty: true };
  }), []);
  const doUndo = useCallback(() => setSession((s) => (s && s.h.past.length ? fixBand({ ...s, h: undo(s.h), dirty: true }) : s)), []);
  const doRedo = useCallback(() => setSession((s) => (s && s.h.future.length ? fixBand({ ...s, h: redo(s.h), dirty: true }) : s)), []);
  const selectBand = useCallback((i: number | null) => setSession((s) => (s ? { ...s, band: i } : s)), []);
  const setStep = useCallback((step: EditorStep) => setSession((s) => (s ? { ...s, step } : s)), []);
  const markSaved = useCallback((id: string) => setSession((s) => (s ? { ...s, dirty: false, savedId: id } : s)), []);

  const active = !!session;
  const dirty = !!session?.dirty;
  // Ctrl/Cmd+Z, Shift+Z (and Ctrl+Y); typing fields keep their own undo
  useEffect(() => {
    if (!active) return;
    const k = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); } else if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [active, doUndo, doRedo]);
  useEffect(() => {
    if (!dirty) return;
    const b = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', b);
    return () => window.removeEventListener('beforeunload', b);
  }, [dirty]);

  const design = session?.h.present ?? null;
  return useMemo(() => ({ session, design, open, close, set, undo: doUndo, redo: doRedo, selectBand, setStep, markSaved }), [session, design, open, close, set, doUndo, doRedo, selectBand, setStep, markSaved]);
}

function fixBand(s: EditorSession): EditorSession {
  const n = s.h.present.bands.length;
  return s.band !== null && s.band >= n ? { ...s, band: n ? n - 1 : null } : s;
}
