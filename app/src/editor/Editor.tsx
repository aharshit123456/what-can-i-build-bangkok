// Guided editor panel (design-library spec §5): four steps, live check, deterministic fixes, undo/redo.
import { useMemo, useRef, useState } from 'react';
import type { SiteResult, EngineOptions } from '../engine/types';
import type { DesignView } from '../map/ThreeLayer';
import { fmt } from '../engine/limits';
import { Y10 } from '../rules/y10';
import { USES, USE_ORDER, type BuildingUse } from '../rules/uses';
import { RuleChip, WithChips } from '../ui/RuleGuide';
import { BandList } from './BandList';
import { suggestFixes, type Fix } from './fixes';
import { selectionOf, type EditorApi, type EditorStep } from './useEditor';
import { rotateBands } from './transform';
import { angleLabel } from './useRotate';
import type { LibEntry } from '../design/library';
import './editor.css';

const STEPS: [EditorStep, string][] = [[1, 'Start from'], [2, 'Shape the bands'], [3, 'Units & parking'], [4, 'Check']];
const ST = { pass: '✓', fail: '✗', flag: '!', info: 'i' } as const;

export function Editor({ site, ed, view, starts, options, onOptions, onStartPreset, onStartBlank, onImportText, onSave, onDiscard, notice, onNotice, rotating, onRotateKey }: {
  site: SiteResult;
  ed: EditorApi;
  view: DesignView | null;
  /** designs to start from (presets and My designs that were checked on this plot) */
  starts: LibEntry[];
  options: EngineOptions;
  onOptions: (o: EngineOptions) => void;
  onStartPreset: (id: string) => void;
  onStartBlank: () => void;
  onImportText: (text: string, name: string) => void;
  onSave: () => void;
  onDiscard: () => void;
  /** a message from outside (an import that failed) */
  notice?: string | null;
  onNotice?: () => void;
  /** the angle shown while rotating on the map (R), null otherwise */
  rotating?: number | null;
  /** start rotating on the map, as the R key does */
  onRotateKey?: () => void;
}) {
  const s = ed.session!, d = ed.design!;
  const [msg, setMsg] = useState<{ text: string; undo?: boolean } | null>(null);
  const [pick, setPick] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [deg, setDeg] = useState(0);
  const sel = selectionOf(s);
  const selName = sel === 'all' ? 'building' : d.bands[sel]?.name ?? 'band';
  const turn = (a: number) => { if (!a || !d.bands.length) return; ed.set(rotateBands(d, sel, a), `Rotate ${selName} ${angleLabel(a)}`); };
  const file = useRef<HTMLInputElement>(null);
  const r = view?.d ?? null, v = view?.v ?? null;
  const fixes = useMemo(() => (r ? suggestFixes(site, d, r) : []), [site, d, r]);
  const fixesFor = (row: string) => fixes.filter((f) => f.row === row);
  const failing = v?.rows.filter((x) => x.status === 'fail') ?? [];
  const apply = (f: Fix) => { if (!f.apply) return; ed.set(f.apply(d), f.title); setMsg({ text: `Applied: ${f.title}.`, undo: true }); };
  const regimeWhy = r ? (r.regime === 'HIGH'
    ? (r.slabHeight >= Y10.highRiseSlab ? `roof slab ${r.slabHeight.toFixed(1)} m ≥ ${Y10.highRiseSlab} m` : `floor area ${fmt(r.totalFloorArea)} m² ≥ ${fmt(Y10.elbGfa)} m²`)
    : `slab ${r.slabHeight.toFixed(1)} m < ${Y10.highRiseSlab} m and ${fmt(r.totalFloorArea)} m² < ${fmt(Y10.elbGfa)} m²`) : '';
  return (
    <aside className="panel editor" aria-label="Design editor">
      <header className="ed-head">
        <div className="ed-title">
          <span className="ed-kicker">Design editor</span>
          <input className="ed-dname" value={d.name} aria-label="Design name" onChange={(e) => ed.set({ ...d, name: e.target.value }, { merge: true })} />
        </div>
        <div className="ed-actions">
          <button onClick={ed.undo} disabled={!s.h.past.length} title={ed.undoLabel ? `Undo: ${ed.undoLabel} (Ctrl/Cmd+Z)` : 'Nothing to undo'} aria-label={ed.undoLabel ? `Undo: ${ed.undoLabel}` : 'Undo'}>↶</button>
          <button onClick={ed.redo} disabled={!s.h.future.length} title={ed.redoLabel ? `Redo: ${ed.redoLabel} (Shift+Ctrl/Cmd+Z)` : 'Nothing to redo'} aria-label={ed.redoLabel ? `Redo: ${ed.redoLabel}` : 'Redo'}>↷</button>
          <button className="primary" onClick={onSave} title="Keep it under My designs for this plot">{s.savedId && !s.dirty ? 'Saved ✓' : 'Save to My designs'}</button>
          {s.dirty && confirmDiscard
            ? <><button className="danger" onClick={onDiscard}>Discard changes</button><button onClick={() => setConfirmDiscard(false)}>Keep editing</button></>
            : <button onClick={() => (s.dirty ? setConfirmDiscard(true) : onDiscard())}>{s.dirty ? 'Discard…' : 'Close'}</button>}
        </div>
        {r && (
          <div className="ed-totals">
            <span><b>{fmt(r.countedGfa)}</b> m² GFA</span>
            <span>FAR <b>{r.stats.far.toFixed(2)}</b></span>
            <span><b>{r.floors.filter((f) => f.z0 >= 0).length}</b> storeys</span>
            <span><b>{r.topHeight.toFixed(1)}</b> m</span>
            {r.stats.units > 0 && <span><b>{r.stats.units}</b> units</span>}
            <span><b>{r.stats.parkingProvided}</b>/{r.stats.parkingRequired} stalls</span>
            <span className={`ed-regime ${r.regime}`}>{r.regime === 'HIGH' ? 'High-rise' : 'Low-rise'} <small>({regimeWhy})</small></span>
          </div>
        )}
        {v && <div className={`verdict-line ${v.status}`}><WithChips text={v.headline} /></div>}
        <nav className="ed-steps" role="tablist">
          {STEPS.map(([k, t]) => (
            <button key={k} role="tab" aria-selected={s.step === k} className={s.step === k ? 'on' : ''} onClick={() => ed.setStep(k)}>
              <span className="n">{k}</span> {t}{k === 4 && failing.length ? <span className="ed-badge">{failing.length}</span> : null}
            </button>
          ))}
        </nav>
      </header>
      {notice && <div className="ed-msg bad" role="alert">{notice}<button className="ed-msg-x" aria-label="Dismiss" onClick={onNotice}>×</button></div>}
      {msg && (
        <div className="ed-msg" role="status">
          {msg.text}{msg.undo && <button className="link" onClick={() => { ed.undo(); setMsg(null); }}>Undo</button>}
          <button className="ed-msg-x" aria-label="Dismiss" onClick={() => setMsg(null)}>×</button>
        </div>
      )}

      {s.step === 1 && (
        <section className="ed-sec">
          <p className="hint">Starting again replaces the current design (Undo brings it back).</p>
          <div className="ed-start">
            <label>A starter or one of your designs
              <select value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Choose…</option>
                {starts.filter((e) => e.view && e.view.d.floors.length).map((e) => <option key={e.id} value={e.id}>{e.name}{e.source === 'mine' ? ' (mine)' : ''} · {e.view!.v.status}</option>)}
              </select>
            </label>
            <button disabled={!pick} onClick={() => { onStartPreset(pick); setMsg({ text: 'Started from the chosen design.', undo: true }); }}>Start from it</button>
          </div>
          <div className="ed-start">
            <button onClick={() => { onStartBlank(); setMsg({ text: 'Started from a blank: one floor on the low-rise envelope.', undo: true }); }}>Blank: one floor on the envelope</button>
            <button onClick={() => file.current?.click()}>Import a design file…</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) onImportText(await f.text(), f.name); e.target.value = ''; }} />
          </div>
        </section>
      )}

      {s.step === 2 && (
        <section className="ed-sec">
          <div className="ed-sel" data-guide="editor-rotate">
            <button className={`ed-whole${s.whole ? ' on' : ''}`} aria-pressed={s.whole} onClick={ed.selectWhole} title="Select every band (key A): rotate turns them together">▣ Whole building</button>
            <span className="ed-sel-name">Rotate {sel === 'all' ? <b>the whole building</b> : <>band <b>{selName}</b></>}{s.band === null && !s.whole ? ' (no band selected)' : ''}</span>
            <span className="ed-angle">
              <label>by <input type="number" step={1} min={-360} max={360} value={deg} aria-label="Rotate by (degrees, anticlockwise)" onChange={(e) => setDeg(Number(e.target.value) || 0)} onKeyDown={(e) => { if (e.key === 'Enter') turn(deg); }} />°</label>
              <button disabled={!deg} onClick={() => turn(deg)}>Apply</button>
              <button onClick={() => turn(90)} title="Turn 90° anticlockwise" aria-label="Rotate 90 degrees anticlockwise">↺ 90°</button>
              <button onClick={() => turn(-90)} title="Turn 90° clockwise" aria-label="Rotate 90 degrees clockwise">↻ 90°</button>
              <button onClick={onRotateKey} title="Rotate with the mouse on the map (R)">R on the map</button>
            </span>
            <div className="hint">{rotating != null ? <b>Rotating {angleLabel(rotating)}: move the mouse, type an angle, Shift for 15° steps; Enter or click to confirm, Esc to cancel.</b> : 'Press R to rotate on the map; Shift for 15° steps. Positive angles turn anticlockwise.'}</div>
          </div>
          <BandList site={site} d={d} regime={r?.regime ?? 'LOW'} band={s.band} onSelect={ed.selectBand} onChange={(x, label) => ed.set(x, label)} onMsg={(t) => setMsg({ text: t })} />
        </section>
      )}

      {s.step === 3 && (
        <section className="ed-sec ed-grid">
          <label>Building type
            <select value={options.use} onChange={(e) => onOptions({ ...options, use: e.target.value as BuildingUse })}>
              {USE_ORDER.map((u) => <option key={u} value={u}>{USES[u].label}</option>)}
            </select>
          </label>
          <label>{USES[options.use].unit ? `${USES[options.use].unit!.sizeLabel} (m²)` : "Unit size (m²)"}
            <input type="number" min={20} max={500} value={d.unitSize} onChange={(e) => { const x = Number(e.target.value); if (x >= 20 && x <= 500) ed.set({ ...d, unitSize: x }, `Unit size ${x} m²`); }} />
          </label>
          <label>Basement parking
            <select value={d.basementParking === 'auto' ? 'auto' : d.basementParking === 0 ? 'none' : 'n'} onChange={(e) => ed.set({ ...d, basementParking: e.target.value === 'auto' ? 'auto' : e.target.value === 'none' ? 0 : Math.max(1, r?.stats.parkingRequired ?? 10) }, `Basement parking: ${e.target.value === 'n' ? 'a number of stalls' : e.target.value}`)}>
              <option value="auto">auto: sized to the requirement</option>
              <option value="n">a number of stalls</option>
              <option value="none">none</option>
            </select>
          </label>
          {typeof d.basementParking === 'number' && d.basementParking > 0 && (
            <label>Stalls in the basement
              <input type="number" min={1} max={5000} value={d.basementParking} onChange={(e) => { const x = Math.round(Number(e.target.value)); if (x >= 1 && x <= 5000) ed.set({ ...d, basementParking: x }, `Basement stalls: ${x}`); }} />
            </label>
          )}
          <p className="hint">Parking on floors you draw (a parking band) counts as provided too. The building type is the app's: changing it here changes it everywhere.</p>
        </section>
      )}

      {s.step === 4 && v && (
        <section className="ed-sec">
          {!failing.length && <p className="ed-ok">No check fails. {v.open.length ? 'Some items are open: see the flags below.' : ''}</p>}
          <table className="check ed-check">
            <tbody>
              {v.rows.map((row, i) => (
                <tr key={i} className={row.status}>
                  <td className="st">{ST[row.status]}</td>
                  <td className="ccode"><RuleChip code={row.id} /></td>
                  <td>
                    {row.label}
                    <div className="ed-act">{row.actual} <span className="lim">(limit {row.limit})</span></div>
                    {row.status === 'fail' && fixesFor(row.id).map((f) => (
                      <div key={f.key} className={`ed-fix${f.apply ? '' : ' info'}`}>
                        <div><b>{f.title}</b></div>
                        <div className="hint">{f.detail}</div>
                        {f.apply && <button className="primary" onClick={() => apply(f)}>Apply</button>}
                        {f.suggestPreset === 'low' && <button onClick={() => { const low = starts.find((e) => e.family === 'low' && e.view?.v.status === 'pass'); if (low) { onStartPreset(low.id); setMsg({ text: `Started from “${low.name}”.`, undo: true }); } }}>Start from a passing low-rise design</button>}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </aside>
  );
}
