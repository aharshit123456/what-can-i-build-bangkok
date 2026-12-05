import { useRef, useState } from 'react';
import type { LngLat } from '../geo/projection';
import { parseCoordinates, parsePlotFile, type ImportResult } from '../geo/importPlot';
import type { UtmDatum } from '../geo/utm';

export interface ImportMsg { ok: boolean; text: string }
export interface DesignMsg { ok: boolean; text: string; errors?: string[] }

export function importMessage(r: ImportResult, source: string): ImportMsg {
  return r.error
    ? { ok: false, text: `${source}: ${r.error}${r.notes.length ? ` (${r.notes.join('; ')})` : ''}` }
    : { ok: true, text: `${source}: placed. ${r.notes.join('; ')}. You can keep editing it on the map.` };
}

/** Import: a plot (coordinates, GeoJSON, KML) or a design (.bkk-design.json). Dropping a file on the map works too (App). */
export function PlotImport({ onImport, msg, setMsg, onDesignText, designMsg }: {
  onImport: (ring: LngLat[]) => void; msg: ImportMsg | null; setMsg: (m: ImportMsg | null) => void;
  onDesignText: (text: string, from: string, loadPlot: boolean) => void; designMsg: DesignMsg | null;
}) {
  const [tab, setTab] = useState<'plot' | 'design'>('plot');
  return (
    <details className="import">
      <summary>Import a plot or a design (coordinates, GeoJSON, KML, .bkk-design.json)</summary>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'plot'} className={tab === 'plot' ? 'on' : ''} onClick={() => setTab('plot')}>Plot</button>
        <button role="tab" aria-selected={tab === 'design'} className={tab === 'design' ? 'on' : ''} onClick={() => setTab('design')}>Design</button>
      </div>
      {tab === 'plot' ? <PlotTab onImport={onImport} msg={msg} setMsg={setMsg} /> : <DesignTab onDesignText={onDesignText} msg={designMsg} />}
    </details>
  );
}

function DesignTab({ onDesignText, msg }: { onDesignText: (text: string, from: string, loadPlot: boolean) => void; msg: DesignMsg | null }) {
  const [text, setText] = useState('');
  const [loadPlot, setLoadPlot] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    onDesignText(await f.text(), f.name, loadPlot);
    if (file.current) file.current.value = '';
  };
  return (
    <>
      <div className="hint">A <b>.bkk-design.json</b> file: bands of identical floors (outline, z0, floors × floor height, use). Download any design below to see the format, or let an agent write one (see agent/SKILL.md).</div>
      <div className="row small">
        <button onClick={() => file.current?.click()}>Open design file…</button>
        <label className="chk"><input type="checkbox" checked={loadPlot} onChange={(e) => setLoadPlot(e.target.checked)} /> Also load its plot (replaces the current plot)</label>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      <label className="field">
        …or paste the JSON
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={'{ "format": "bkk-design", "version": 1, … }'} spellCheck={false} />
      </label>
      <div className="row small"><button onClick={() => onDesignText(text, 'Pasted design', loadPlot)} disabled={!text.trim()}>Check this design</button></div>
      {msg && (
        <div className={msg.ok ? 'okmsg' : 'warn'}>
          {msg.text}
          {msg.errors && <ul className="errs">{msg.errors.slice(0, 12).map((e, i) => <li key={i}>{e}</li>)}{msg.errors.length > 12 && <li>… and {msg.errors.length - 12} more</li>}</ul>}
        </div>
      )}
    </>
  );
}

function PlotTab({ onImport, msg, setMsg }: { onImport: (ring: LngLat[]) => void; msg: ImportMsg | null; setMsg: (m: ImportMsg | null) => void }) {
  const [text, setText] = useState('');
  const [datum, setDatum] = useState<UtmDatum>('WGS84');
  const file = useRef<HTMLInputElement>(null);
  const place = () => {
    const r = parseCoordinates(text, datum);
    setMsg(importMessage(r, 'Coordinates'));
    if (r.ring) onImport(r.ring);
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    const r = parsePlotFile(f.name, await f.text());
    setMsg(importMessage(r, f.name));
    if (r.ring) onImport(r.ring);
    if (file.current) file.current.value = '';
  };
  return (
    <>
      <label className="field">
        Corner points, one per line, in order around the plot
        <textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'13.72855, 100.57931\n13.72854, 100.57968\n…\n\nor UTM 47N (from a survey or title deed):\nP1  1518256.31  668612.40\n…'}
          spellCheck={false}
        />
      </label>
      <div className="row small">
        <span>UTM datum</span>
        <select value={datum} onChange={(e) => setDatum(e.target.value as UtmDatum)} title="Only used for UTM input. Older title deeds use Indian 1975; the two differ by ≈ 300–400 m in Bangkok.">
          <option value="WGS84">WGS 84 (EPSG:32647)</option>
          <option value="Indian1975">Indian 1975 (EPSG:24047, older deeds)</option>
        </select>
        <button onClick={place} disabled={!text.trim()}>Place plot</button>
      </div>
      <div className="row small">
        <button onClick={() => file.current?.click()}>Open file…</button>
        <span className="hint">.geojson · .kml (Google Earth) · .csv/.txt of corners. Or drop the file on the map.</span>
        <input ref={file} type="file" accept=".geojson,.json,.kml,.csv,.txt" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      <div className="hint">Lat/lng or UTM is detected from the numbers. Extra columns (point number, elevation) are ignored. The plot must be a simple closed shape inside Bangkok.</div>
      {msg && <div className={msg.ok ? 'okmsg' : 'warn'}>{msg.text}</div>}
    </>
  );
}

/** Copy a link to this exact state; download the 3D shapes (GLB) and every number (CSV). */
export function ShareExport({ onCopy, onGLB, onCSV }: { onCopy: () => Promise<void>; onGLB: () => Promise<void>; onCSV: () => void }) {
  const [state, setState] = useState<string | null>(null);
  const run = async (label: string, f: () => Promise<void> | void) => {
    setState(`${label}…`);
    try { await f(); setState(`${label} ✓`); } catch (e) { setState(`${label} failed: ${(e as Error).message}`); }
    setTimeout(() => setState(null), 2500);
  };
  return (
    <div className="share row small" data-guide="share">
      <button onClick={() => run('Link copied', onCopy)} title="The link opens this plot with the same road width, frontage, assumptions and selection. Your own designs aren't in the link: download them to share.">🔗 Copy link</button>
      <button onClick={() => run('GLB', onGLB)} title="3D: plot, envelopes, designs A/B and nearby buildings, in metres (opens in Blender, SketchUp, Rhino)">⬇ 3D (.glb)</button>
      <button onClick={() => run('CSV', onCSV)} title="Every number: site, envelopes, designs, checklists, open space, assumptions">⬇ Checklist (.csv)</button>
      {state && <span className="hint">{state}</span>}
    </div>
  );
}
