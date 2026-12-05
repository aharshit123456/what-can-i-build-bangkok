import { describe, expect, it } from 'vitest';
import { Director, type Chapter, type Clock } from './director';
import { initialPhase } from './store';
import { GUIDE, type Watch } from './guideSteps';

/** A hand-driven clock: frames fire only when the test calls tick(). */
function fakeClock() {
  let now = 0;
  let q: { id: number; cb: () => void }[] = [];
  let n = 0;
  const clock: Clock = {
    now: () => now,
    frame: (cb) => { q.push({ id: ++n, cb }); return n; },
    cancel: (id) => { q = q.filter((f) => f.id !== id); },
  };
  const tick = async (ms = 16) => {
    now += ms;
    const run = q; q = [];
    run.forEach((f) => f.cb());
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { clock, tick, run: async (ms: number) => { for (let t = 0; t < ms; t += 16) await tick(16); } };
}

function chapters(log: string[], k = 3, ms = 100): Chapter[] {
  return Array.from({ length: k }, (_, i) => ({
    id: `c${i}`, ms, caption: () => `c${i}`,
    async run(ctx) { log.push(`start ${i}`); await ctx.tween(ms, () => {}); log.push(`end ${i}`); },
    finish() { log.push(`finish ${i}`); },
  }));
}

describe('Director', () => {
  it('plays chapters in order and ends done', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log), {}, clock);
    const p = d.play();
    await run(500);
    await p;
    expect(log).toEqual(['start 0', 'end 0', 'start 1', 'end 1', 'start 2', 'end 2']);
    expect(d.state).toBe('done');
  });

  it('holds still while paused and continues on resume', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log, 1), {}, clock);
    const p = d.play();
    await run(40);
    d.pause();
    await run(1000);
    expect(log).toEqual(['start 0']);
    d.resume();
    await run(200);
    await p;
    expect(log).toEqual(['start 0', 'end 0']);
  });

  it('skip finishes the current chapter and moves on', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log, 2), {}, clock);
    const p = d.play();
    await run(30);
    d.skip();
    await run(300);
    await p;
    expect(log).toEqual(['start 0', 'finish 0', 'start 1', 'end 1']);
  });

  it('stop cancels pending tweens, runs no finish, and ends stopped', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log, 3), {}, clock);
    const p = d.play();
    await run(30);
    d.stop();
    await p;
    await run(500);
    expect(log).toEqual(['start 0']);
    expect(d.state).toBe('stopped');
  });

  it('stop while paused still ends the tour', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log, 2), {}, clock);
    const p = d.play();
    await run(30);
    d.pause();
    d.stop();
    await p;
    expect(d.state).toBe('stopped');
  });

  it('seek resets the scene, fast-forwards earlier chapters, then plays from the target', async () => {
    const log: string[] = [];
    const { clock, run } = fakeClock();
    const d = new Director(chapters(log, 3), { onReset: () => log.push('reset') }, clock);
    const p = d.play();
    await run(30);
    d.seek(2);
    await run(300);
    await p;
    expect(log).toEqual(['start 0', 'reset', 'finish 0', 'finish 1', 'start 2', 'end 2']);
  });

  it('a chapter that throws stops the tour and reports the error', async () => {
    const { clock, run } = fakeClock();
    const errs: unknown[] = [];
    const d = new Director([{ id: 'x', ms: 10, caption: () => '', run: async () => { throw new Error('boom'); } }], { onError: (e) => errs.push(e) }, clock);
    const p = d.play();
    await run(50);
    await p;
    expect(d.state).toBe('stopped');
    expect(String(errs[0])).toContain('boom');
  });
});

describe('initialPhase', () => {
  it('shows the welcome on a first visit only', () => {
    expect(initialPhase({ search: '', seen: false })).toBe('welcome');
    expect(initialPhase({ search: '', seen: true })).toBe('idle');
  });
  it('shows the welcome when storage is blocked', () => {
    expect(initialPhase({ search: '', seen: null })).toBe('welcome');
  });
  it('never shows the welcome on a share link', () => {
    expect(initialPhase({ search: '?plot=1,2;3,4;5,6', seen: false })).toBe('idle');
  });
  it('?tour=1 forces the tour, ?onboarding=0 switches everything off', () => {
    expect(initialPhase({ search: '?tour=1', seen: true })).toBe('tour');
    expect(initialPhase({ search: '?tour=1&onboarding=0', seen: false })).toBe('idle');
    expect(initialPhase({ search: '?onboarding=0', seen: false })).toBe('idle');
  });
});

describe('guide steps', () => {
  const base: Watch = { use: 'condo', plotKey: 'a', w: 6, selected: null, assumptionsKey: '{}' };
  const step = (id: string) => GUIDE.find((s) => s.id === id)!;
  it('has seven steps, each with a target', () => {
    expect(GUIDE).toHaveLength(7);
    for (const s of GUIDE) expect(s.target).toBeTruthy();
  });
  it('each step moves on only for its own action', () => {
    const cases: [string, Partial<Watch>][] = [
      ['type', { use: 'hotel' }],
      ['plot', { plotKey: 'b' }],
      ['road', { w: 12 }],
      ['designs', { selected: 'A' }],
      ['library', { selected: 'H-point-tower' }],
      ['assumptions', { assumptionsKey: '{"farBonus":0.2}' }],
    ];
    for (const [id, change] of cases) {
      const s = step(id);
      expect(s.advance!(base, { ...base, ...change }), id).toBe(true);
      expect(s.advance!(base, base), `${id} unchanged`).toBe(false);
      // other steps' actions don't count
      // opening a starter also counts as opening a design
      for (const [other, ch] of cases) if (other !== id && !(id === 'designs' && other === 'library')) expect(s.advance!(base, { ...base, ...ch }), `${id} vs ${other}`).toBe(false);
    }
    expect(step('share').advance).toBeUndefined();
  });
});
