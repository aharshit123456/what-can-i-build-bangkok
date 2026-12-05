import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Controls } from './controls';
import type { Watch } from './guideSteps';
import { initialPhase, markSeen, prefersReducedMotion, readSeen, type Phase } from './store';
import { holdBack, revealIn, waitReady } from './reveal';
import { TourPlayer, type TourEnd } from './TourPlayer';
import { Spotlight } from './Spotlight';
import { PROFILE } from '../rules/y10';
import './onboarding.css';

const PHASE0: Phase = typeof location !== 'undefined' ? initialPhase({ search: location.search, seen: readSeen() }) : 'idle';

export interface OnboardingState {
  phase: Phase;
  guideFrom: number;
  nudge: boolean;
  tour(): void;
  guide(from?: number): void;
  idle(nudge?: boolean): void;
  /** bumps when the tour should replay while already in the tour phase */
  runId: number;
  /** false without WebGL (no map): no welcome, no tour; tour() opens the step-by-step guide instead */
  canTour: boolean;
}

/** `map`: is there a map (WebGL)? Without one the welcome card and the tour, which play on the map, are skipped. */
export function useOnboarding(map = true): OnboardingState {
  const [phase, setPhase] = useState<Phase>(() => (map || (PHASE0 !== 'welcome' && PHASE0 !== 'tour') ? PHASE0 : 'idle'));
  const [guideFrom, setGuideFrom] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [runId, setRunId] = useState(0);
  useEffect(() => { if (PHASE0 === 'tour') markSeen(); }, []);
  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(false), 30000);
    return () => clearTimeout(t);
  }, [nudge]);
  const guide = useCallback((from = 0) => { markSeen(); setNudge(false); setGuideFrom(from); setPhase('guide'); }, []);
  const tour = useCallback(() => {
    if (!map) { guide(0); return; }
    markSeen(); setNudge(false); setRunId((r) => r + 1); setPhase('tour');
  }, [map, guide]);
  const idle = useCallback((n = false) => { markSeen(); setNudge(n); setPhase('idle'); }, []);
  return { phase, guideFrom, nudge, tour, guide, idle, runId, canTour: map };
}

