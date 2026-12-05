import type { Controls } from './controls';
import { easeOut } from './director';

/** Resolve true once the map, data and first engine results are in; false after `ms`. */
export function waitReady(c: Controls, ms: number): Promise<boolean> {
  const t0 = performance.now();
  return new Promise((res) => {
    const poll = () => {
      if (c.ready()) res(true);
      else if (performance.now() - t0 > ms) res(false);
      else setTimeout(poll, 100);
    };
    poll();
  });
}

/** The welcome card's backdrop: city and plot only, the envelopes and designs held back for the reveal. */
export function holdBack(c: Controls): void {
  c.map.setReveal({ low: 0, high: 0, sky: 0, designA: 0, designB: 0 });
  c.map.setGroundOpacity(0);
}

/** Grow everything in, staggered: ground lines, LOW, sky plane, HIGH, then the designs floor by floor. */
export function revealIn(c: Controls, reduced: boolean): void {
  if (!c.ready()) return;
  const ms = reduced ? 1 : 1600;
  const t0 = performance.now();
  const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    c.map.setGroundOpacity(span(t, 0, 0.35));
    c.map.setReveal({
      low: easeOut(span(t, 0, 0.45)),
      sky: span(t, 0.2, 0.6),
      high: easeOut(span(t, 0.3, 0.75)),
      designA: span(t, 0.45, 1),
      designB: span(t, 0.5, 1),
    });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
