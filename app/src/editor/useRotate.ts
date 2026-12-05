// Rotate mode (undo-bin-rotate spec §4.2–4.3): a small reducer, so the keyboard and pointer rules are testable.
//   idle → R → rotating(start bearing, typed text)
//   rotating → mouse move / Shift / digits → rotating
//   rotating → Enter / click → confirmed (one undo step)
//   rotating → Esc / right-click → idle (outline put back, no step)
import { snapAngle, wrapDeg } from './transform';

export interface RotateState {
  mode: 'idle' | 'rotating' | 'confirmed';
  /** the selection being turned */
  sel: number | 'all' | null;
  /** bearing of the pointer about the pivot when R was pressed (null until the pointer is first seen) */
  start: number | null;
  /** current pointer bearing */
  bearing: number | null;
  shift: boolean;
  /** digits typed after R ("-30"); when non-empty it wins over the pointer */
  typed: string;
}

export const ROTATE_IDLE: RotateState = { mode: 'idle', sel: null, start: null, bearing: null, shift: false, typed: '' };

export type RotateAction =
  | { type: 'start'; sel: number | 'all'; bearing: number | null }
  | { type: 'pointer'; bearing: number }
  | { type: 'shift'; on: boolean }
  | { type: 'key'; key: string }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'reset' };

export function rotateReducer(s: RotateState, a: RotateAction): RotateState {
  switch (a.type) {
    case 'start':
      return s.mode === 'rotating' ? s : { ...ROTATE_IDLE, mode: 'rotating', sel: a.sel, start: a.bearing, bearing: a.bearing };
    case 'reset':
      return ROTATE_IDLE;
    default:
      if (s.mode !== 'rotating') return s;
  }
  switch (a.type) {
    case 'pointer':
      return { ...s, start: s.start ?? a.bearing, bearing: a.bearing };
    case 'shift':
      return s.shift === a.on ? s : { ...s, shift: a.on };
    case 'confirm':
      return { ...s, mode: 'confirmed' };
    case 'cancel':
      return ROTATE_IDLE;
    case 'key': {
      const k = a.key;
      if (k === 'Enter') return { ...s, mode: 'confirmed' };
      if (k === 'Escape') return ROTATE_IDLE;
      if (k === 'Backspace') return { ...s, typed: s.typed.slice(0, -1) };
      if (/^[0-9]$/.test(k) && s.typed.replace(/[-.]/g, '').length < 4) return { ...s, typed: s.typed + k };
      if (k === '.' && !s.typed.includes('.')) return { ...s, typed: s.typed + k };
      if (k === '-') return { ...s, typed: s.typed.startsWith('-') ? s.typed.slice(1) : `-${s.typed}` };
      return s;
    }
  }
  return s;
}

/** The angle the state stands for, in degrees CCW: typed text wins; otherwise the pointer's turn since R, snapped with Shift. */
export function angleOf(s: RotateState): number {
  if (s.typed && s.typed !== '-' && s.typed !== '.' && s.typed !== '-.') {
    const v = Number(s.typed);
    return Number.isFinite(v) ? v : 0;
  }
  if (s.start === null || s.bearing === null) return 0;
  const d = wrapDeg(s.bearing - s.start);
  return s.shift ? snapAngle(d) : Math.round(d * 10) / 10;
}

export const angleLabel = (deg: number) => `${deg > 0 ? '+' : deg < 0 ? '−' : ''}${Math.abs(Math.round(deg * 10) / 10)}°`;
