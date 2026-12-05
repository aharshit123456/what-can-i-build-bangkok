// Editor session state for the app: history, selected band, step; beforeunload while unsaved.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HISTORY_CAP, type EditDesign } from './editorState';
import { push, redo, redoLabel, replace, startHistory, undo, undoLabel, type History } from '../history/history';

export type EditorStep = 1 | 2 | 3 | 4;
/** whole: the whole building is selected (rotate turns every band together) */
export interface EditorSession { h: History<EditDesign>; band: number | null; whole: boolean; step: EditorStep; dirty: boolean; savedId: string | null }

export interface EditorApi {
  session: EditorSession | null;
  design: EditDesign | null;
  open: (d: EditDesign, step?: EditorStep) => void;
  close: () => void;
  /** a new undo step with a label (or, with `merge`, replace the present: used while a corner is being dragged) */
  set: (d: EditDesign, how?: string | { label?: string; merge?: boolean }) => void;
  undoLabel: string | null;
  redoLabel: string | null;
  undo: () => void;
  redo: () => void;
  selectBand: (i: number | null) => void;
  selectWhole: () => void;
  setStep: (s: EditorStep) => void;
  markSaved: (id: string) => void;
}

export function useEditor(): EditorApi {
  const [session, setSession] = useState<EditorSession | null>(null);
  const open = useCallback((d: EditDesign, step: EditorStep = 2) => setSession({ h: startHistory(d, HISTORY_CAP, 'Open'), band: d.bands.length ? 0 : null, whole: false, step, dirty: false, savedId: null }), []);
  const close = useCallback(() => setSession(null), []);
  const set = useCallback((d: EditDesign, how?: string | { label?: string; merge?: boolean }) => setSession((s) => {
    if (!s) return s;
    const o = typeof how === 'string' ? { label: how } : how ?? {};
    const band = s.band !== null && s.band >= d.bands.length ? (d.bands.length ? d.bands.length - 1 : null) : s.band;
    return { ...s, h: o.merge ? replace(s.h, d) : push(s.h, d, o.label ?? 'Edit design'), band, dirty: true };
  }), []);
  const doUndo = useCallback(() => setSession((s) => (s && s.h.past.length ? fixBand({ ...s, h: undo(s.h), dirty: true }) : s)), []);
  const doRedo = useCallback(() => setSession((s) => (s && s.h.future.length ? fixBand({ ...s, h: redo(s.h), dirty: true }) : s)), []);
  const selectBand = useCallback((i: number | null) => setSession((s) => (s ? { ...s, band: i, whole: false } : s)), []);
  const selectWhole = useCallback(() => setSession((s) => (s ? { ...s, band: null, whole: true, step: 2 } : s)), []);
  const setStep = useCallback((step: EditorStep) => setSession((s) => (s ? { ...s, step } : s)), []);
  const markSaved = useCallback((id: string) => setSession((s) => (s ? { ...s, dirty: false, savedId: id } : s)), []);

  const dirty = !!session?.dirty;
  // Cmd/Ctrl+Z is routed by App (history/routeKey.ts): the editor's history while it is open
  useEffect(() => {
    if (!dirty) return;
    const b = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', b);
    return () => window.removeEventListener('beforeunload', b);
  }, [dirty]);

  const design = session?.h.present.state ?? null;
  const uL = session ? undoLabel(session.h) : null, rL = session ? redoLabel(session.h) : null;
  return useMemo(() => ({ session, design, open, close, set, undo: doUndo, redo: doRedo, selectBand, selectWhole, setStep, markSaved, undoLabel: uL, redoLabel: rL }), [session, design, open, close, set, doUndo, doRedo, selectBand, selectWhole, setStep, markSaved, uL, rL]);
}

function fixBand(s: EditorSession): EditorSession {
  const n = s.h.present.state.bands.length;
  return s.band !== null && s.band >= n ? { ...s, band: n ? n - 1 : null } : s;
}

/** what rotate acts on: the selected band, else the whole building */
export const selectionOf = (s: EditorSession): number | 'all' => (s.whole || s.band === null ? 'all' : s.band);
