// Undo/redo for the plot and settings (undo-bin-rotate spec §2).
// The rules that follow from an edit (frontage reset on a vertex-count change, road-width reset when the governing road
// changes) are applied inside the action, so undo restores exactly what was recorded.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { LngLat } from '../geo/projection';
import type { EngineOptions } from '../engine/types';
import type { DesignParams } from '../engine/designs';
import { canRedo, canUndo, push, redo, redoLabel, replace, startHistory, undo, undoLabel, type History, type PushOpts } from './history';

export interface WorkState {
  plot: LngLat[];
  edgeOverride: number | null;
  wOverride: number | null;
  options: EngineOptions;
  dp: DesignParams;
}
/** id of the governing road for a plot and frontage choice (null when unknown, e.g. before the road data loads) */
export type RoadOf = (plot: LngLat[], edge: number | null) => string | null;

export const WORK_CAP = 100;
export const GESTURE_IDLE_MS = 400;

export function sameRing(a: LngLat[], b: LngLat[], tol = 1e-7): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i][0] - b[i][0]) > tol || Math.abs(a[i][1] - b[i][1]) > tol) return false;
  return true;
}

/** Apply the rules that follow from an edit: frontage back to auto when the vertex count changes; a typed road width
 *  cleared when the governing road changes. */
export function settle(prev: WorkState, next: WorkState, roadOf: RoadOf): WorkState {
  let n = next;
  if (n.plot !== prev.plot && n.plot.length !== prev.plot.length && n.edgeOverride !== null && n.edgeOverride === prev.edgeOverride) n = { ...n, edgeOverride: null };
  if (n.wOverride !== null && n.wOverride === prev.wOverride && (n.plot !== prev.plot || n.edgeOverride !== prev.edgeOverride)) {
    const r0 = roadOf(prev.plot, prev.edgeOverride), r1 = roadOf(n.plot, n.edgeOverride);
    if (r0 !== null && r1 !== r0) n = { ...n, wOverride: null };
  }
  return n;
}

export type PlotHow = 'edit' | 'drawn' | 'placed';
/** open: a step was pushed and later changes replace it; held: a pointer is down on the map (a slow page can take
 *  longer than the idle window between frames of one drag) */
export interface Gesture { open: boolean; at: number; held?: boolean }

/** A plot change from the map: one drag = one step (push on the first change, replace while the gesture lasts). */
export function plotChange(h: History<WorkState>, ring: LngLat[], how: PlotHow, g: Gesture, now: number, roadOf: RoadOf): { h: History<WorkState>; g: Gesture } {
  const prev = h.present.state;
  if (sameRing(ring, prev.plot)) return { h, g };
  const next = settle(prev, { ...prev, plot: ring }, roadOf);
  if (how === 'placed') return { h: replace(h, next), g: { open: false, at: now } };
  if (how === 'drawn') return { h: push(h, next, 'Draw new plot', { now }), g: { open: false, at: now } };
  const n0 = prev.plot.length, n1 = ring.length;
  if (n1 === n0 && g.open && (g.held || now - g.at < GESTURE_IDLE_MS)) return { h: replace(h, next), g: { ...g, open: true, at: now } };
  const label = n1 > n0 ? 'Add corner' : n1 < n0 ? 'Delete corner' : 'Move corner';
  return { h: push(h, next, label, { now }), g: { open: n1 >= n0, at: now, held: g.held } };
}

export interface WorkHistory {
  state: WorkState;
  h: History<WorkState>;
  /** a labelled step; the state is settled (frontage / road-width rules) against the present one */
  set: (f: (s: WorkState) => WorkState, label: string | ((prev: WorkState, next: WorkState) => string), opts?: PushOpts) => void;
  /** change the present without a step (the onboarding tour, dev hooks) */
  setSilently: (f: (s: WorkState) => WorkState) => void;
  plotFromMap: (ring: LngLat[], how: PlotHow) => void;
  gestureEnd: () => void;
  /** a pointer went down on the map: changes until gestureEnd belong to one step */
  gestureStart: () => void;
  undo: () => WorkState | null;
  redo: () => WorkState | null;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
}

export function useWorkHistory(initial: WorkState, roadOf: RoadOf): WorkHistory {
  const [h, setH] = useState(() => startHistory(initial, WORK_CAP));
  const hRef = useRef(h);
  hRef.current = h;
  const road = useRef(roadOf);
  road.current = roadOf;
  const g = useRef<Gesture>({ open: false, at: 0 });
  const commit = useCallback((n: History<WorkState>) => { hRef.current = n; setH(n); }, []);

  const set = useCallback<WorkHistory['set']>((f, label, opts) => {
    const cur = hRef.current, prev = cur.present.state;
    const next = settle(prev, f(prev), road.current);
    if (next === prev) return;
    g.current = { open: false, at: 0 };
    commit(push(cur, next, typeof label === 'function' ? label(prev, next) : label, opts));
  }, [commit]);
  const setSilently = useCallback((f: (s: WorkState) => WorkState) => {
    const cur = hRef.current;
    const next = settle(cur.present.state, f(cur.present.state), road.current);
    if (next !== cur.present.state) commit(replace(cur, next));
  }, [commit]);
  const plotFromMap = useCallback((ring: LngLat[], how: PlotHow) => {
    const r = plotChange(hRef.current, ring, how, g.current, performance.now(), road.current);
    g.current = r.g;
    if (r.h !== hRef.current) commit(r.h);
  }, [commit]);
  const gestureEnd = useCallback(() => { g.current = { open: false, at: 0, held: false }; }, []);
  const gestureStart = useCallback(() => { g.current = { open: false, at: 0, held: true }; }, []);
  const doUndo = useCallback(() => {
    const cur = hRef.current;
    if (!canUndo(cur)) return null;
    g.current = { open: false, at: 0 };
    const n = undo(cur);
    commit(n);
    return n.present.state;
  }, [commit]);
  const doRedo = useCallback(() => {
    const cur = hRef.current;
    if (!canRedo(cur)) return null;
    g.current = { open: false, at: 0 };
    const n = redo(cur);
    commit(n);
    return n.present.state;
  }, [commit]);

  return useMemo(() => ({
    state: h.present.state, h, set, setSilently, plotFromMap, gestureEnd, gestureStart, undo: doUndo, redo: doRedo,
    canUndo: canUndo(h), canRedo: canRedo(h), undoLabel: undoLabel(h), redoLabel: redoLabel(h),
  }), [h, set, setSilently, plotFromMap, gestureEnd, gestureStart, doUndo, doRedo]);
}
