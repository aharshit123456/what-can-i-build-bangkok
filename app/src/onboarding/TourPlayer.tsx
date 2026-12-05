import { useEffect, useRef, useState } from 'react';
import { Director, type DirectorState } from './director';
import type { Controls } from './controls';
import { tourChapters, tourStartScene, clearTourScene } from './tourScript';
import { waitReady } from './reveal';

export type TourEnd = 'done' | 'stopped' | 'error' | 'timeout';
const N_CHAPTERS = 9;

/** Plays the tour and shows the caption bar. Restores the app before calling onEnd, whatever happens. */
export function TourPlayer({ c, reduced, onEnd }: { c: Controls; reduced: boolean; onEnd: (how: TourEnd) => void }) {
  const [idx, setIdx] = useState(-1);
  const [caption, setCaption] = useState('Loading the map…');
  const [stat, setStat] = useState<{ t: string; tone: string } | null>(null);
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<DirectorState>('idle');
  const dir = useRef<Director | null>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    let alive = true;
    let finalized = false;
    let errored = false;
    let unsub = () => {};
    let snap: ReturnType<Controls['snapshot']> | null = null;
    const finalize = () => {
      if (finalized || !snap) return;
      finalized = true;
      unsub();
      clearTourScene(c);
      c.restore(snap);
    };
    void (async () => {
      const ok = await waitReady(c, 10000);
      if (!alive) return;
      if (!ok) { endRef.current('timeout'); return; }
      snap = c.snapshot();
      tourStartScene(c);
      const d = new Director(
        tourChapters(c, { caption: setCaption, stat: (t, tone = 'info') => setStat(t ? { t, tone } : null) }, reduced),
        {
          onChapter: (i, ch) => { setIdx(i); setCaption(ch.caption()); },
          onProgress: setProgress,
          onState: setState,
          onError: (e) => { errored = true; console.error('[tour] stopped:', e); },
          onReset: () => tourStartScene(c),
        },
      );
      dir.current = d;
      if (import.meta.env.DEV) (window as unknown as { __tour: Director }).__tour = d; // test scripts pause around screenshots
      unsub = c.map.onUserInteract(() => d.pause());
      await d.play();
      if (!alive) return;
      const how: TourEnd = d.state === 'done' ? 'done' : errored ? 'error' : 'stopped';
      finalize();
      if (how !== 'done') void c.map.preset('fit', reduced ? 0 : 900);
      endRef.current(how);
    })();
    return () => { alive = false; dir.current?.stop(); finalize(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keyboard: Space pause/resume, Esc skip the tour, ← → chapters; any press in the panel pauses
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    const onKey = (e: KeyboardEvent) => {
      const d = dir.current;
      if (!d || typing(e.target)) return;
      if (e.key === ' ') { e.preventDefault(); d.toggle(); }
      else if (e.key === 'Escape') { e.preventDefault(); d.stop(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); d.skip(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); d.seek(d.index - 1); }
    };
    const onPanel = (e: PointerEvent) => { if ((e.target as HTMLElement).closest?.('.panel')) dir.current?.pause(); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPanel, true);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPanel, true); };
  }, []);

  const paused = state === 'paused';
  return (
    <div className={`tour-bar${paused ? ' paused' : ''}`} role="region" aria-label="Guided tour" aria-live="polite">
      <div className="tour-progress"><i style={{ transform: `scaleX(${progress})` }} /></div>
      <div className="tour-main">
        <span className="tour-step">{idx >= 0 ? `${idx + 1}/${N_CHAPTERS}` : '…'}</span>
        <p key={`${idx}:${caption}`} className="tour-caption">{caption}</p>
        {stat && <span key={`${idx}:${stat.tone}`} className={`tour-stat ${stat.tone}`}>{stat.t}</span>}
      </div>
      <div className="tour-ctl">
        <button aria-label="Previous chapter" onClick={() => dir.current?.seek(dir.current.index - 1)} disabled={idx <= 0}>‹</button>
        <button aria-label={paused ? 'Play' : 'Pause'} className="tour-play" onClick={() => dir.current?.toggle()}>{paused ? '▶' : '❚❚'}</button>
        <button aria-label="Next chapter" onClick={() => dir.current?.skip()} disabled={idx < 0}>›</button>
        <div className="tour-dots">
          {Array.from({ length: N_CHAPTERS }, (_, i) => (
            <button key={i} aria-label={`Chapter ${i + 1}`} className={i === idx ? 'on' : i < idx ? 'past' : ''} onClick={() => dir.current?.seek(i)} />
          ))}
        </div>
        <span className="tour-keys">{paused ? 'paused · Space to play' : 'Space pause · ← → chapters'}</span>
        <button className="tour-skip" onClick={() => dir.current?.stop()}>Skip tour ✕</button>
      </div>
    </div>
  );
}
