// Design gallery: every design as a picture card on this plot (spec §4, visual browse). Click to pick; Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SiteResult } from '../engine/types';
import { fmt } from '../engine/limits';
import { USES } from '../rules/uses';
import { firstFail, statusOf, type LibEntry, type Pinned } from '../design/library';
import { DesignThumb, thumbProjection } from './Thumb';
import { RuleChip } from './RuleGuide';

type Tab = 'all' | 'pass' | 'low' | 'high' | 'lesson' | 'mine';
const VERDICT = { pass: 'PASS', conditional: 'CONDITIONAL', fail: 'FAIL', na: 'NOT POSSIBLE HERE' } as const;

export function Gallery({ entries, site, pinned, selected, compare, onPick, onCompare, onClose, onDesignText }: {
  entries: LibEntry[];
  site: SiteResult;
  pinned: Pinned;
  selected: string | null;
  compare: string | null;
  onPick: (id: string) => void;
  onCompare: (id: string) => void;
  onClose: () => void;
  onDesignText: (text: string, from: string, loadPlot: boolean) => void;
}) {
  const [tab, setTab] = useState<Tab>('all');
  const file = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    panel.current?.focus();
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  const maxTop = useMemo(() => Math.max(3, ...entries.map((e) => e.view?.d.topHeight ?? 0)), [entries]);
  const P = useMemo(() => thumbProjection(site, maxTop), [site, maxTop]);
  const mine = entries.filter((e) => e.source === 'mine');
  const tabs: [Tab, string, number][] = ([
    ['all', 'All', entries.length],
    ['pass', 'Passing', entries.filter((e) => e.family !== 'lesson' && statusOf(e) === 'pass').length],
    ['low', 'Low-rise', entries.filter((e) => e.family === 'low').length],
    ['high', 'High-rise', entries.filter((e) => e.family === 'high').length],
    ['lesson', 'Common mistakes', entries.filter((e) => e.family === 'lesson').length],
    ['mine', 'My designs', mine.length],
  ] as [Tab, string, number][]).filter(([k, , n]) => k !== 'mine' || n > 0);
  const shown = entries.filter((e) => {
    if (tab === 'pass') return e.family !== 'lesson' && statusOf(e) === 'pass';
    if (tab === 'low' || tab === 'high' || tab === 'lesson') return e.family === tab;
    if (tab === 'mine') return e.source === 'mine';
    return true;
  });
  const pinnedIds = new Set([pinned.low?.id, pinned.high?.id].filter(Boolean));
  return (
    <div className="gallery-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="gallery" role="dialog" aria-modal="true" aria-labelledby="gallery-title" tabIndex={-1} ref={panel}>
        <header className="g-head">
          <div>
            <h2 id="gallery-title">Design gallery</h2>
            <div className="g-sub">
              {entries.length} designs placed on this plot ({fmt(site.plotArea)} m², road {site.W.toFixed(1)} m, {USES[site.options.use].label.toLowerCase()}) and checked against every rule. Drawn to the same scale; the red line is the road side.
            </div>
          </div>
          <button className="g-close" onClick={onClose} aria-label="Close the gallery">×</button>
        </header>
        <div className="g-tabs" role="tablist">
          {tabs.map(([k, t, n]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t} <span>{n}</span></button>
          ))}
          <span className="g-spacer" />
          <button className="g-import" onClick={() => file.current?.click()} title="A .bkk-design.json from the gallery, an agent or another tool">＋ Import a design file…</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { onDesignText(await f.text(), f.name, true); onClose(); } }} />
        </div>
        <div className="g-grid">
          {shown.map((e) => {
            const st = statusOf(e);
            const d = e.view?.d ?? null;
            const ff = firstFail(e);
            const isSel = selected === e.id, isCmp = compare === e.id;
            return (
              <div key={e.id} className={`g-card s-${st}${isSel ? ' sel' : ''}${isCmp ? ' cmp' : ''}${e.family === 'lesson' ? ' lesson' : ''}`}>
                <button className="g-pick" disabled={!e.view} onClick={() => { onPick(e.id); onClose(); }} aria-label={`Show ${e.name}`}>
                  <DesignThumb d={d} site={site} P={P} failing={st === 'fail'} selected={isSel} />
                  <span className={`g-verdict ${st}`}>{VERDICT[st]}</span>
                  {pinnedIds.has(e.id) && <span className="g-pin" title={pinned.highNote && e.id === pinned.high?.id ? pinned.highNote : 'Pinned: the best design that passes in its group'}>★ {pinned.highNote && e.id === pinned.high?.id ? 'next best (no tower passes)' : `best ${d?.regime === 'HIGH' ? 'high-rise' : 'low-rise'}`}</span>}
                  {e.family === 'lesson' && <span className="g-lesson">common mistake</span>}
                  {e.source === 'mine' && <span className="g-mine">my design</span>}
                </button>
                <div className="g-body">
                  <div className="g-name">{e.name}</div>
                  <div className="g-intent">{e.intent}</div>
                  {d && d.floors.length ? (
                    <div className="g-facts">
                      <span><b>{d.floors.length}</b> storeys</span>
                      <span><b>{d.topHeight.toFixed(0)}</b> m</span>
                      <span><b>{fmt(d.countedGfa)}</b> m²</span>
                      <span>FAR <b>{d.stats.far.toFixed(2)}</b></span>
                      {d.stats.units > 0 && <span><b>{d.stats.units}</b> units</span>}
                    </div>
                  ) : (
                    <div className="g-why">{e.notApplicable ?? e.error ?? e.view?.v.headline ?? ''}</div>
                  )}
                  {ff && d && d.floors.length > 0 && (() => {
                    const ids = e.view!.d.checklist.filter((r) => r.status === 'fail').map((r) => r.id);
                    return <div className="g-why" title={e.view!.d.checklist.filter((r) => r.status === 'fail').map((r) => `${r.id} ${r.label}: ${r.actual}`).join('\n')}>fails {ids.slice(0, 5).map((id) => <RuleChip key={id} code={id} />)}{ids.length > 5 ? ` +${ids.length - 5}` : ''}</div>;
                  })()}
                  {e.view && selected && selected !== e.id && (
                    <button className={`g-cmp${isCmp ? ' on' : ''}`} onClick={() => { onCompare(e.id); onClose(); }}>{isCmp ? 'comparing' : '⇄ compare with selected'}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <footer className="g-foot">Click a design to see it in 3D with its full checklist. Esc closes.</footer>
      </div>
    </div>
  );
}
