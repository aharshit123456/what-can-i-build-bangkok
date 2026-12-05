// Generic undo/redo history with labelled steps and coalescing (undo-bin-rotate spec §1).
// Pure: React holds a History<T>; the editor and the main view share this implementation.

export interface Step<T> { state: T; label: string; key?: string; at: number }
export interface History<T> { past: Step<T>[]; present: Step<T>; future: Step<T>[]; cap: number }

export const startHistory = <T>(state: T, cap: number, label = ''): History<T> => ({ past: [], present: { state, label, at: 0 }, future: [], cap });

export interface PushOpts {
  /** a push with the same key as the present step, within windowMs of it, replaces the present (typing 6 → 7 → 12 is one step) */
  coalesceKey?: string;
  windowMs?: number;
  now?: number;
}

/** Add a step. Pushing the present state itself does nothing. */
export function push<T>(h: History<T>, state: T, label: string, opts: PushOpts = {}): History<T> {
  if (state === h.present.state) return h;
  const now = opts.now ?? Date.now();
  const key = opts.coalesceKey;
  if (key && h.present.key === key && now - h.present.at <= (opts.windowMs ?? 1000) && h.past.length) {
    return { ...h, present: { state, label: coalescedLabel(h.present.label, label), key, at: now }, future: [] };
  }
  return { ...h, past: [...h.past, h.present].slice(-h.cap), present: { state, label, key, at: now }, future: [] };
}

/** "Road width 6 → 7 m" then "Road width 7 → 12 m" coalesce to "Road width 6 → 12 m". */
function coalescedLabel(first: string, next: string): string {
  const a = first.match(/^(.*?)(\S+) → (.*)$/), b = next.match(/^(.*?)(\S+) → (.*)$/);
  if (a && b && a[1] === b[1]) return `${a[1]}${a[2]} → ${b[3]}`;
  return next;
}

/** Change the present without a new step (during a drag). */
export const replace = <T>(h: History<T>, state: T): History<T> => (state === h.present.state ? h : { ...h, present: { ...h.present, state } });

export const undo = <T>(h: History<T>): History<T> => {
  if (!h.past.length) return h;
  return { ...h, past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
};
export const redo = <T>(h: History<T>): History<T> => {
  if (!h.future.length) return h;
  return { ...h, past: [...h.past, h.present].slice(-h.cap), present: h.future[0], future: h.future.slice(1) };
};

export const canUndo = (h: History<unknown>) => h.past.length > 0;
export const canRedo = (h: History<unknown>) => h.future.length > 0;
/** the label of the step an undo would take back (the present one) */
export const undoLabel = (h: History<unknown>) => (h.past.length ? h.present.label : null);
export const redoLabel = (h: History<unknown>) => (h.future.length ? h.future[0].label : null);
