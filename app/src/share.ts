// The whole working state in the URL, so "send this to my architect" is a link.
// ?plot=lng,lat;…&edge=2&w=12&opt=fb20,r2off,pbreq&dp=2.9,4,3,3.1,750,45&sel=B&view=both&cam=iso
// Only values that differ from the defaults are written. Unknown or invalid values are ignored, never fatal.
import type { LngLat } from './geo/projection';
import { validatePlot } from './geo/importPlot';
import { DEFAULT_OPTIONS, type EngineOptions } from './engine/types';
import { DEFAULT_DESIGN_PARAMS, type DesignParams } from './engine/designs';
import { USE_ORDER, type BuildingUse } from './rules/uses';

import { canonicalId } from './design/ids';

export type ViewMode = 'LOW' | 'HIGH' | 'both';
export type Cam = 'top' | 'iso' | 'street' | 'fit';

export interface ShareState {
  plot: LngLat[] | null;
  plotError: string | null;
  edge: number | null;
  w: number | null;
  options: EngineOptions;
  dp: DesignParams;
  /** any design id: A, B, a preset id or a user design id (unknown ids select nothing) */
  sel: string | null;
  view: ViewMode;
  cam: Cam | null;
  designs: boolean;
}

/** Short tokens for the option toggles (only non-defaults are written). */
const OPT_TOKENS: [string, Partial<EngineOptions>][] = [
  ['fb20', { farBonus: 0.2 }],
  ['r2off', { parkingCountsTowardFAR: false }],
  ['pbreq', { plantedBase: 'required' }],
  ['oslf', { openSpaceBase: 'largestFloor' }],
  ['cuall', { condoUnitInterpretation: 'all_units' }],
  ['abex', { areaBasis: 'gfa_excluding_parking' }],
  ['stn', { nearStation: true }],
];
const DP_KEYS: (keyof DesignParams)[] = ['ftfLow', 'podiumFloors', 'ftfPodium', 'ftfTower', 'towerPlate', 'unitSize'];
/** [min, max, whole number] for each design parameter in a link: the panel's slider ranges (unit size: the editor's) */
export const DP_RANGE: Record<keyof DesignParams, [number, number, boolean]> = {
  ftfLow: [2.7, 3.5, false], podiumFloors: [0, 6, true], ftfPodium: [2.7, 4, false], ftfTower: [2.8, 3.6, false], towerPlate: [300, 1500, false], unitSize: [20, 500, false],
};

export function decodeShare(search: string): ShareState {
  const q = new URLSearchParams(search);
  const num = (k: string) => { const v = q.get(k); if (v === null || v.trim() === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  let plot: LngLat[] | null = null, plotError: string | null = null;
  const raw = q.get('plot');
  if (raw) {
    const pts = raw.split(';').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)) as LngLat[];
    const r = validatePlot(pts);
    if (r.error) plotError = `Plot in the link ignored: ${r.error}. Showing the default plot.`;
    else plot = r.ring;
  }
  const w = num('w');
  const edge = num('edge');
  let options = { ...DEFAULT_OPTIONS };
  const type = q.get('type');
  if (type && (USE_ORDER as string[]).includes(type)) options = { ...options, use: type as BuildingUse };
  for (const t of (q.get('opt') ?? '').split(',')) { const hit = OPT_TOKENS.find(([k]) => k === t); if (hit) options = { ...options, ...hit[1] }; }
  let dp = { ...DEFAULT_DESIGN_PARAMS };
  const dpRaw = q.get('dp');
  if (dpRaw) {
    const v = dpRaw.split(',').map(Number);
    // clamped to the panel's slider ranges: a link can't ask for a 1 m storey or a 150-storey, 2 m² tower plate
    if (v.length === DP_KEYS.length && v.every((x) => Number.isFinite(x))) {
      dp = Object.fromEntries(DP_KEYS.map((k, i) => {
        const [lo, hi, int] = DP_RANGE[k];
        const x = Math.min(hi, Math.max(lo, v[i]));
        return [k, int ? Math.round(x) : x];
      })) as unknown as DesignParams;
    }
  }
  const sel = q.get('sel');
  const view = q.get('view');
  const cam = q.get('cam');
  return {
    plot, plotError,
    edge: edge !== null && Number.isInteger(edge) && edge >= 0 && plot && edge < plot.length ? edge : null,
    w: w !== null && w > 0 ? Math.min(w, 100) : null,
    options, dp,
    sel: sel && /^[A-Za-z0-9][A-Za-z0-9-]{0,47}$/.test(sel) ? canonicalId(sel) : null,
    view: view === 'LOW' || view === 'HIGH' ? view : 'both',
    cam: cam === 'top' || cam === 'iso' || cam === 'street' || cam === 'fit' ? cam : null,
    designs: q.get('designs') !== '0',
  };
}

export function encodeShare(s: { plot: LngLat[]; edge: number | null; w: number | null; options: EngineOptions; dp: DesignParams; sel: string | null; view: ViewMode }): string {
  const q = new URLSearchParams();
  q.set('plot', s.plot.map(([x, y]) => `${x.toFixed(7)},${y.toFixed(7)}`).join(';'));
  if (s.edge !== null) q.set('edge', String(s.edge));
  if (s.w !== null) q.set('w', String(Math.round(s.w * 100) / 100));
  const opt = OPT_TOKENS.filter(([, patch]) => Object.entries(patch).every(([k, v]) => s.options[k as keyof EngineOptions] === v)).map(([k]) => k);
  if (s.options.use !== DEFAULT_OPTIONS.use) q.set('type', s.options.use);
  if (opt.length) q.set('opt', opt.join(','));
  if (DP_KEYS.some((k) => s.dp[k] !== DEFAULT_DESIGN_PARAMS[k])) q.set('dp', DP_KEYS.map((k) => s.dp[k]).join(','));
  if (s.sel) q.set('sel', s.sel);
  if (s.view !== 'both') q.set('view', s.view);
  // URLSearchParams escapes "," and ";"; they are safe in a query string and keep the link readable.
  return '?' + q.toString().replace(/%2C/gi, ',').replace(/%3B/gi, ';');
}

/** a design saved only in this browser (My designs): not carried by a share link (undo-bin-rotate spec §10.1) */
export const isLocalOnly = (sel: string | null | undefined): boolean => !!sel && /^my-\d+$/.test(sel);
