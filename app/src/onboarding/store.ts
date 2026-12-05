// Onboarding phase and first-visit memory. Pure decision logic (tested) plus tiny storage helpers.

export type Phase = 'welcome' | 'tour' | 'guide' | 'idle';

export const STORAGE_KEY = 'gm.onboarding.v1';

export interface StartInput {
  search: string;
  /** has this browser seen the welcome before? null = storage unavailable */
  seen: boolean | null;
}

/**
 * What to show when the page opens:
 * - ?onboarding=0 → nothing (scripts, screenshots)
 * - ?tour=1 → straight into the tour
 * - a share link (?plot=…) → nothing: the visitor came for that plot
 * - otherwise the welcome card on a first visit (or when storage is blocked), nothing after that
 */
export function initialPhase({ search, seen }: StartInput): Phase {
  const q = new URLSearchParams(search);
  if (q.get('onboarding') === '0') return 'idle';
  if (q.get('tour') === '1') return 'tour';
  if (q.has('plot')) return 'idle';
  return seen ? 'idle' : 'welcome';
}

export function readSeen(): boolean | null {
  try { return localStorage.getItem(STORAGE_KEY) === 'seen'; } catch { return null; }
}
export function markSeen(): void {
  try { localStorage.setItem(STORAGE_KEY, 'seen'); } catch { /* storage blocked: the welcome shows again next time */ }
}

export const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
