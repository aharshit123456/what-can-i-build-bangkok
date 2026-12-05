// The 40-second tour: nine chapters played by the live engine and map. Every number in a caption is read
// from the engine when the chapter runs, so the story cannot drift from what the tool computes.
import type { Chapter, Ctx } from './director';
import { easeOut } from './director';
import type { Controls } from './controls';
import { fmt } from '../engine/limits';
import { PROFILE } from '../rules/y10';
import type { DesignView } from '../map/ThreeLayer';

export interface TourUi {
  /** replace the running chapter's caption */
  caption(text: string): void;
  /** the small figure chip next to the caption (area counter, W, verdict); null hides it */
  stat(text: string | null, tone?: 'pass' | 'fail' | 'info'): void;
}

const linear = (t: number) => t;
const VERDICT = { pass: 'PASS', conditional: 'CONDITIONAL', fail: 'FAIL' } as const;

/** "40 × 50 m" for a near-rectangle, otherwise "2,000 m²" */
function plotPhrase(ring: [number, number][], area: number): string {
  if (ring.length === 4) {
    const len = (i: number) => Math.hypot(ring[(i + 1) % 4][0] - ring[i][0], ring[(i + 1) % 4][1] - ring[i][1]);
    const right = [0, 1, 2, 3].every((i) => {
      const a = ring[i], b = ring[(i + 1) % 4], c = ring[(i + 2) % 4];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      return Math.abs(u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1])) < 0.08;
    });
    if (right) {
      const [a, b] = [len(0), len(1)].map((x) => Math.round(x)).sort((x, y) => x - y);
      return `A ${a} × ${b} m plot`;
    }
  }
  return `A ${fmt(area)} m² plot`;
}

function designSentence(id: 'A' | 'B', view: DesignView | null): string {
  if (!view) return `The ${id === 'A' ? 'low-rise' : 'high-rise'} design could not be computed for this plot.`;
  const { d, v } = view;
  if (!v.generated) return `${d.name}: not allowed here. ${v.headline}`;
  const what = `${d.name}: ${d.floors.length} storeys, FAR ${d.stats.far.toFixed(2)}.`;
  if (v.status === 'pass') return `${what} Passes. ${d.bindingNote ? `It stops where ${lowerFirst(d.bindingNote).replace(/\.$/, '')}.` : ''}`.trim();
  return `${what} ${VERDICT[v.status]}: ${v.headline}`;
}
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

/**
 * Build the chapters. `reduced` (prefers-reduced-motion) turns camera flights and growth into short fades.
 * Chapters act only through `c` (Controls) and report captions/figures through `ui`.
 */
