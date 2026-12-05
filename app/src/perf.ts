// Performance marks for profiling sessions (scripts/profile-session.mjs). Off unless the recorder sets
// window.__PERF__ before the app loads, so normal use and tests pay nothing but one boolean check.
// The marks show up as "gm:<name>" in the Timings track of a Chrome trace and in the session summary.
const ON = typeof window !== 'undefined' && (window as unknown as { __PERF__?: boolean }).__PERF__ === true;

export function timed<T>(name: string, fn: () => T): T {
  if (!ON) return fn();
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    performance.measure(`gm:${name}`, { start: t0, end: performance.now() });
  }
}
