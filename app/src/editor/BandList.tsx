// Step 2 of the guided editor: bands bottom-up as cards, with the per-band operations (spec §5).
import { useState } from 'react';
import type { SiteResult } from '../engine/types';
import { fmt } from '../engine/limits';
import { BAND_USES } from '../design/format';
import {
  addBandAbove, bandArea, blankDesign, copyOutlineFromBelow, fitToBase, insetBand, moveBand, removeBand, top, updateBand, BAND_USE_LABEL,
  type EditDesign,
} from './editorState';

export function BandList({ site, d, regime, band, onSelect, onChange, onMsg }: {
  site: SiteResult;
  d: EditDesign;
  regime: 'LOW' | 'HIGH';
  band: number | null;
  onSelect: (i: number | null) => void;
  onChange: (d: EditDesign, label?: string) => void;
  onMsg: (m: string) => void;
}) {
  const [inset, setInset] = useState(2);
  if (!d.bands.length) {
    return (
      <div className="ed-empty">
        No bands yet.
        <button onClick={() => onChange({ ...d, bands: blankDesign(site, 3, d.unitSize).bands }, 'Add a band')}>Add a band</button>
      </div>
    );
  }
  const num = (v: string, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null; };
  return (
    <ol className="ed-bands" data-guide="editor-bands">
      {d.bands.map((b, i) => {
        const sel = band === i;
        const A = bandArea(b);
        return (
          <li key={i} className={`ed-band u-${b.use}${sel ? ' sel' : ''}`}>
            <div className="ed-band-h" onClick={() => onSelect(sel ? null : i)}>
              <span className="ed-swatch" aria-hidden />
              <input className="ed-name" value={b.name} aria-label="Band name" onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(updateBand(d, i, { name: e.target.value }), `Rename band ${b.name}`)} />
              <span className="ed-band-sum">{b.floors} × {b.floorHeight.toFixed(2)} m · {fmt(A)} m² · {b.z0.toFixed(1)}–{top(b).toFixed(1)} m</span>
              <button className="ed-outline-btn" aria-pressed={sel} title="Edit this band's outline on the map" onClick={(e) => { e.stopPropagation(); onSelect(sel ? null : i); }}>{sel ? '✎ editing on map' : '✎ outline'}</button>
            </div>
            {sel && (
              <div className="ed-band-b">
                <div className="ed-grid">
                  <label>Use
                    <select value={b.use} onChange={(e) => onChange(updateBand(d, i, { use: e.target.value as typeof b.use }), `Use of ${b.name}: ${BAND_USE_LABEL[e.target.value as typeof b.use]}`)}>
                      {BAND_USES.map((u) => <option key={u} value={u}>{BAND_USE_LABEL[u]}</option>)}
                    </select>
                  </label>
                  <label>Floors
                    <input type="number" min={1} max={150} value={b.floors} onChange={(e) => { const v = num(e.target.value, 1, 150); if (v !== null) onChange(updateBand(d, i, { floors: Math.round(v) }), `Floors of ${b.name}: ${Math.round(v)}`); }} />
                  </label>
                  <label>Floor height (m)
                    <input type="number" min={2.4} max={8} step={0.1} value={b.floorHeight} onChange={(e) => { const v = num(e.target.value, 2.4, 8); if (v !== null) onChange(updateBand(d, i, { floorHeight: v }), `Floor height of ${b.name}: ${v} m`); }} />
                  </label>
                  <label>Starts at (m)
                    <input type="number" step={0.1} min={-30} max={300} value={Number(b.z0.toFixed(2))} disabled={b.auto} onChange={(e) => { const v = num(e.target.value, -30, 300); if (v !== null) onChange(updateBand(d, i, { z0: v }), `${b.name} starts at ${v} m`); }} />
                  </label>
                  <label className="ed-chk"><input type="checkbox" checked={b.auto} onChange={(e) => onChange(updateBand(d, i, { auto: e.target.checked }), e.target.checked ? `${b.name} sits on the band below` : `${b.name} at a set height`)} /> sits on the band below</label>
                </div>
                <div className="ed-ops">
                  <button title="Intersect this band with the area allowed by the setbacks" onClick={() => { const r = fitToBase(site, b, regime); if (!r) { onMsg(`Nothing of “${b.name}” fits inside the ${regime === 'HIGH' ? 'high-rise' : 'low-rise'} envelope.`); return; } onChange(updateBand(d, i, { outline: r.band.outline, holes: r.band.holes }), `Fit ${b.name} to the envelope`); onMsg(`Fitted to the ${regime === 'HIGH' ? 'high-rise' : 'low-rise'} envelope: ${fmt(A)} → ${fmt(bandArea(r.band))} m²${r.pieces > 1 ? ` (largest of ${r.pieces} pieces kept)` : ''}.`); }}>Fit to envelope</button>
                  <span className="ed-inset">
                    <button onClick={() => { const r = insetBand(b, inset); if (!r) { onMsg(`An inset of ${inset} m leaves nothing of “${b.name}”.`); return; } onChange(updateBand(d, i, { outline: r.band.outline, holes: r.band.holes }), `Inset ${b.name} by ${inset} m`); }}>Inset by</button>
                    <input type="number" min={0.1} max={50} step={0.5} value={inset} aria-label="Inset distance (m)" onChange={(e) => setInset(Math.max(0.1, Number(e.target.value) || 0.1))} /> m
                  </span>
                  <button disabled={i === 0} onClick={() => onChange(copyOutlineFromBelow(d, i), `Copy outline below to ${b.name}`)}>Copy outline from below</button>
                  <button onClick={() => { onChange(addBandAbove(d, i), `Add band above ${b.name}`); onSelect(i + 1); }}>＋ Band above</button>
                  <button disabled={i === 0} aria-label="Move down" title="Move down the list" onClick={() => { onChange(moveBand(d, i, -1), `Move ${b.name} down`); onSelect(i - 1); }}>↓</button>
                  <button disabled={i === d.bands.length - 1} aria-label="Move up" title="Move up the list" onClick={() => { onChange(moveBand(d, i, 1), `Move ${b.name} up`); onSelect(i + 1); }}>↑</button>
                  <button className="danger" disabled={d.bands.length <= 1} onClick={() => { onChange(removeBand(d, i), `Delete band ${b.name}`); onSelect(null); }}>Delete</button>
                </div>
                <div className="hint">Drag the band's corners on the map; drag a grey midpoint to add a corner, right-click a corner to delete it. The plot stays locked while the editor is open.</div>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
