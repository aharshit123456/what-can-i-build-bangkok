import { useEffect, useRef, useState } from 'react';
import type { Controls } from './controls';
import { GUIDE, type Watch } from './guideSteps';

interface Box { x: number; y: number; w: number; h: number }
const PAD = 6;
const MOBILE = 820;

/**
 * The step-by-step guide: a dim with a rounded cut-out that glides to each target, and a tip card beside it.
 * The page underneath stays clickable; a step moves on by itself when its action is done.
 */
export function Spotlight({ c, watch, from, reduced, onDone, onSkip }: {
  c: Controls; watch: Watch; from: number; reduced: boolean; onDone: () => void; onSkip: () => void;
}) {
  const [i, setI] = useState(Math.max(0, Math.min(GUIDE.length - 1, from)));
  const [ticked, setTicked] = useState(false);
  const step = GUIDE[i];
  const last = i === GUIDE.length - 1;
  const entry = useRef<Watch | null>(null);
  const watchRef = useRef(watch);
  watchRef.current = watch;
  const hole = useRef<SVGRectElement>(null);
  const ring = useRef<SVGRectElement>(null);
  const tip = useRef<HTMLDivElement>(null);

  const go = (k: number) => { setTicked(false); if (k >= GUIDE.length) onDone(); else setI(Math.max(0, k)); };

  // entering a step: do its small helper action, bring the target into view, then note the state to compare with
  useEffect(() => {
    entry.current = null;
    try { step.onEnter?.(c); } catch { /* the guide never blocks on a helper */ }
    const el = document.querySelector(`[data-guide="${step.target}"]`);
    el?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    const t = setTimeout(() => { entry.current = watchRef.current; }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // the user did it: tick, then glide on
  useEffect(() => {
    if (ticked || !entry.current || !step.advance) return;
    if (step.advance(entry.current, watch)) setTicked(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, ticked, i]);
  useEffect(() => {
    if (!ticked) return;
    const t = setTimeout(() => go(i + 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticked, i]);

  // track the target every frame (it scrolls with the panel, resizes, re-renders) and ease the cut-out towards it
  useEffect(() => {
    let raf = 0;
    let cur: Box | null = null;
    const loop = () => {
      const vw = innerWidth, vh = innerHeight;
      const el = document.querySelector(`[data-guide="${GUIDE[i].target}"]`) as HTMLElement | null;
      const r = el?.getBoundingClientRect();
      // clip to the visible part of the scrolling panel
      const panelEl = el?.closest('.panel');
      const panel = panelEl?.getBoundingClientRect();
      // below the panel's sticky header, unless the target is in it
      const head = panelEl && !el?.closest('header') ? panelEl.querySelector(':scope > header')?.getBoundingClientRect() : undefined;
      let tgt: Box;
      if (r && r.width > 0 && r.height > 0) {
        let y0 = r.top, y1 = r.bottom;
        if (panel) { y0 = Math.max(y0, head ? head.bottom : panel.top); y1 = Math.min(y1, panel.bottom); }
        tgt = { x: r.left - PAD, y: y0 - PAD, w: r.width + 2 * PAD, h: Math.max(0, y1 - y0) + 2 * PAD };
      } else {
        tgt = { x: vw / 2, y: vh / 2, w: 0, h: 0 };
      }
      const k = reduced || !cur ? 1 : 0.2;
      cur = cur ? { x: cur.x + (tgt.x - cur.x) * k, y: cur.y + (tgt.y - cur.y) * k, w: cur.w + (tgt.w - cur.w) * k, h: cur.h + (tgt.h - cur.h) * k } : tgt;
      for (const node of [hole.current, ring.current]) {
        if (!node) continue;
        node.setAttribute('x', cur.x.toFixed(1));
        node.setAttribute('y', cur.y.toFixed(1));
        node.setAttribute('width', Math.max(0, cur.w).toFixed(1));
        node.setAttribute('height', Math.max(0, cur.h).toFixed(1));
      }
      const t = tip.current;
      if (t && vw > MOBILE) {
        const tw = t.offsetWidth, th = t.offsetHeight;
        let left: number, top: number;
        if (tgt.w === 0) { left = (vw - tw) / 2; top = (vh - th) / 2; }
        else if (tgt.x - tw - 18 > 8) { left = tgt.x - tw - 18; top = tgt.y + tgt.h / 2 - th / 2; }
        else if (tgt.y + tgt.h + th + 18 < vh) { left = tgt.x + tgt.w / 2 - tw / 2; top = tgt.y + tgt.h + 14; }
        else { left = tgt.x + tgt.w / 2 - tw / 2; top = tgt.y - th - 14; }
        left = Math.max(10, Math.min(vw - tw - 10, left));
        top = Math.max(10, Math.min(vh - th - 10, top));
        t.style.transform = `translate(${left.toFixed(0)}px, ${top.toFixed(0)}px)`;
      } else if (t) t.style.transform = '';
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [i, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onSkip(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  return (
    <div className="spot" aria-live="polite">
      <svg className="spot-dim" width="100%" height="100%" aria-hidden="true">
        <defs>
          <mask id="spot-mask">
            <rect width="100%" height="100%" fill="white" />
            <rect ref={hole} rx="10" fill="black" />
          </mask>
        </defs>
        <rect width="100%" height="100%" mask="url(#spot-mask)" className="spot-fill" />
        <rect ref={ring} rx="10" className={`spot-ring${ticked ? ' done' : ''}`} />
      </svg>
      <div ref={tip} key={i} className="spot-tip" role="dialog" aria-label={step.title}>
        <div className="spot-n">Step {i + 1} of {GUIDE.length}
          <span className="spot-pips">{GUIDE.map((_, k) => <i key={k} className={k < i ? 'past' : k === i ? 'on' : ''} />)}</span>
        </div>
        <h3>{step.title}{ticked && <span className="spot-tick" aria-label="done">✓</span>}</h3>
        <p>{step.body}</p>
        {step.doThis && <div className={`spot-do${ticked ? ' done' : ''}`}>{ticked ? 'Nice, that’s it.' : `→ ${step.doThis}`}</div>}
        <div className="spot-btns">
          <button className="link" onClick={onSkip}>Skip guide</button>
          <span className="grow" />
          {i > 0 && <button onClick={() => go(i - 1)}>Back</button>}
          <button className="primary" onClick={() => go(i + 1)}>{last ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