/** Everything on top of the tool: welcome card, tour caption bar and end card, guide spotlight, toasts. */
export function Onboarding({ ob, c, watch }: { ob: OnboardingState; c: Controls; watch: Watch }) {
  const reduced = useMemo(prefersReducedMotion, []);
  const [toast, setToast] = useState<{ text: string; replay?: boolean } | null>(null);
  const [ended, setEnded] = useState(false);
  const [leaving, setLeaving] = useState<null | 'tour' | 'other'>(null);

  // quiet the map chrome (legend) while the welcome card or the tour is on screen
  useEffect(() => {
    const on = ob.phase === 'welcome' || ob.phase === 'tour' || ended;
    document.body.classList.toggle('ob-stage', on);
    return () => document.body.classList.remove('ob-stage');
  }, [ob.phase, ended]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // welcome backdrop: the city slowly orbiting the plot, envelopes and designs held back
  useEffect(() => {
    if (ob.phase !== 'welcome') return;
    let alive = true;
    void waitReady(c, 20000).then((ok) => {
      if (!alive || !ok) return;
      holdBack(c);
      if (!reduced) c.setOrbit(true);
    });
    return () => { alive = false; };
  }, [ob.phase, c, reduced]);

  const leaveWelcome = (kind: 'tour' | 'own' | 'explore') => {
    setLeaving(kind === 'tour' ? 'tour' : 'other');
    c.setOrbit(false);
    if (kind !== 'tour') revealIn(c, reduced);
    setTimeout(() => {
      setLeaving(null);
      if (kind === 'tour') ob.tour();
      else if (kind === 'own') ob.guide(1);
      else ob.idle(true);
    }, reduced ? 0 : 320);
  };

  useEffect(() => {
    if (ob.phase !== 'welcome') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') leaveWelcome('explore'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ob.phase]);

  const onTourEnd = useCallback((how: TourEnd) => {
    if (how === 'done') { setEnded(true); return; }
    if (how === 'error') setToast({ text: 'Tour stopped. The tool is ready to use.' });
    if (how === 'timeout') { setToast({ text: 'The map took too long to load, so here is the step-by-step guide instead.' }); ob.guide(0); return; }
    ob.idle(how === 'stopped');
  }, [ob]);

  return (
    <>
      {ob.phase === 'welcome' && (
        <div className={`welcome-scrim${leaving ? ' leaving' : ''}`}>
          <div className={`welcome-card${leaving === 'tour' ? ' to-bar' : ''}`} role="dialog" aria-labelledby="welcome-title">
            <div className="welcome-kicker">Zone {PROFILE.zone} · Bangkok Comprehensive Plan 2556</div>
            <h1 id="welcome-title">What can I build here?</h1>
            <p className="welcome-lede">Draw a plot in Bangkok and see what the law lets you build, in 3D.</p>
            <ul className="welcome-points">
              <li><b>Rules</b> for your plot, with their clauses</li>
              <li><b>3D envelope</b> among the real buildings</li>
              <li><b>20 starter designs</b> checked on your plot, or bring your own</li>
            </ul>
            <div className="welcome-btns">
              <button className="primary" autoFocus onClick={() => leaveWelcome('tour')}>▶ Watch the 40-second tour</button>
              <button onClick={() => leaveWelcome('own')}>Start with my own plot</button>
            </div>
            <button className="link welcome-explore" onClick={() => leaveWelcome('explore')}>Explore on my own →</button>
            <div className="welcome-foot">Concept-stage check, not a permit review.</div>
          </div>
        </div>
      )}

      {ob.phase === 'tour' && !ended && <TourPlayer key={ob.runId} c={c} reduced={reduced} onEnd={onTourEnd} />}

      {ended && (
        <div className="tour-end" role="dialog" aria-label="Tour finished">
          <div className="tour-end-card">
            <h2>Your turn.</h2>
            <p>Check your own plot, or look around this one: 20 starter designs are already checked here.</p>
            <div className="welcome-btns">
              <button className="primary" autoFocus onClick={() => { setEnded(false); ob.guide(1); }}>Start with my own plot</button>
              <button onClick={() => { setEnded(false); ob.idle(true); c.openGallery(true); }}>▦ Browse the designs</button>
            </div>
            <button className="link" onClick={() => { setEnded(false); ob.idle(true); }}>Explore on my own</button>
            <button className="link" onClick={() => { setEnded(false); ob.tour(); }}>↻ Watch again</button>
          </div>
        </div>
      )}

      {ob.phase === 'guide' && (
        <Spotlight
          c={c}
          watch={watch}
          from={ob.guideFrom}
          reduced={reduced}
          onDone={() => { ob.idle(); setToast({ text: 'You’re set.', replay: ob.canTour }); }}
          onSkip={() => ob.idle()}
        />
      )}

      {toast && (
        <div className="ob-toast" role="status">
          {toast.text}
          {toast.replay && <button className="link" onClick={() => { setToast(null); ob.tour(); }}>Replay the tour</button>}
        </div>
      )}
    </>
  );
}

/** The "?" in the panel header (and, for 30 s after "Explore on my own", a "New here?" nudge). */
export function HelpMenu({ ob, onGuide }: { ob: OnboardingState; onGuide?: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.help')) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const busy = ob.phase === 'tour' || ob.phase === 'welcome';
  return (
    <div className="help">
      {ob.nudge && !open && (
        <span className="help-nudge">New here? <button className="link" onClick={() => ob.guide(0)}>Guide</button>{ob.canTour && <> · <button className="link" onClick={ob.tour}>Tour</button></>}</span>
      )}
      <button className="help-btn" aria-label="Help: tour and guide" aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}>?</button>
      {open && (
        <div className="help-menu" role="menu">
          {ob.canTour && <button role="menuitem" onClick={() => { setOpen(false); ob.tour(); }}>▶ Replay the tour <small>40 s</small></button>}
          <button role="menuitem" onClick={() => { setOpen(false); ob.guide(0); }}>☰ Show the guide <small>7 steps</small></button>
          {onGuide && <button role="menuitem" onClick={() => { setOpen(false); onGuide(); }}>§ Rule guide <small>what every code means</small></button>}
        </div>
      )}
    </div>
  );
}
