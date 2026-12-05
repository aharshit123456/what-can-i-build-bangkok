import { useEffect, useRef, useState } from 'react';

/**
 * `value`, but a change reaches the caller only after the browser has painted the frame that shows the input
 * (a slider, a select, a dragged plot corner), and at most once per frame: while one update is pending, newer
 * values replace it. The heavy work that depends on the returned value (designs, the library, the 3D massing)
 * then runs once per frame at most, never between an input and its paint. Once the input stops, the returned
 * value is the latest `value`, so the final state is the same as without the lag.
 * `maxLagMs` bounds the wait where frames don't run (a hidden tab).
 */
export function useAfterPaint<T>(value: T, maxLagMs = 250): T {
  const [shown, setShown] = useState(value);
  const latest = useRef(value);
  latest.current = value;
  const pending = useRef(false);
  useEffect(() => {
    if (Object.is(value, shown) || pending.current) return;
    pending.current = true;
    let done = false;
    let raf = 0, t1: ReturnType<typeof setTimeout> | undefined, t2: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      pending.current = false;
      setShown(() => latest.current);
    };
    // a task queued from a frame callback runs after that frame is painted
    raf = requestAnimationFrame(() => { t1 = setTimeout(flush, 0); });
    t2 = setTimeout(flush, maxLagMs);
  });
  return shown;
}