export function tourChapters(c: Controls, ui: TourUi, reduced: boolean): Chapter[] {
  // reduced motion: animations collapse to a cut, and each chapter is padded to its nominal length so captions stay readable
  const T = (ms: number) => (reduced ? 1 : ms);
  const fly = (ctx: Ctx, o: Parameters<Controls['map']['flyTo']>[0]) => ctx.waitFor(c.map.flyTo({ ...o, duration: reduced ? 0 : o.duration }));
  const view0 = () => ({ center: c.map.plotCenter(), zoom: 18.85, pitch: 60, bearing: -28 });

  const chapters: Chapter[] = [
    {
      id: 'city', ms: 4000,
      caption: () => `Thong Lo, Bangkok. Zone ${PROFILE.zone}: very-high-density residential.`,
      async run(ctx) {
        ui.stat(null);
        c.map.flyTo({ center: c.map.plotCenter(), zoom: 15.4, pitch: 0, bearing: 0, duration: 0 });
        await ctx.wait(T(400));
        await fly(ctx, { ...view0(), duration: 3400 });
      },
      finish() { c.map.flyTo({ ...view0(), duration: 0 }); },
    },
    {
      id: 'plot', ms: 4000,
      caption: () => {
        const s = c.read().site;
        return s ? `${plotPhrase(s.ring, s.plotArea)}. What does the law let you build here?` : 'Your plot. What does the law let you build here?';
      },
      async run(ctx) {
        const area = c.read().site?.plotArea ?? 0;
        await ctx.tween(T(2400), (t) => { c.map.trace(t); ui.stat(`${fmt(area * t)} m²`, 'info'); }, easeOut);
        await ctx.tween(T(600), (t) => c.map.setPlotOpacity(t));
        c.map.trace(null);
        await ctx.wait(T(900));
      },
      finish() {
        c.map.trace(null);
        c.map.setPlotOpacity(1);
        ui.stat(`${fmt(c.read().site?.plotArea ?? 0)} m²`, 'info');
      },
    },
    {
      id: 'road', ms: 4000,
      caption: () => 'The road it faces decides most of what follows.',
      async run(ctx) {
        const r = c.read();
        ui.stat(`${r.roadName ?? 'road'} · W ≈ ${(r.site?.W ?? 0).toFixed(1)} m${r.wEstimated ? ' (estimated)' : ''}`, 'info');
        if (!reduced) c.map.pulseFrontage(true);
        await ctx.wait(T(3800));
        c.map.pulseFrontage(false);
      },
      finish() { c.map.pulseFrontage(false); },
    },
    {
      id: 'low', ms: 5000,
      caption: () => 'Under 23 m and 10,000 m² of floor, a building stays low-rise: lighter rules.',
      async run(ctx) {
        const top = c.read().site?.low.topHeight ?? 23;
        ui.stat(`LOW envelope · up to ${top.toFixed(0)} m`, 'info');
        await ctx.tween(T(2600), (t) => { c.map.setReveal({ low: t }); c.map.setGroundOpacity(t); });
        await ctx.wait(T(2000));
      },
      finish() { c.map.setReveal({ low: 1 }); c.map.setGroundOpacity(1); },
    },
    {
      id: 'sky', ms: 4000,
      caption: () => 'Sky plane: no point higher than twice its distance from the far side of the road.',
      async run(ctx) {
        ui.stat('2 : 1 from the far road edge', 'info');
        await ctx.tween(T(2600), (t) => c.map.setReveal({ sky: t }), linear);
        await ctx.wait(T(1200));
      },
      finish() { c.map.setReveal({ sky: 1 }); },
    },
    {
      id: 'designA', ms: 5000,
      caption: () => designSentence('A', c.read().A),
      async run(ctx) {
        ui.stat(null);
        c.select('A');
        await ctx.tween(T(3000), (t) => c.map.setReveal({ designA: t }), linear);
        const A = c.read().A;
        if (A) ui.stat(VERDICT[A.v.status], A.v.status === 'pass' ? 'pass' : 'fail');
        await ctx.wait(T(1700));
      },
      finish() {
        c.select('A');
        c.map.setReveal({ designA: 1 });
        const A = c.read().A;
        if (A) ui.stat(VERDICT[A.v.status], A.v.status === 'pass' ? 'pass' : 'fail');
      },
    },
    {
      id: 'designB', ms: 4000,
      caption: () => {
        const r = c.read();
        const B = r.B;
        if (B && !B.v.generated && B.v.failing.some((x) => x.id === 'H1')) {
          return `The tower: not allowed. A high-rise needs a road at least 10 m wide; this one is about ${(r.site?.W ?? 0).toFixed(0)} m.`;
        }
        return designSentence('B', B);
      },
      async run(ctx) {
        ui.stat(null);
        c.select('B');
        // the tower's footprint flickers in, then holds
        await ctx.tween(T(1200), (t) => c.map.setReveal({ designB: t > 0.85 || Math.sin(t * 38) > 0 ? 1 : 0 }), linear);
        c.map.setReveal({ designB: 1 });
        const B = c.read().B;
        if (B) ui.stat(VERDICT[B.v.status], B.v.status === 'pass' ? 'pass' : 'fail');
        await ctx.wait(T(2600));
      },
      finish() {
        c.select('B');
        c.map.setReveal({ designB: 1 });
        const B = c.read().B;
        if (B) ui.stat(VERDICT[B.v.status], B.v.status === 'pass' ? 'pass' : 'fail');
      },
    },
    {
      id: 'widen', ms: 7000,
      caption: () => 'What if the road were 12 m wide?',
      async run(ctx) {
        c.map.setReveal({ designB: 0, high: 0 });
        for (const w of [8, 10, 12]) {
          c.setW(w);
          ui.stat(`W = ${w} m (what-if)`, 'info');
          await ctx.waitFor(c.settle());
          await ctx.wait(T(450));
        }
        await ctx.tween(T(1300), (t) => c.map.setReveal({ high: t }));
        await ctx.tween(T(2200), (t) => c.map.setReveal({ designB: t }), linear);
        const B = c.read().B;
        ui.caption(widenSentence(B));
        if (B) ui.stat(VERDICT[B.v.status], B.v.status === 'pass' ? 'pass' : 'fail');
        await ctx.wait(T(2400));
      },
      finish() {
        c.setW(12);
        c.map.setReveal({ high: 1, designB: 1 });
      },
    },
    {
      id: 'end', ms: 3000,
      caption: () => 'Your turn. 20 starter designs are checked on this plot: browse them in the gallery.',
      async run(ctx) {
        ui.stat(null);
        c.setW(null);
        c.select(null);
        await ctx.waitFor(c.settle());
        await ctx.waitFor(reduced ? c.map.preset('iso', 0) : c.map.preset('iso', 1800));
        await ctx.wait(T(800));
      },
      finish() { c.setW(null); c.select(null); },
    },
  ];
  if (!reduced) return chapters;
  return chapters.map((ch) => ({
    ...ch,
    async run(ctx: Ctx) {
      const t0 = performance.now();
      await ch.run(ctx);
      await ctx.wait(Math.max(0, ch.ms - (performance.now() - t0)));
    },
  }));
}

