// A small timeline runner for the tour. A chapter is an async function; it animates through `ctx`
// (pause-aware tweens and waits that reject when the chapter is cancelled). Skipping a chapter aborts it
// and runs its `finish` so the scene lands in that chapter's end state; stopping the whole tour aborts
// everything and leaves restoring the app to the caller.

export class Cancelled extends Error {
  constructor() { super('cancelled'); }
}

export interface Ctx {
  /** animate f(t), t: 0 → 1 over `ms` (eased), on animation frames; holds while paused */
  tween(ms: number, f: (t: number) => void, ease?: (t: number) => number): Promise<void>;
  /** pause-aware delay */
  wait(ms: number): Promise<void>;
  /** wait for a promise, but give up if the chapter is cancelled */
  waitFor<T>(p: Promise<T>): Promise<T>;
  readonly signal: AbortSignal;
}

export interface Chapter {
  id: string;
  /** nominal length, for the progress bar */
  ms: number;
  run(ctx: Ctx): Promise<void>;
  /** put the scene in this chapter's end state at once (used on skip / seek) */
  finish?(): void;
  /** caption shown while the chapter runs; a function so numbers come from the engine at run time */
  caption(): string;
}

export type DirectorState = 'idle' | 'playing' | 'paused' | 'done' | 'stopped';

export interface DirectorEvents {
  onChapter?(index: number, ch: Chapter): void;
  onProgress?(fraction: number): void;
  onState?(s: DirectorState): void;
  onError?(e: unknown): void;
  /** seek: put the scene back in its pre-tour state before chapters are fast-forwarded */
  onReset?(): void;
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Animation-frame source; injectable so tests can drive time. */
export interface Clock {
  now(): number;
  frame(cb: () => void): number;
  cancel(id: number): void;
}
export const browserClock: Clock = {
  now: () => performance.now(),
  frame: (cb) => requestAnimationFrame(() => cb()),
  cancel: (id) => cancelAnimationFrame(id),
};

export class Director {
  private i = 0;
  private ac: AbortController | null = null;
  private paused = false;
  private resumeWaiters: (() => void)[] = [];
  private stateV: DirectorState = 'idle';
  private elapsedInChapter = 0;
  private readonly total: number;
  private readonly chapters: Chapter[];
  private readonly ev: DirectorEvents;
  private readonly clock: Clock;

  constructor(chapters: Chapter[], ev: DirectorEvents = {}, clock: Clock = browserClock) {
    this.chapters = chapters;
    this.ev = ev;
    this.clock = clock;
    this.total = chapters.reduce((s, c) => s + c.ms, 0);
  }

  get state(): DirectorState { return this.stateV; }
  get index(): number { return this.i; }
  get length(): number { return this.chapters.length; }

  private stopped(): boolean { return this.stateV === 'stopped'; }
  private setState(s: DirectorState) { this.stateV = s; this.ev.onState?.(s); }

  /** Play from chapter `from` to the end. Resolves when the tour ends (done or stopped). */
  async play(from = 0): Promise<void> {
    this.i = from;
    this.paused = false;
    this.setState('playing');
    while (this.i < this.chapters.length) {
      if (this.stopped()) return;
      const ch = this.chapters[this.i];
      const ac = new AbortController();
      this.ac = ac;
      this.elapsedInChapter = 0;
      this.ev.onChapter?.(this.i, ch);
      this.progress();
      try {
        await ch.run(this.ctx(ac.signal));
      } catch (e) {
        if (!(e instanceof Cancelled)) { this.ev.onError?.(e); this.stop(); return; }
        // cancelled: stop() ends the tour; skip()/seek() continue at the index they set
        if (this.stopped()) return;
        if (ac.signal.reason !== 'seek') ch.finish?.();
        continue;
      }
      if (this.ac === ac) this.i++;
    }
    this.ac = null;
    this.ev.onProgress?.(1);
    this.setState('done');
  }

  pause() { if (this.stateV === 'playing') { this.paused = true; this.setState('paused'); } }
  resume() {
    if (this.stateV !== 'paused') return;
    this.paused = false;
    this.setState('playing');
    const w = this.resumeWaiters; this.resumeWaiters = []; w.forEach((f) => f());
  }
  toggle() { if (this.stateV === 'paused') this.resume(); else this.pause(); }

  /** Jump to the end of the current chapter and continue with the next one. */
  skip() { if (!this.ac) return; this.i++; this.abort('skip'); }
  /** Jump to chapter `k` (finishing every chapter before it so the scene is consistent). */
  seek(k: number) {
    if (!this.ac) return;
    const target = Math.max(0, Math.min(this.chapters.length - 1, k));
    this.ev.onReset?.();
    for (let j = 0; j < target; j++) this.chapters[j].finish?.();
    this.i = target;
    this.abort('seek');
  }
  /** End the tour now. The caller restores the app. */
  stop() {
    if (this.stateV === 'stopped' || this.stateV === 'done') return;
    this.setState('stopped');
    this.abort('stop');
  }

  private abort(reason: string) {
    const ac = this.ac;
    this.ac = null;
    if (this.paused) { this.paused = false; if (this.stateV === 'paused') this.setState('playing'); }
    const w = this.resumeWaiters; this.resumeWaiters = []; w.forEach((f) => f());
    ac?.abort(reason);
  }

  private progress() {
    const before = this.chapters.slice(0, this.i).reduce((s, c) => s + c.ms, 0);
    const cur = this.chapters[this.i]?.ms ?? 0;
    this.ev.onProgress?.(Math.min(1, (before + Math.min(cur, this.elapsedInChapter)) / (this.total || 1)));
  }

  private holdWhilePaused(signal: AbortSignal): Promise<void> {
    if (!this.paused) return Promise.resolve();
    return new Promise((res, rej) => {
      this.resumeWaiters.push(() => (signal.aborted ? rej(new Cancelled()) : res()));
    });
  }

  private ctx(signal: AbortSignal): Ctx {
    const check = () => { if (signal.aborted) throw new Cancelled(); };
    const tween: Ctx['tween'] = async (ms, f, ease = easeInOut) => {
      check();
      let t0 = this.clock.now();
      let done = 0;
      while (done < ms) {
        await new Promise<void>((res, rej) => {
          const id = this.clock.frame(() => { signal.removeEventListener('abort', onAbort); res(); });
          const onAbort = () => { this.clock.cancel(id); rej(new Cancelled()); };
          signal.addEventListener('abort', onAbort, { once: true });
        });
        check();
        if (this.paused) { await this.holdWhilePaused(signal); check(); t0 = this.clock.now() - done; continue; }
        const now = this.clock.now();
        const step = Math.min(now - t0, ms) - done;
        done += step;
        this.elapsedInChapter += step;
        this.progress();
        f(ease(Math.min(1, done / ms)));
      }
    };
    const wait: Ctx['wait'] = (ms) => tween(ms, () => {}, (t) => t);
    const waitFor: Ctx['waitFor'] = (p) => new Promise((res, rej) => {
      if (signal.aborted) { rej(new Cancelled()); return; }
      const onAbort = () => rej(new Cancelled());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then((v) => { signal.removeEventListener('abort', onAbort); res(v); }, (e) => { signal.removeEventListener('abort', onAbort); rej(e); });
    });
    return { tween, wait, waitFor, signal };
  }
}
