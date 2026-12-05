import { useRef, useState } from 'react';
import type { LngLat } from '../geo/projection';
import { parseCoordinates, parsePlotFile, type ImportResult } from '../geo/importPlot';
import type { UtmDatum } from '../geo/utm';

export interface ImportMsg { ok: boolean; text: string }

export function importMessage(r: ImportResult, source: string): ImportMsg {
  return r.error
    ? { ok: false, text: `${source}: ${r.error}${r.notes.length ? ` (${r.notes.join('; ')})` : ''}` }
    : { ok: true, text: `${source}: placed. ${r.notes.join('; ')}. You can keep editing it on the map.` };
}

/** Paste corner coordinates or pick a GeoJSON / KML file. Dropping a file on the map works too (App). */
export function PlotImport({ onImport, msg, setMsg }: { onImport: (ring: LngLat[]) => void; msg: ImportMsg | null; setMsg: (m: ImportMsg | null) => void }) {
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
    <details className="import">
      <summary>Import a surveyed boundary (coordinates, GeoJSON, KML)</summary>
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
    </details>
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
      <button onClick={() => run('Link copied', onCopy)} title="The link opens this plot with the same road width, frontage, assumptions and selection">🔗 Copy link</button>
      <button onClick={() => run('GLB', onGLB)} title="3D: plot, envelopes, designs A/B and nearby buildings, in metres (opens in Blender, SketchUp, Rhino)">⬇ 3D (.glb)</button>
      <button onClick={() => run('CSV', onCSV)} title="Every number: site, envelopes, designs, checklists, open space, assumptions">⬇ Checklist (.csv)</button>
      {state && <span className="hint">{state}</span>}
    </div>
  );
}