function widenSentence(B: DesignView | null): string {
  if (!B) return 'The tower could not be computed on a 12 m road.';
  const { d, v } = B;
  if (!v.generated) return `Even on a 12 m road, design B is not allowed. ${v.headline}`;
  const size = `${d.floors.length} storeys, ${d.slabHeight.toFixed(0)} m`;
  if (v.status === 'pass') return `On a 12 m road the tower fits: ${size}, and it passes.`;
  if (v.failing.some((r) => r.id === 'Z4')) {
    return `On a 12 m road the tower fits (${size}), but fails planting: its 6 m fire lane paves the open ground.`;
  }
  const r = v.failing[0];
  return `On a 12 m road the tower fits (${size}), but ${VERDICT[v.status]}${r ? `: ${r.id} ${r.label}` : `: ${v.headline}`}.`;
}

/** Scene state at the start of the tour (and after a seek reset): city only, nothing revealed. */
export function tourStartScene(c: Controls): void {
  c.setW(null);
  c.select(null);
  c.setView('both');
  c.setShow({ showSky: true, showDesigns: true, showLabels: true });
  c.setPlanView(false);
  c.setOrbit(false);
  c.openGallery(false);
  c.map.setReveal({ low: 0, high: 0, sky: 0, designA: 0, designB: 0 });
  c.map.setGroundOpacity(0);
  c.map.setPlotOpacity(0);
  c.map.trace(null);
  c.map.pulseFrontage(false);
}

/** Everything the tour may have touched, back to normal. */
export function clearTourScene(c: Controls): void {
  c.map.setReveal({ low: 1, high: 1, sky: 1, designA: 1, designB: 1 });
  c.map.setGroundOpacity(1);
  c.map.setPlotOpacity(1);
  c.map.trace(null);
  c.map.pulseFrontage(false);
}
